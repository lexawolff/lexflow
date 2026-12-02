// Node >= 20.17; usa o TypeScript já instalado no projeto. Executa a lista de
// espera da página inicial (inscrição, avisos e limpeza) com banco e e-mail
// simulados; não acessa nada externo.
// Uso: node --test verificacao/test-lista-espera.mjs   (a partir da raiz do projeto)
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { createRequire } from 'node:module';
import { runInNewContext } from 'node:vm';
import assert from 'node:assert/strict';
import { test } from 'node:test';

const root = resolve(process.argv[2] || '.');
const requireFromProject = createRequire(resolve(root, 'package.json'));
const typescript = requireFromProject('typescript');
const { z } = requireFromProject('zod');

const quiet = { error: () => {}, log: () => {} };

function load(file, names, deps = {}) {
  const ts = readFileSync(resolve(root, 'src', file), 'utf8');
  const js = typescript.transpileModule(ts, { compilerOptions: { target: typescript.ScriptTarget.ES2022, module: typescript.ModuleKind.ESNext } }).outputText.replace(/^export\s*\{\s*\};?\s*$/gm, '').replace(/^import[\s\S]*?;\s*/gm, '').replace(/\bexport\s+/g, '');
  return runInNewContext(`${js}\n;({${names.join(',')}})`, { console: quiet, FormData, URL, URLSearchParams, AbortSignal, setTimeout, ...deps });
}

const normalized = (value) => JSON.parse(JSON.stringify(value));
const { waitlistSchema } = load('features/home/lib/waitlist-schema.ts', ['waitlistSchema'], { z });
const emails = load('features/home/emails/waitlist-emails.ts', ['buildNewEntryEmail', 'buildLaunchEmail']);
const captcha = (env = {}) => load('features/auth/lib/captcha.ts', ['getCaptchaSiteKey', 'readCaptchaToken'], { process: { env } });
const initial = { status: 'idle', message: null };

function form(values) {
  const data = new FormData();
  for (const [key, value] of Object.entries(values)) data.set(key, value);
  return data;
}

const VALID = { name: ' Ana Souza ', email: ' Ana@Exemplo.com ' };

function makeJoin({ existing = [], today = 0, verified = true, emailFails = false, createError = null } = {}) {
  const created = [];
  const sent = [];
  const tokens = [];
  const { joinWaitlist } = load('features/home/actions/join-waitlist.ts', ['joinWaitlist'], {
    ...captcha(),
    waitlistSchema,
    buildNewEntryEmail: emails.buildNewEntryEmail,
    LEGAL_CONTACT_EMAIL: 'contato@x.com',
    verifyTurnstileToken: async (token) => { tokens.push(token); return verified; },
    sendEmail: async (message) => { if (emailFails) throw new Error('falha'); sent.push(message); },
    prisma: { waitlistEntry: {
      findUnique: async ({ where }) => (existing.includes(where.email) ? { id: 'e1' } : null),
      count: async () => today,
      create: async ({ data }) => { if (createError) throw createError; created.push(data); return data; },
    } },
  });
  return { join: (values) => joinWaitlist(initial, form(values)), created, sent, tokens };
}

test('inscrição: grava nome e e-mail limpos e avisa só o contato@', async () => {
  const ctx = makeJoin();
  const state = await ctx.join(VALID);
  assert.equal(state.status, 'done');
  assert.deepEqual(normalized(ctx.created), [{ name: 'Ana Souza', email: 'ana@exemplo.com' }]);
  assert.equal(ctx.sent.length, 1);
  assert.deepEqual(normalized(ctx.sent[0].to), ['contato@x.com'], 'nada vai para o e-mail digitado');
  assert.equal(ctx.sent[0].replyTo, 'ana@exemplo.com');
});

test('inscrição: e-mail repetido recebe a mesma resposta e não grava nem avisa', async () => {
  const fresh = await makeJoin().join(VALID);
  const ctx = makeJoin({ existing: ['ana@exemplo.com'] });
  assert.deepEqual(normalized(await ctx.join(VALID)), normalized(fresh));
  assert.equal(ctx.created.length + ctx.sent.length, 0);
  const race = makeJoin({ createError: Object.assign(new Error('x'), { code: 'P2002' }) });
  assert.deepEqual(normalized(await race.join(VALID)), normalized(fresh), 'dois envios ao mesmo tempo');
  assert.equal(race.sent.length, 0);
});

test('inscrição: dados inválidos, robô no campo invisível e verificação recusada não gravam', async () => {
  for (const values of [{}, { name: 'A', email: 'ana@exemplo.com' }, { name: 'Ana', email: 'sem-arroba' }, { name: 'a'.repeat(101), email: 'ana@exemplo.com' }]) {
    const ctx = makeJoin();
    const state = await ctx.join(values);
    assert.equal(state.status, 'error');
    assert.ok(state.message);
    assert.equal(ctx.created.length, 0);
  }
  const robot = makeJoin();
  assert.equal((await robot.join({ ...VALID, website: 'http://spam' })).status, 'done');
  assert.equal(robot.created.length + robot.tokens.length, 0);
  const refused = makeJoin({ verified: false });
  assert.equal((await refused.join({ ...VALID, captchaToken: 't1' })).status, 'error');
  assert.deepEqual(refused.tokens, ['t1']);
  assert.equal(refused.created.length, 0);
});

test('inscrição: limites por dia e falhas', async () => {
  const noNotice = makeJoin({ today: 20 });
  assert.equal((await noNotice.join(VALID)).status, 'done');
  assert.equal(noNotice.created.length, 1);
  assert.equal(noNotice.sent.length, 0, 'depois de 20 avisos, só grava');
  const full = makeJoin({ today: 300 });
  assert.equal((await full.join(VALID)).status, 'error');
  assert.equal(full.created.length, 0);
  const emailDown = makeJoin({ emailFails: true });
  assert.equal((await emailDown.join(VALID)).status, 'done', 'o e-mail interno não atrapalha a inscrição');
  const dbDown = makeJoin({ createError: new Error('banco') });
  assert.equal((await dbDown.join(VALID)).status, 'error');
});

test('verificação contra robôs: só com as duas chaves, e recusa na dúvida', async () => {
  const KEYS = { TURNSTILE_SECRET_KEY: 'segredo', NEXT_PUBLIC_TURNSTILE_SITE_KEY: 'publica' };
  const make = (env, fetch) => load('lib/turnstile.ts', ['isTurnstileEnabled', 'verifyTurnstileToken'], { process: { env }, ...captcha(env), fetch });
  const never = async () => { throw new Error('não deveria chamar'); };
  for (const env of [{}, { TURNSTILE_SECRET_KEY: 'segredo' }, { NEXT_PUBLIC_TURNSTILE_SITE_KEY: 'publica' }]) {
    const off = make(env, never);
    assert.equal(off.isTurnstileEnabled(), false);
    assert.equal(await off.verifyTurnstileToken(undefined), true);
  }
  assert.equal(await make(KEYS, never).verifyTurnstileToken(undefined), false, 'sem token nem consulta');
  const calls = [];
  const answer = (data) => async (url, init) => { calls.push([url, init.body.get('secret'), init.body.get('response')]); return { json: async () => data }; };
  assert.equal(await make(KEYS, answer({ success: true })).verifyTurnstileToken('t'), true);
  assert.equal(await make(KEYS, answer({ success: false })).verifyTurnstileToken('t'), false);
  assert.deepEqual(calls[0], ['https://challenges.cloudflare.com/turnstile/v0/siteverify', 'segredo', 't']);
  assert.equal(await make(KEYS, never).verifyTurnstileToken('t'), false, 'Cloudflare fora do ar');
});

function makeService({ env = { WAITLIST_NOTIFY: 'true' }, open = true, entries = [], failFor = [] } = {}) {
  const rows = structuredClone(entries);
  const sent = [];
  const queries = [];
  const service = load('features/home/services/waitlist.ts', ['sendWaitlistLaunchEmails', 'deleteOldWaitlistEntries'], {
    process: { env },
    isSignupEnabled: () => open,
    LEGAL_CONTACT_EMAIL: 'contato@x.com',
    TRIAL_DAYS: 14,
    getAppUrl: () => 'https://app.exemplo.com',
    buildLaunchEmail: emails.buildLaunchEmail,
    sendEmail: async (message) => { if (failFor.includes(message.to[0])) throw new Error('falha'); sent.push(message); },
    prisma: { waitlistEntry: {
      findMany: async (args) => { queries.push(args); return rows.filter((row) => !row.notifiedAt).slice(0, args.take); },
      updateMany: async ({ where, data }) => {
        const row = rows.find((item) => item.id === where.id && (item.notifiedAt ?? null) === where.notifiedAt);
        if (!row) return { count: 0 };
        row.notifiedAt = data.notifiedAt;
        return { count: 1 };
      },
      deleteMany: async (args) => { queries.push(args); return { count: 2 }; },
    } },
  });
  return { ...service, rows, sent, queries };
}

const NOW = new Date('2026-12-10T12:00:00.000Z');
const entry = (id) => ({ id, email: `${id}@exemplo.com`, notifiedAt: null });

test('aviso de abertura: só com a chave ligada e o cadastro aberto', async () => {
  for (const options of [{ env: {} }, { env: { WAITLIST_NOTIFY: 'false' } }, { open: false }]) {
    const ctx = makeService({ ...options, entries: [entry('a')] });
    assert.deepEqual(normalized(await ctx.sendWaitlistLaunchEmails(NOW, 0)), { sent: 0, failed: 0 });
    assert.equal(ctx.sent.length + ctx.queries.length, 0);
  }
});

test('aviso de abertura: um e-mail por pessoa, uma vez só; quem falhou volta para a fila', async () => {
  const ctx = makeService({ entries: [entry('a'), entry('b')], failFor: ['b@exemplo.com'] });
  assert.deepEqual(normalized(await ctx.sendWaitlistLaunchEmails(NOW, 0)), { sent: 1, failed: 1 });
  assert.deepEqual(normalized(ctx.sent.map((message) => message.to)), [['a@exemplo.com']], 'ninguém vê o e-mail dos outros');
  assert.equal(ctx.rows[0].notifiedAt, NOW);
  assert.equal(ctx.rows[1].notifiedAt, null);
  await ctx.sendWaitlistLaunchEmails(NOW, 0);
  assert.equal(ctx.sent.length, 1, 'quem já recebeu não recebe de novo');
});

test('aviso de abertura: no máximo 40 por dia', async () => {
  const ctx = makeService({ entries: Array.from({ length: 50 }, (_, index) => entry(`p${index}`)) });
  assert.equal((await ctx.sendWaitlistLaunchEmails(NOW, 0)).sent, 40);
  assert.equal((await ctx.sendWaitlistLaunchEmails(NOW, 0)).sent, 10);
});

test('limpeza: 90 dias depois do aviso ou um ano depois da inscrição', async () => {
  const ctx = makeService();
  assert.deepEqual(normalized(await ctx.deleteOldWaitlistEntries(NOW)), { deleted: 2 });
  assert.deepEqual(normalized(ctx.queries[0].where.OR), [
    { notifiedAt: { lte: '2026-09-11T12:00:00.000Z' } },
    { createdAt: { lte: '2025-12-10T12:00:00.000Z' } },
  ]);
});

test('e-mails: o texto digitado não vira HTML nem chega a terceiros', () => {
  const notice = emails.buildNewEntryEmail({ name: '<img src=x>', email: 'a@x.com' });
  assert.ok(!notice.html.includes('<img'));
  assert.ok(notice.html.includes('&lt;img src=x&gt;'));
  const launch = emails.buildLaunchEmail({ appUrl: 'https://app.exemplo.com', trialDays: 14, contactEmail: 'contato@x.com' });
  for (const body of [launch.html, launch.text]) {
    assert.ok(body.includes('https://app.exemplo.com/cadastro'));
    assert.ok(body.includes('14 dias'));
    assert.ok(body.includes('contato@x.com'));
  }
});

test('migration: tabela protegida e igual ao modelo', () => {
  const sql = readFileSync(resolve(root, 'prisma/migrations/20261202120000_add_waitlist/migration.sql'), 'utf8');
  assert.match(sql, /ALTER TABLE "WaitlistEntry" ENABLE ROW LEVEL SECURITY;/);
  assert.match(sql, /CREATE UNIQUE INDEX "WaitlistEntry_email_key"/);
});
