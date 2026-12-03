// Node >= 20.17. Cifra do arquivo da cópia de segurança e regra de limpeza.
// Usa só a pasta temporária do sistema; não acessa nada externo.
// Uso: node --test verificacao/test-copia-seguranca.mjs   (a partir da raiz do projeto)
import { randomBytes } from 'node:crypto';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import assert from 'node:assert/strict';
import { after, test } from 'node:test';
import { readEncrypted, readKey, selectExpired, writeEncrypted } from '../scripts/lib/arquivo-cifrado.mjs';

const dir = mkdtempSync(join(tmpdir(), 'lexflow-copia-'));
after(() => rmSync(dir, { recursive: true, force: true }));

const key = randomBytes(32);
const entries = [
  { kind: 'header', version: 1 },
  { kind: 'row', table: 'Client', row: '{"name":"Ação\\nção"}' },
  { kind: 'file', name: 'a/b.pdf', content: randomBytes(200_000).toString('base64') },
];
const readAll = async (path, secret = key) => {
  const list = [];
  for await (const entry of readEncrypted(path, secret)) list.push(entry);
  return list;
};

test('cópia: o que entra é o que sai, e nada fica legível no arquivo', async () => {
  const path = join(dir, 'ida-e-volta.copia');
  await writeEncrypted(path, key, entries);
  assert.deepEqual(await readAll(path), entries);
  assert.ok(!readFileSync(path).includes('Client'));
});

test('cópia: chave errada, arquivo alterado ou cortado são recusados', async () => {
  const path = join(dir, 'original.copia');
  await writeEncrypted(path, key, entries);
  const original = readFileSync(path);
  await assert.rejects(readAll(path, randomBytes(32)), /chave errada/);

  const changed = Buffer.from(original);
  changed[Math.floor(changed.length / 2)] ^= 1;
  const broken = { 'alterado.copia': changed, 'cortado.copia': original.subarray(0, original.length - 40) };
  for (const [name, content] of Object.entries(broken)) {
    writeFileSync(join(dir, name), content);
    await assert.rejects(readAll(join(dir, name)), /alterado, incompleto/);
  }
  writeFileSync(join(dir, 'outro.copia'), Buffer.alloc(100));
  await assert.rejects(readAll(join(dir, 'outro.copia')), /Não é uma cópia/);
  writeFileSync(join(dir, 'vazio.copia'), '');
  await assert.rejects(readAll(join(dir, 'vazio.copia')), /incompleto/);
});

test('cópia: nunca sobrescreve um arquivo existente', async () => {
  const path = join(dir, 'existente.copia');
  writeFileSync(path, 'conteudo');
  await assert.rejects(writeEncrypted(path, key, entries), { code: 'EEXIST' });
  assert.equal(readFileSync(path, 'utf8'), 'conteudo');
});

test('cópia: a chave precisa ter 32 bytes', () => {
  assert.equal(readKey(key.toString('base64')).length, 32);
  for (const invalid of [undefined, '', 'curta', randomBytes(16).toString('base64')]) {
    assert.throws(() => readKey(invalid), /32 bytes/);
  }
});

test('limpeza: só cópias com mais de 90 dias, mantendo sempre as 7 mais novas', () => {
  const now = new Date('2026-12-03T12:00:00.000Z');
  const old = Array.from({ length: 9 }, (_, index) => `lexflow-2026-01-0${index + 1}-120000.copia`);
  const recent = 'lexflow-2026-12-02-120000.copia';
  const rule = { maxDays: 90, keep: 7 };
  assert.deepEqual(selectExpired(old, now, rule).sort(), old.slice(0, 2), 'sem cópias novas, as 7 últimas ficam');
  assert.deepEqual(selectExpired([recent, ...old], now, rule).sort(), old.slice(0, 3));
  assert.deepEqual(selectExpired(['foto.jpg', 'lexflow.copia', '../lexflow-2020-01-01-120000.copia'], now, { maxDays: 90, keep: 0 }), []);
  assert.deepEqual(selectExpired([recent], now, { maxDays: 90, keep: 0 }), []);
});
