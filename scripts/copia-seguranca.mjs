// Cópia de segurança do LexFlow: dados, contas de login e documentos.
//
//   npm run copia                        cria uma cópia do banco de PRODUÇÃO (só lê o banco)
//   npm run copia:conferir               confere a cópia mais nova
//   npm run copia:conferir -- ARQUIVO    confere uma cópia específica
//   node scripts/copia-seguranca.mjs restaurar ARQUIVO --destino=.env.novo
//                                        restaura em um projeto Supabase VAZIO
//
// A cópia é cifrada com BACKUP_KEY, guardada no .env.producao. Sem essa chave
// a cópia não abre. Nunca imprime senhas, chaves ou dados de clientes.
import { createHash, randomBytes } from "node:crypto";
import { appendFileSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync } from "node:fs";
import { createRequire } from "node:module";
import { homedir } from "node:os";
import { basename, join, resolve } from "node:path";
import { createInterface } from "node:readline/promises";

import { readEncrypted, readKey, selectExpired, writeEncrypted } from "./lib/arquivo-cifrado.mjs";

const root = process.cwd();
const require = createRequire(resolve(root, "package.json"));
const dotenv = require("dotenv");
const { PrismaClient } = require("@prisma/client");
const { createClient } = require("@supabase/supabase-js");

const BUCKET = "documents";
const BUCKET_LIMIT_BYTES = 15 * 1024 * 1024;
const RETENTION = { maxDays: 90, keep: 7 };
const TRANSACTION = { isolationLevel: "RepeatableRead", maxWait: 30_000, timeout: 10 * 60_000 };

const [command = "criar", ...rest] = process.argv.slice(2);
const options = Object.fromEntries(
  rest.filter((item) => item.startsWith("--")).map((item) => item.slice(2).split("=")),
);
const fileArgument = rest.find((item) => !item.startsWith("--"));
const sourceFile = options.origem ?? ".env.producao";
const folder = resolve(options.pasta ?? join(homedir(), "Documents", "LexFlow-copias"));

function fail(message) {
  console.error(`\nERRO: ${message}`);
  process.exit(1);
}

function readEnv(file) {
  const path = resolve(root, file);
  if (!existsSync(path)) fail(`arquivo ${file} não encontrado.`);
  return dotenv.parse(readFileSync(path));
}

// Na primeira vez, cria a chave da cópia e guarda no arquivo de origem.
function getKey(file, { create = false } = {}) {
  const env = readEnv(file);

  if (!env.BACKUP_KEY && create) {
    const key = randomBytes(32).toString("base64");
    const text = readFileSync(resolve(root, file), "utf8");
    appendFileSync(
      resolve(root, file),
      `${text.endsWith("\n") ? "" : "\n"}\n# Abre as cópias de segurança. Guarde em lugar seguro: sem ela, não abrem.\nBACKUP_KEY="${key}"\n`,
    );
    console.log(`Chave das cópias criada em ${file}. GUARDE UMA CÓPIA NOVA desse arquivo em lugar seguro.\n`);
    return readKey(key);
  }

  try {
    return readKey(env.BACKUP_KEY);
  } catch {
    return fail(`BACKUP_KEY ausente ou inválida em ${file}.`);
  }
}

function connect(env) {
  const prisma = new PrismaClient({ datasourceUrl: env.DIRECT_URL, log: [] });
  const supabase = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SECRET_KEY, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
  return { prisma, supabase };
}

const quote = (name) => `"${name.replaceAll('"', '""')}"`;
const sha256 = (buffer) => createHash("sha256").update(buffer).digest("hex");

// Tabelas na ordem das ligações: quem é citado vem antes de quem cita.
async function listTables(db) {
  const tables = (await db.$queryRawUnsafe(
    `select tablename as name from pg_tables where schemaname = 'public' and tablename <> '_prisma_migrations' order by 1`,
  )).map((row) => row.name);
  const links = await db.$queryRawUnsafe(
    `select o.relname as source, d.relname as target
       from pg_constraint c
       join pg_class o on o.oid = c.conrelid
       join pg_class d on d.oid = c.confrelid
       join pg_namespace n on n.oid = c.connamespace
      where c.contype = 'f' and n.nspname = 'public'`,
  );

  const left = new Set(tables);
  const ordered = [];

  while (left.size) {
    const ready = [...left].filter((table) =>
      !links.some((link) => link.source === table && link.target !== table && left.has(link.target)));
    if (!ready.length) fail("as tabelas se citam em círculo; a ordem não pôde ser definida.");
    for (const table of ready) {
      left.delete(table);
      ordered.push(table);
    }
  }

  return ordered;
}

async function listMigrations(db) {
  const rows = await db.$queryRawUnsafe(
    `select migration_name as name from "_prisma_migrations" where finished_at is not null and rolled_back_at is null order by 1`,
  );
  return rows.map((row) => row.name);
}

// Tudo o que a cópia guarda, lido no mesmo instante do banco.
async function readDatabase(prisma) {
  return prisma.$transaction(async (db) => {
    await db.$executeRawUnsafe("set transaction read only");

    const tables = {};
    for (const table of await listTables(db)) {
      const rows = await db.$queryRawUnsafe(`select row_to_json(t)::text as row from public.${quote(table)} t`);
      tables[table] = rows.map((item) => item.row);
    }

    const accounts = await db.$queryRawUnsafe(
      `select id::text as id, email, encrypted_password as password, email_confirmed_at is not null as confirmed,
              raw_user_meta_data as metadata
         from auth.users order by created_at`,
    );
    const files = await db.$queryRawUnsafe(
      `select name, metadata->>'mimetype' as type from storage.objects where bucket_id = $1 order by name`,
      BUCKET,
    );

    return { tables, accounts, files, migrations: await listMigrations(db) };
  }, TRANSACTION);
}

function newestCopy() {
  const names = existsSync(folder) ? readdirSync(folder).filter((name) => name.endsWith(".copia")).sort() : [];
  if (!names.length) fail(`nenhuma cópia em ${folder}.`);
  return join(folder, names.at(-1));
}

// Lê a cópia inteira e confere cada contagem com o resumo gravado nela.
async function inspect(path, key, visit = () => {}) {
  const counts = { tables: {}, accounts: 0, files: 0 };
  let summary = null;
  let header = null;

  for await (const entry of readEncrypted(path, key)) {
    if (entry.kind === "header") header = entry;
    else if (entry.kind === "summary") summary = entry;
    else if (entry.kind === "row") counts.tables[entry.table] = (counts.tables[entry.table] ?? 0) + 1;
    else if (entry.kind === "account") counts.accounts += 1;
    else if (entry.kind === "file") {
      if (sha256(Buffer.from(entry.content, "base64")) !== entry.sha256) fail("um documento da cópia está danificado.");
      counts.files += 1;
    }
    await visit(entry);
  }

  if (!header || !summary) fail("a cópia está incompleta.");
  const sameTables = Object.entries(summary.tables).every(([table, total]) => (counts.tables[table] ?? 0) === total);
  if (!sameTables || counts.accounts !== summary.accounts || counts.files !== summary.files) {
    fail("as contagens da cópia não batem com o resumo gravado nela.");
  }

  return { header, summary };
}

function report(path, { header, summary }) {
  const rows = Object.values(summary.tables).reduce((total, value) => total + value, 0);
  console.log(`Arquivo:     ${path}`);
  console.log(`Feita em:    ${new Date(header.createdAt).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo" })}`);
  console.log(`Tamanho:     ${(statSync(path).size / 1024).toFixed(1)} KB`);
  console.log(`Registros:   ${rows} em ${Object.keys(summary.tables).length} tabelas`);
  console.log(`Contas:      ${summary.accounts}`);
  console.log(`Documentos:  ${summary.files}`);
}

// ------------------------------------------------------------------ criar
async function create() {
  const key = getKey(sourceFile, { create: true });
  const { prisma, supabase } = connect(readEnv(sourceFile));

  mkdirSync(folder, { recursive: true });
  const createdAt = new Date();
  const stamp = createdAt.toISOString().slice(0, 19).replace("T", "-").replaceAll(":", "");
  const path = join(folder, `lexflow-${stamp}.copia`);

  try {
    console.log("Lendo o banco (nada é alterado)...");
    const data = await readDatabase(prisma);

    async function* entries() {
      yield { kind: "header", version: 1, createdAt: createdAt.toISOString(), migrations: data.migrations };

      for (const account of data.accounts) yield { kind: "account", ...account };

      for (const [table, rows] of Object.entries(data.tables)) {
        for (const row of rows) yield { kind: "row", table, row };
      }

      for (const { name, type } of data.files) {
        const { data: file, error } = await supabase.storage.from(BUCKET).download(name);
        if (error || !file) throw new Error("um documento não pôde ser baixado");
        const content = Buffer.from(await file.arrayBuffer());
        yield { kind: "file", name, type, sha256: sha256(content), content: content.toString("base64") };
      }

      yield {
        kind: "summary",
        tables: Object.fromEntries(Object.entries(data.tables).map(([table, rows]) => [table, rows.length])),
        accounts: data.accounts.length,
        files: data.files.length,
      };
    }

    try {
      await writeEncrypted(path, key, entries());
      console.log("Conferindo a cópia gravada...\n");
      report(path, await inspect(path, key));
    } catch (error) {
      rmSync(path, { force: true });
      throw error;
    }
  } finally {
    await prisma.$disconnect();
  }

  const expired = selectExpired(readdirSync(folder), new Date(), RETENTION);
  for (const name of expired) rmSync(join(folder, name));
  if (expired.length) console.log(`\nCópias com mais de ${RETENTION.maxDays} dias apagadas: ${expired.length}`);

  console.log("\nCópia pronta e conferida.");
}

// --------------------------------------------------------------- conferir
async function check() {
  const path = fileArgument ? resolve(fileArgument) : newestCopy();
  report(path, await inspect(path, getKey(sourceFile)));
  console.log("\nA cópia abre e está completa.");
}

// -------------------------------------------------------------- restaurar
async function restore() {
  if (!fileArgument || !options.destino) fail("informe o arquivo e --destino=ARQUIVO_ENV do projeto novo.");

  const path = resolve(fileArgument);
  const { prisma, supabase } = connect(readEnv(options.destino));
  const createdAccounts = [];

  try {
    const accounts = [];
    const tables = new Map();
    const { header, summary } = await inspect(path, getKey(sourceFile), (entry) => {
      if (entry.kind === "account") accounts.push(entry);
      if (entry.kind === "row") tables.set(entry.table, [...(tables.get(entry.table) ?? []), entry.row]);
    });

    // Só em projeto vazio e com a mesma estrutura: nunca mistura dados.
    const migrations = await listMigrations(prisma).catch(() => []);
    if (JSON.stringify(migrations) !== JSON.stringify(header.migrations)) {
      fail("a estrutura do destino é diferente da estrutura da cópia. Aplique as mesmas migrations antes.");
    }

    const order = await listTables(prisma);
    for (const table of order) {
      const [{ total }] = await prisma.$queryRawUnsafe(`select count(*)::int as total from public.${quote(table)}`);
      if (total > 0) fail("o destino já tem dados. A restauração só funciona em um projeto vazio.");
    }
    const [{ total: existing }] = await prisma.$queryRawUnsafe("select count(*)::int as total from auth.users");
    if (existing > 0) fail("o destino já tem contas de login. A restauração só funciona em um projeto vazio.");

    report(path, { header, summary });
    const prompt = createInterface({ input: process.stdin, output: process.stdout });
    const answer = await prompt.question("\nPara restaurar no destino, digite RESTAURAR e tecle Enter: ");
    prompt.close();
    if (answer.trim() !== "RESTAURAR") fail("cancelado. Nada foi alterado.");

    for (const account of accounts) {
      const { error } = await supabase.auth.admin.createUser({
        id: account.id,
        email: account.email,
        ...(account.password ? { password_hash: account.password } : {}),
        email_confirm: account.confirmed,
        user_metadata: account.metadata ?? {},
      });
      if (error) throw new Error(`uma conta não pôde ser recriada (${error.code ?? error.status})`);
      createdAccounts.push(account.id);
    }

    await prisma.$transaction(async (db) => {
      for (const table of order) {
        const rows = tables.get(table);
        if (!rows?.length) continue;
        const name = `public.${quote(table)}`;
        await db.$executeRawUnsafe(
          `insert into ${name} select * from json_populate_recordset(null::${name}, $1::text::json)`,
          `[${rows.join(",")}]`,
        );
      }
    }, TRANSACTION);

    const { data: bucket } = await supabase.storage.getBucket(BUCKET);
    if (!bucket) {
      const { error } = await supabase.storage.createBucket(BUCKET, { public: false, fileSizeLimit: BUCKET_LIMIT_BYTES });
      if (error) throw new Error("a pasta de documentos não pôde ser criada");
    }

    for await (const entry of readEncrypted(path, getKey(sourceFile))) {
      if (entry.kind !== "file") continue;
      const { error } = await supabase.storage.from(BUCKET).upload(entry.name, Buffer.from(entry.content, "base64"), {
        contentType: entry.type ?? "application/octet-stream",
        upsert: true,
      });
      if (error) throw new Error("um documento não pôde ser enviado; rode de novo em um projeto vazio");
    }

    for (const table of order) {
      const [{ total }] = await prisma.$queryRawUnsafe(`select count(*)::int as total from public.${quote(table)}`);
      if (total !== (summary.tables[table] ?? 0)) throw new Error(`contagem diferente em ${table}`);
    }

    console.log("\nRestauração concluída e conferida.");
  } catch (error) {
    // Contas criadas por esta execução não ficam soltas se os dados não entraram.
    const [{ total }] = await prisma.$queryRawUnsafe(`select count(*)::int as total from "User"`).catch(() => [{ total: 1 }]);
    if (total === 0) for (const id of createdAccounts) await supabase.auth.admin.deleteUser(id).catch(() => undefined);
    throw error;
  } finally {
    await prisma.$disconnect();
  }
}

const commands = { criar: create, conferir: check, restaurar: restore };

if (!commands[command]) fail(`comando desconhecido: ${basename(command)}. Use criar, conferir ou restaurar.`);

await commands[command]().catch((error) => {
  // Erros do banco podem trazer dados: mostra só o tipo.
  fail(error?.code && /^P\d{4}$/.test(error.code) ? `falha no banco (${error.code}).` : error.message.split("\n")[0]);
});
