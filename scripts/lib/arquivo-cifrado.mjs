// Arquivo cifrado da cópia de segurança: linhas JSON, compactadas (gzip) e
// cifradas com AES-256-GCM. Formato: marca (8) + iv (12) + conteúdo + selo (16).
// O selo denuncia arquivo alterado, incompleto ou aberto com a chave errada.
import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";
import { createReadStream, createWriteStream } from "node:fs";
import { open, stat } from "node:fs/promises";
import { createInterface } from "node:readline";
import { Readable, Writable } from "node:stream";
import { pipeline } from "node:stream/promises";
import { createGunzip, createGzip } from "node:zlib";

const MAGIC = Buffer.from("LEXCOPY1");
const IV_BYTES = 12;
const TAG_BYTES = 16;
const HEADER_BYTES = MAGIC.length + IV_BYTES;

export function readKey(encoded) {
  const key = Buffer.from(encoded ?? "", "base64");

  if (key.length !== 32) {
    throw new Error("BACKUP_KEY precisa ter exatamente 32 bytes em base64.");
  }

  return key;
}

// `entries`: objetos (síncrono ou assíncrono), um por linha.
export async function writeEncrypted(path, key, entries) {
  const iv = randomBytes(IV_BYTES);
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  // "wx": nunca sobrescreve uma cópia existente.
  const output = createWriteStream(path, { flags: "wx", mode: 0o600 });

  async function* lines() {
    for await (const entry of entries) yield `${JSON.stringify(entry)}\n`;
  }

  async function* sealed(source) {
    yield Buffer.concat([MAGIC, iv]);
    for await (const chunk of source) yield cipher.update(chunk);
    yield cipher.final();
    yield cipher.getAuthTag();
  }

  await pipeline(Readable.from(lines()), createGzip(), sealed, output);
}

async function openDecipher(path, key) {
  const { size } = await stat(path);

  if (size < HEADER_BYTES + TAG_BYTES) {
    throw new Error("Arquivo incompleto.");
  }

  const header = Buffer.alloc(HEADER_BYTES);
  const tag = Buffer.alloc(TAG_BYTES);
  const file = await open(path, "r");

  try {
    await file.read(header, 0, HEADER_BYTES, 0);
    await file.read(tag, 0, TAG_BYTES, size - TAG_BYTES);
  } finally {
    await file.close();
  }

  if (!header.subarray(0, MAGIC.length).equals(MAGIC)) {
    throw new Error("Não é uma cópia de segurança do LexFlow.");
  }

  const decipher = createDecipheriv("aes-256-gcm", key, header.subarray(MAGIC.length));
  decipher.setAuthTag(tag);

  return {
    decipher,
    content: () => createReadStream(path, { start: HEADER_BYTES, end: size - TAG_BYTES - 1 }),
  };
}

/*
 * Lê as linhas já conferidas: a primeira passada verifica o selo do arquivo
 * inteiro e só então a segunda entrega o conteúdo.
 */
export async function* readEncrypted(path, key) {
  const check = await openDecipher(path, key);

  try {
    await pipeline(
      check.content(),
      check.decipher,
      new Writable({ write: (_chunk, _encoding, done) => done() }),
    );
  } catch {
    throw new Error("Arquivo alterado, incompleto ou aberto com a chave errada.");
  }

  const { decipher, content } = await openDecipher(path, key);
  const lines = createInterface({
    input: content().pipe(decipher).pipe(createGunzip()),
    crlfDelay: Infinity,
  });

  for await (const line of lines) {
    if (line) yield JSON.parse(line);
  }
}

/*
 * Cópias que já podem ser apagadas: com mais de `maxDays` dias e fora das
 * `keep` mais novas. Só arquivos com o nome criado pelo comando.
 */
export function selectExpired(names, now, { maxDays, keep }) {
  const pattern = /^lexflow-(\d{4})-(\d{2})-(\d{2})-(\d{2})(\d{2})(\d{2})\.copia$/;
  const copies = names
    .map((name) => ({ name, match: pattern.exec(name) }))
    .filter(({ match }) => match)
    .sort((first, second) => second.name.localeCompare(first.name));

  return copies
    .slice(keep)
    .filter(({ match }) => {
      const [, year, month, day, hour, minute, second] = match.map(Number);
      const created = Date.UTC(year, month - 1, day, hour, minute, second);

      return now.getTime() - created > maxDays * 24 * 60 * 60 * 1000;
    })
    .map(({ name }) => name);
}
