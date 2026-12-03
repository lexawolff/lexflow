// Aplica as migrations no banco de PRODUÇÃO (o LexFlow que está no ar).
//
// O .env deste computador aponta para o banco de testes. As conexões de
// produção ficam em .env.producao, que só este comando usa.
//
// Uso (na raiz do projeto): npm run db:producao
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { resolve } from "node:path";
import { createInterface } from "node:readline/promises";

const root = process.cwd();
const require = createRequire(resolve(root, "package.json"));
const dotenv = require("dotenv");
const FILE = ".env.producao";

function fail(message) {
  console.error(`\nERRO: ${message}`);
  process.exit(1);
}

function readEnv(file) {
  const path = resolve(root, file);
  return existsSync(path) ? dotenv.parse(readFileSync(path)) : null;
}

const production = readEnv(FILE);

if (!production?.DATABASE_URL || !production?.DIRECT_URL) {
  fail(`${FILE} não existe ou está sem DATABASE_URL e DIRECT_URL.`);
}

if (production.DATABASE_URL === readEnv(".env")?.DATABASE_URL) {
  fail(`${FILE} e .env apontam para o mesmo banco. Confira os dois arquivos.`);
}

// As variáveis passadas aqui valem mais que as do .env.
function prisma(...args) {
  return spawnSync(
    process.execPath,
    [resolve(root, "node_modules/prisma/build/index.js"), ...args],
    {
      stdio: "inherit",
      env: {
        ...process.env,
        DATABASE_URL: production.DATABASE_URL,
        DIRECT_URL: production.DIRECT_URL,
      },
    },
  ).status;
}

console.log("Banco de PRODUÇÃO (o LexFlow que está no ar).\n");

// Sai com 0 quando não há nada pendente.
if (prisma("migrate", "status") === 0) {
  console.log("\nNada a fazer: o banco de produção já está atualizado.");
  process.exit(0);
}

const prompt = createInterface({ input: process.stdin, output: process.stdout });
const answer = await prompt.question("\nPara aplicar em PRODUÇÃO, digite PRODUCAO e tecle Enter: ");
prompt.close();

if (answer.trim() !== "PRODUCAO") {
  console.log("Cancelado. Nada foi alterado.");
  process.exit(1);
}

process.exit(prisma("migrate", "deploy") ?? 1);
