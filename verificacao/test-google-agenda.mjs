// Node >= 20.17; usa o TypeScript já instalado no projeto. Executa a regra real de importação
// do Google Agenda (applyGoogleEvent) com banco simulado; não acessa o Google.
// Uso: node --test verificacao/test-google-agenda.mjs   (a partir da raiz do projeto)
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { createRequire } from 'node:module';
import { runInNewContext } from 'node:vm';
import assert from 'node:assert/strict';
import { test } from 'node:test';

const root = resolve(process.argv[2] || '.');
const typescript = createRequire(resolve(root, 'package.json'))('typescript');

const TaskSource = { LEXFLOW: 'LEXFLOW', GOOGLE_CALENDAR: 'GOOGLE_CALENDAR' };
const TaskStatus = { PENDENTE: 'PENDENTE', EM_ANDAMENTO: 'EM_ANDAMENTO', CONCLUIDA: 'CONCLUIDA', CANCELADA: 'CANCELADA', ATRASADA: 'ATRASADA' };
const TaskType = { OUTRO: 'OUTRO', AUDIENCIA: 'AUDIENCIA' };

function setup(tasks = []) {
  const state = { tasks: structuredClone(tasks), created: [], updated: [], lookups: 0 };
  const matches = (row, where) => Object.entries(where).every(([key, value]) => row[key] === value);
  const prisma = {
    task: {
      findFirst: async ({ where }) => { state.lookups += 1; return state.tasks.find((row) => matches(row, where)) ?? null; },
      findMany: async ({ where }) => state.tasks.filter((row) => row.googleConnectionId === where.googleConnectionId && row.googleEventId),
      create: async ({ data }) => { state.created.push(data); return data; },
      update: async ({ where, data }) => { state.updated.push({ id: where.id, data }); return data; },
    },
  };
  const ts = readFileSync(resolve(root, 'src/features/settings/services/sync-google-calendar.ts'), 'utf8');
  const js = typescript.transpileModule(ts, { compilerOptions: { target: typescript.ScriptTarget.ES2022, module: typescript.ModuleKind.ESNext } })
    .outputText.replace(/^import[\s\S]*?;\s*/gm, '').replace(/\bexport\s+/g, '');
  const lib = runInNewContext(`${js}\n;({ applyGoogleEvent, pullGoogleChanges, buildGoogleEvent })`, {
    prisma, TaskSource, TaskStatus, TaskType, console, Intl, Date, Set,
    google: {}, decryptSecret: () => '', createGoogleOAuthClient: () => ({}),
  });
  return {
    apply: (event) => applyGoogleEvent(connection, event),
    pull: (items) => lib.pullGoogleChanges(connection, { events: { list: async () => ({ data: { items, nextSyncToken: 'token-novo' } }) } }, null),
    buildGoogleEvent: lib.buildGoogleEvent,
    state,
  };
  function applyGoogleEvent(...args) { return lib.applyGoogleEvent(...args); }
}

// Tarefa do LexFlow alterada pela última vez há um dia.
const earlier = new Date(Date.now() - 24 * 60 * 60 * 1000);
const lexflowTask = (extra = {}) => ({ id: 't-lexflow', workspaceId: 'w1', title: 'Audiência', source: 'LEXFLOW', status: 'PENDENTE', googleConnectionId: 'conn-1', googleEventId: 'g-lexflow', updatedAt: earlier, ...extra });

const connection = { id: 'conn-1', workspaceId: 'w1', userId: 'u1', calendarId: 'primary' };
const tomorrow = new Date(Date.now() + 24 * 60 * 60 * 1000);
const later = new Date(tomorrow.getTime() + 60 * 60 * 1000);
const timed = { start: { dateTime: tomorrow.toISOString() }, end: { dateTime: later.toISOString() } };
const lexflowTag = (taskId) => ({ extendedProperties: { private: { lexflowTaskId: taskId, lexflowWorkspaceId: 'w1' } } });

test('evento pessoal novo do Google não vira tarefa do escritório', async () => {
  const ctx = setup();
  const result = await ctx.apply({ id: 'g-pessoal', summary: 'Consulta médica', status: 'confirmed', ...timed });
  assert.equal(result.updated, 0);
  assert.equal(ctx.state.created.length + ctx.state.updated.length, 0);
});

test('evento pessoal já importado deixa de ser atualizado ou cancelado', async () => {
  const legacy = { id: 't-legado', workspaceId: 'w1', source: 'GOOGLE_CALENDAR', status: 'PENDENTE', googleConnectionId: 'conn-1', googleEventId: 'g-antigo', updatedAt: earlier };
  const ctx = setup([legacy]);
  await ctx.apply({ id: 'g-antigo', summary: 'Novo título pessoal', status: 'confirmed', ...timed });
  await ctx.apply({ id: 'g-antigo', status: 'cancelled' });
  assert.equal(ctx.state.updated.length, 0);
});

test('compromisso criado no LexFlow continua sincronizando a partir do Google', async () => {
  const ctx = setup([lexflowTask()]);
  const moved = await ctx.apply({ id: 'g-lexflow', summary: 'Audiência remarcada', status: 'confirmed', updated: new Date().toISOString(), ...timed, ...lexflowTag('t-lexflow') });
  assert.equal(moved.updated, 1);
  assert.equal(ctx.state.updated[0].data.title, 'Audiência remarcada');
});

test('apagar o evento no Google não cancela o compromisso no LexFlow', async () => {
  const ctx = setup([lexflowTask()]);
  const result = await ctx.apply({ id: 'g-lexflow', status: 'cancelled', updated: new Date().toISOString(), ...lexflowTag('t-lexflow') });
  assert.equal(result.updated, 0);
  assert.equal(ctx.state.updated.length, 0, 'status e dados ficam como estão');
  assert.equal(ctx.buildGoogleEvent({ ...lexflowTask(), dueDate: tomorrow, startsAt: null, endsAt: null, description: null, location: null }).status, 'confirmed', 'o próximo envio restaura o evento');
});

test('vence a versão mais recente: alteração do LexFlow posterior ao evento não é sobrescrita', async () => {
  const changedInLexFlow = setup([lexflowTask({ updatedAt: new Date() })]);
  const stale = await changedInLexFlow.apply({ id: 'g-lexflow', summary: 'Data antiga do Google', status: 'confirmed', updated: earlier.toISOString(), ...timed, ...lexflowTag('t-lexflow') });
  assert.equal(stale.updated, 0);
  assert.equal(changedInLexFlow.state.updated.length, 0, 'o envio é que atualiza o Google');

  const changedInGoogle = setup([lexflowTask()]);
  const fresh = await changedInGoogle.apply({ id: 'g-lexflow', summary: 'Remarcada no Google', status: 'confirmed', updated: new Date().toISOString(), ...timed, ...lexflowTag('t-lexflow') });
  assert.equal(fresh.updated, 1);
});

test('leitura completa: eventos pessoais são pulados sem consultar o banco', async () => {
  const ctx = setup([lexflowTask(), lexflowTask({ id: 't-antiga', googleEventId: 'g-sem-marca' })]);
  const personal = Array.from({ length: 200 }, (_, index) => ({ id: `g-pessoal-${index}`, summary: 'Pessoal', status: 'confirmed', ...timed }));
  const result = await ctx.pull([
    ...personal,
    { id: 'g-lexflow', summary: 'Com marca', status: 'confirmed', updated: new Date().toISOString(), ...timed, ...lexflowTag('t-lexflow') },
    { id: 'g-sem-marca', summary: 'Sem marca, ligado', status: 'confirmed', updated: new Date().toISOString(), ...timed },
  ]);
  assert.equal(result.updated, 2);
  assert.equal(result.nextSyncToken, 'token-novo');
  assert.ok(ctx.state.lookups <= 4, `consultas ao banco: ${ctx.state.lookups}`);
});

test('tarefa do LexFlow publicada sem marca (versão antiga) continua sincronizando', async () => {
  const task = { id: 't-antiga', workspaceId: 'w1', source: 'LEXFLOW', status: 'PENDENTE', googleConnectionId: 'conn-1', googleEventId: 'g-sem-marca', updatedAt: earlier };
  const ctx = setup([task]);
  const result = await ctx.apply({ id: 'g-sem-marca', summary: 'Perícia', status: 'confirmed', ...timed });
  assert.equal(result.updated, 1);
});

test('evento marcado de outro escritório é ignorado', async () => {
  const ctx = setup();
  const result = await ctx.apply({ id: 'g-outro', summary: 'X', status: 'confirmed', ...timed, extendedProperties: { private: { lexflowTaskId: 't9', lexflowWorkspaceId: 'w2' } } });
  assert.equal(result.updated, 0);
  assert.equal(ctx.state.created.length + ctx.state.updated.length, 0);
});

// ---------- Utilitários usados pelas correções ----------
function loadModule(file, names, deps = {}) {
  const ts = readFileSync(resolve(root, 'src', file), 'utf8');
  const js = typescript.transpileModule(ts, { compilerOptions: { target: typescript.ScriptTarget.ES2022, module: typescript.ModuleKind.ESNext } })
    .outputText.replace(/^export\s*\{\s*\};?\s*$/gm, '').replace(/^import[\s\S]*?;\s*/gm, '').replace(/\bexport\s+/g, '');
  return runInNewContext(`${js}\n;({${names.join(',')}})`, { console, Intl, Date, FormData, URL, ...deps });
}

test('fuso do escritório: hora digitada vira o instante certo, seguindo as regras do fuso', () => {
  const { officeDateTimeToUtc } = loadModule('lib/format/date.ts', ['officeDateTimeToUtc']);
  assert.equal(officeDateTimeToUtc('2026-11-30', '14:30').toISOString(), '2026-11-30T17:30:00.000Z');
  assert.equal(officeDateTimeToUtc('2026-11-30', '00:00').toISOString(), '2026-11-30T03:00:00.000Z');
  assert.equal(officeDateTimeToUtc('2026-12-31', '23:15').toISOString(), '2027-01-01T02:15:00.000Z');
  // Dezembro de 2018 tinha horário de verão (UTC-2): o cálculo acompanha.
  assert.equal(officeDateTimeToUtc('2018-12-01', '14:00').toISOString(), '2018-12-01T16:00:00.000Z');
});

test('Google: permissão da agenda conferida no retorno da autorização', () => {
  const { hasCalendarEventsScope } = loadModule('lib/google-calendar.ts', ['hasCalendarEventsScope', 'GOOGLE_CALENDAR_EVENTS_SCOPE']);
  assert.equal(hasCalendarEventsScope('openid https://www.googleapis.com/auth/userinfo.email https://www.googleapis.com/auth/calendar.events'), true);
  assert.equal(hasCalendarEventsScope('openid https://www.googleapis.com/auth/userinfo.email'), false);
  assert.equal(hasCalendarEventsScope('https://www.googleapis.com/auth/calendar.events.readonly'), false);
  assert.equal(hasCalendarEventsScope(undefined), false);
});

test('Google: aviso na tela quando o LexFlow salvou e o Google não recebeu', () => {
  const { googleSyncWarning } = loadModule('features/agenda/services/sync-task-google-calendar.ts', ['googleSyncWarning'], { TaskStatus });
  assert.equal(googleSyncWarning({ success: true, synced: true, action: 'created' }), null);
  assert.equal(googleSyncWarning({ success: true, synced: false, reason: 'not-connected' }), null);
  assert.match(googleSyncWarning({ success: false, synced: false, reason: 'reauth-required', error: 'x' }), /conexão com a conta Google expirou/);
  assert.match(googleSyncWarning({ success: false, synced: false, reason: 'google-error', error: 'x' }), /Sincronizar agora/);
});

class ActionError extends Error {}

function loadDelete(googleResult) {
  const calls = { deleted: [] };
  const { deleteAgendaTask } = loadModule('features/agenda/actions/delete-agenda-task.ts', ['deleteAgendaTask'], {
    ActionError,
    runAction: async (handler) => { try { return await handler(); } catch (error) { if (error instanceof ActionError) return { actionError: error.message }; throw error; } },
    revalidatePath: () => {},
    requireWorkspacePermission: async () => ({ workspace: { id: 'w1' } }),
    deleteAgendaTaskSchema: { safeParse: (value) => ({ success: true, data: value }) },
    deleteTaskFromGoogleCalendar: async () => googleResult,
    prisma: { task: {
      findFirst: async () => ({ id: 't1', clientId: null, caseId: null, googleEventId: 'g1', googleConnectionId: 'conn-outro' }),
      delete: async ({ where }) => { calls.deleted.push(where.id); },
    } },
  });
  const form = new FormData();
  form.set('taskId', 't1');
  return { calls, run: () => deleteAgendaTask(form) };
}

test('excluir compromisso: conexão Google vencida não trava o escritório; falha passageira trava', async () => {
  const expired = loadDelete({ success: false, synced: false, reason: 'reauth-required', error: 'x' });
  const result = await expired.run();
  assert.equal(result.success, true);
  assert.match(result.googleWarning, /O evento continua na agenda Google vinculada/);
  assert.deepEqual(expired.calls.deleted, ['t1']);

  const transient = loadDelete({ success: false, synced: false, reason: 'google-error', error: 'x' });
  assert.match((await transient.run()).actionError, /Tente novamente em instantes/);
  assert.deepEqual(transient.calls.deleted, []);

  const ok = loadDelete({ success: true, synced: true, action: 'deleted' });
  assert.equal((await ok.run()).googleWarning, null);
});

test('desconectar: a chave do Google é apagada, mesmo se a revogação falhar', async () => {
  const updates = [];
  const { disconnectGoogleCalendarAction } = loadModule('features/settings/actions/disconnect-google-calendar.ts', ['disconnectGoogleCalendarAction'], {
    safeErrorSummary: () => ({}),
    revalidatePath: () => {},
    requireCurrentUser: async () => ({ id: 'u1' }),
    getCurrentWorkspaceAccess: async () => ({ workspace: { id: 'w1' } }),
    decryptSecret: () => 'refresh-token',
    createGoogleOAuthClient: () => ({ revokeToken: async () => { throw new Error('Google fora do ar'); } }),
    prisma: { googleCalendarConnection: {
      findUnique: async () => ({ id: 'conn-1', refreshTokenEncrypted: 'cifrado' }),
      update: async ({ data }) => { updates.push(data); },
    } },
  });
  assert.equal((await disconnectGoogleCalendarAction()).success, true);
  assert.equal(updates[0].refreshTokenEncrypted, '');
  assert.equal(updates[0].googleAccountEmail, null);
  assert.equal(updates[0].syncFromGoogle, false);
  assert.equal(updates[0].syncToGoogle, false);
});

test('sincronizar agora: conta desconectada não chama o Google', async () => {
  let synced = 0;
  const { syncGoogleCalendarAction } = loadModule('features/settings/actions/sync-google-calendar.ts', ['syncGoogleCalendarAction'], {
    GOOGLE_REAUTH_MESSAGE: 'reconecte', isGoogleReauthRequired: () => false, safeErrorSummary: () => ({}),
    revalidatePath: () => {},
    requireCurrentUser: async () => ({ id: 'u1' }),
    getCurrentWorkspaceAccess: async () => ({ workspace: { id: 'w1' }, membership: {} }),
    canUsePermission: () => true,
    syncGoogleCalendar: async () => { synced += 1; return { updated: 0, exported: 0, skippedRecurring: 0 }; },
    prisma: { googleCalendarConnection: { findUnique: async () => ({ id: 'conn-1', refreshTokenEncrypted: '', syncFromGoogle: false, syncToGoogle: false }) } },
  });
  const result = await syncGoogleCalendarAction();
  assert.equal(result.success, false);
  assert.match(result.error, /Nenhuma conta Google Agenda está conectada/);
  assert.equal(synced, 0);
});

// ---------- Eventos do Google: só para quem conectou e importação escolhida ----------
const { z } = createRequire(resolve(root, 'package.json'))('zod');
const googleEvents = loadModule('features/agenda/lib/google-events.ts', ['toGoogleAgendaEvent', 'getImportBlockReason', 'toImportCandidate', 'getImportDates', 'isLexFlowEvent', 'readableTextColor', 'safeColor']);
const plainValue = (value) => JSON.parse(JSON.stringify(value));
const timedEvent = (extra = {}) => ({ id: 'g1', status: 'confirmed', summary: 'Reunião', start: { dateTime: '2026-12-02T17:30:00Z' }, end: { dateTime: '2026-12-02T18:30:00Z' }, htmlLink: 'https://www.google.com/calendar/event?eid=1', ...extra });

test('Google na agenda: evento pessoal aparece no horário de São Paulo; os do LexFlow e os especiais não repetem', () => {
  const none = new Set();
  assert.deepEqual(plainValue(googleEvents.toGoogleAgendaEvent(timedEvent(), none)), { id: 'g1', title: 'Reunião', dateKey: '2026-12-02', time: '14:30', htmlLink: 'https://www.google.com/calendar/event?eid=1', color: '#039be5' }, 'sem cor própria, a padrão do Google');
  assert.deepEqual(plainValue(googleEvents.toGoogleAgendaEvent({ id: 'g2', summary: ' ', start: { date: '2026-12-03' }, end: { date: '2026-12-04' } }, none)), { id: 'g2', title: '(sem título)', dateKey: '2026-12-03', time: null, htmlLink: null, color: '#039be5' }, 'sem cor nenhuma, a padrão do Google');
  assert.equal(googleEvents.toGoogleAgendaEvent(timedEvent({ colorId: '11' }), none).color, '#d50000', 'cor escolhida no evento');
  assert.equal(googleEvents.toGoogleAgendaEvent(timedEvent({ colorId: '99' }), none).color, '#039be5', 'cor desconhecida vira a padrão');
  assert.equal(googleEvents.safeColor('red;background:url(x)'), null, 'cor fora do formato é descartada');
  assert.equal(googleEvents.readableTextColor('#f6bf26'), '#1f2937', 'texto escuro na cor Banana');
  assert.equal(googleEvents.readableTextColor('#3f51b5'), '#ffffff', 'texto branco na cor Mirtilo');
  assert.equal(googleEvents.toGoogleAgendaEvent(timedEvent({ extendedProperties: { private: { lexflowTaskId: 't1' } } }), none), null, 'já é compromisso do LexFlow');
  assert.equal(googleEvents.toGoogleAgendaEvent(timedEvent(), new Set(['g1'])), null, 'ligado a um compromisso importado');
  assert.equal(googleEvents.toGoogleAgendaEvent(timedEvent({ status: 'cancelled' }), none), null);
  assert.equal(googleEvents.toGoogleAgendaEvent(timedEvent({ eventType: 'birthday' }), none), null);
  assert.equal(googleEvents.toGoogleAgendaEvent(timedEvent({ htmlLink: 'javascript:alert(1)' }), none).htmlLink, null, 'só links https');
});

test('importação: recorrentes, de vários dias e já importados ficam de fora; datas do compromisso', () => {
  const none = new Set();
  assert.equal(googleEvents.getImportBlockReason(timedEvent(), none), null);
  assert.equal(googleEvents.getImportBlockReason(timedEvent({ recurringEventId: 'serie' }), none), 'Evento que se repete');
  assert.equal(googleEvents.getImportBlockReason({ id: 'f', start: { date: '2026-12-20' }, end: { date: '2027-01-05' } }, none), 'Dura mais de um dia');
  assert.equal(googleEvents.getImportBlockReason({ id: 'd', start: { date: '2026-12-20' }, end: { date: '2026-12-21' } }, none), null, 'um dia inteiro pode');
  assert.equal(googleEvents.getImportBlockReason(timedEvent(), new Set(['g1'])), 'Já está no LexFlow');
  const timed = plainValue(googleEvents.getImportDates(timedEvent()));
  assert.deepEqual(timed, { startsAt: '2026-12-02T17:30:00.000Z', endsAt: '2026-12-02T18:30:00.000Z', dueDate: '2026-12-02T12:00:00.000Z' });
  assert.deepEqual(plainValue(googleEvents.getImportDates({ id: 'd', start: { date: '2026-12-20' }, end: { date: '2026-12-21' } })), { startsAt: null, endsAt: null, dueDate: '2026-12-20T12:00:00.000Z' });
});

class ImportActionError extends Error {}

function loadImport({ connection = { id: 'conn-1', calendarId: 'primary', refreshTokenEncrypted: 'cifrado', syncFromGoogle: true, syncToGoogle: true }, linked = [], listed = [], byId = {}, listError = null } = {}) {
  const calls = { created: [], gets: [], revalidated: [] };
  const calendar = { events: {
    list: async () => { if (listError) throw listError; return { data: { items: listed } }; },
    get: async ({ eventId }) => { calls.gets.push(eventId); const found = byId[eventId]; if (!found) throw Object.assign(new Error('not found'), { code: 404 }); return { data: found }; },
  } };
  const actions = loadModule('features/agenda/actions/import-google-events.ts', ['listGoogleEventsForImport', 'importGoogleEvents'], {
    z, TaskSource, TaskStatus, TaskType: { ...TaskType, PRAZO_PROCESSUAL: 'PRAZO_PROCESSUAL', PERICIA: 'PERICIA' },
    ActionError: ImportActionError,
    runActionResult: async (fn) => { try { return await fn(); } catch (error) { if (error instanceof ImportActionError) return { success: false, message: error.message }; throw error; } },
    revalidatePath: (path) => calls.revalidated.push(path),
    createCalendarApi: () => calendar,
    GOOGLE_REAUTH_MESSAGE: 'Reconecte sua conta Google.',
    isGoogleReauthRequired: (error) => error?.message === 'invalid_grant',
    safeErrorSummary: () => ({}),
    requireWorkspacePermission: async (permission) => { assert.equal(permission, 'AGENDA_CREATE'); return { workspace: { id: 'w1' }, user: { id: 'u1' } }; },
    prisma: {
      googleCalendarConnection: { findUnique: async () => connection },
      task: {
        findMany: async () => linked.map((googleEventId) => ({ googleEventId })),
        create: async ({ data }) => { calls.created.push(data); return { id: 't-novo', ...data }; },
      },
    },
    getImportBlockReason: googleEvents.getImportBlockReason,
    getImportDates: googleEvents.getImportDates,
    toImportCandidate: googleEvents.toImportCandidate,
  });
  return { ...actions, calls };
}

test('importar: lista esconde as repetições e marca o que não pode; sem conexão, orienta', async () => {
  const ctx = loadImport({ listed: [timedEvent(), timedEvent({ id: 'r1', recurringEventId: 'serie' }), timedEvent({ id: 'r2', recurringEventId: 'serie' }), { id: 'f', summary: 'Férias', start: { date: '2026-12-20' }, end: { date: '2027-01-05' } }] });
  const result = plainValue(await ctx.listGoogleEventsForImport());
  assert.equal(result.success, true);
  assert.deepEqual(result.data.candidates.map((c) => [c.id, c.blockedReason]), [['g1', null], ['f', 'Dura mais de um dia']]);
  assert.equal(result.data.hiddenRecurring, 2);

  const disconnected = loadImport({ connection: { id: 'conn-1', calendarId: 'primary', refreshTokenEncrypted: '', syncFromGoogle: false, syncToGoogle: false } });
  assert.match(plainValue(await disconnected.listGoogleEventsForImport()).message, /Conecte sua conta Google/);

  const expired = loadImport({ listError: new Error('invalid_grant') });
  assert.match(plainValue(await expired.listGoogleEventsForImport()).message, /Reconecte/);
});

test('importar: relê cada evento no Google, cria o compromisso ligado a ele e ignora o que não pode', async () => {
  const ctx = loadImport({
    linked: ['ja'],
    byId: {
      g1: timedEvent({ summary: 'Audiência - Maria', location: 'Fórum', description: 'Sala 3' }),
      serie: timedEvent({ id: 'serie', recurringEventId: 'x' }),
      ja: timedEvent({ id: 'ja' }),
      cancelado: timedEvent({ id: 'cancelado', status: 'cancelled' }),
    },
  });
  const result = plainValue(await ctx.importGoogleEvents([
    { eventId: 'g1', type: 'AUDIENCIA' },
    { eventId: 'g1', type: 'AUDIENCIA' },
    { eventId: 'serie', type: 'OUTRO' },
    { eventId: 'ja', type: 'OUTRO' },
    { eventId: 'cancelado', type: 'OUTRO' },
    { eventId: 'apagado', type: 'OUTRO' },
  ]));
  assert.equal(result.success, true);
  assert.deepEqual(result.data, { imported: 1, skipped: 4 }, 'repetido conta uma vez');
  assert.deepEqual(ctx.calls.gets, ['g1', 'serie', 'ja', 'cancelado', 'apagado']);
  const [task] = plainValue(ctx.calls.created);
  assert.equal(task.title, 'Audiência - Maria');
  assert.equal(task.type, 'AUDIENCIA');
  assert.equal(task.source, 'LEXFLOW', 'passa a ser sincronizado como os criados no LexFlow');
  assert.equal(task.googleConnectionId, 'conn-1');
  assert.equal(task.googleEventId, 'g1');
  assert.equal(task.location, 'Fórum');
  assert.equal(task.startsAt, '2026-12-02T17:30:00.000Z');
  assert.deepEqual(ctx.calls.revalidated, ['/agenda', '/dashboard']);

  for (const selections of [[], [{ eventId: 'g1', type: 'INEXISTENTE' }], 'lixo']) {
    const refused = loadImport();
    assert.equal(plainValue(await refused.importGoogleEvents(selections)).success, false);
    assert.equal(refused.calls.created.length, 0);
  }
});

function loadPersonal({ connection = { id: 'conn-1', calendarId: 'primary', refreshTokenEncrypted: 'cifrado', syncFromGoogle: true }, list }) {
  return loadModule('features/agenda/services/get-google-personal-events.ts', ['getGooglePersonalEvents'], {
    setTimeout, clearTimeout,
    createCalendarApi: () => ({ events: { list } }),
    isGoogleReauthRequired: (error) => error?.message === 'invalid_grant',
    officeDateTimeToUtc: (dateKey) => new Date(`${dateKey}T03:00:00Z`),
    safeErrorSummary: () => ({}),
    toGoogleAgendaEvent: googleEvents.toGoogleAgendaEvent,
    prisma: {
      googleCalendarConnection: { findUnique: async () => connection },
      task: { findMany: async () => [{ googleEventId: 'importado' }] },
    },
  }).getGooglePersonalEvents({ workspaceId: 'w1', userId: 'u1', fromKey: '2026-11-30', toKeyExclusive: '2027-01-11' });
}

test('agenda: eventos do Google lidos na hora; sem conexão, com conexão vencida ou com o Google lento, a agenda abre sem eles', async () => {
  const ok = plainValue(await loadPersonal({ list: async (params) => { assert.equal(params.singleEvents, true); return { data: { items: [timedEvent(), timedEvent({ id: 'importado' })] } }; } }));
  assert.equal(ok.status, 'ok');
  assert.deepEqual(ok.events.map((e) => e.id), ['g1'], 'o importado já aparece como compromisso');
  assert.equal(ok.events[0].color, '#039be5', 'sem cor própria, a padrão do Google');

  assert.equal((await loadPersonal({ connection: null, list: async () => ({ data: {} }) })).status, 'not-connected');
  assert.equal((await loadPersonal({ list: async () => { throw new Error('invalid_grant'); } })).status, 'reauth');
  const slow = await loadPersonal({ list: () => new Promise(() => {}) });
  assert.equal(slow.status, 'error');
  assert.equal(slow.events.length, 0);
});

test('sincronizar: evento em que a pessoa só é convidada é pulado; os demais seguem e limite de uso interrompe', async () => {
  const run = async (patchError) => {
    const patched = [];
    const lib = loadModule('features/settings/services/sync-google-calendar.ts', ['syncGoogleCalendar'], {
      TaskSource, TaskStatus,
      google: { calendar: () => ({ events: {
        patch: async ({ eventId }) => { if (eventId === 'g-convite' && patchError) throw patchError; patched.push(eventId); return { data: { id: eventId } }; },
        insert: async () => ({ data: { id: 'novo' } }),
      } }) },
      decryptSecret: () => 'tok', createGoogleOAuthClient: () => ({ setCredentials() {} }),
      prisma: {
        membership: { count: async () => 1 },
        task: {
          findMany: async () => [
            { id: 't1', workspaceId: 'w1', title: 'Audiência importada', description: null, location: null, status: 'PENDENTE', startsAt: null, endsAt: null, dueDate: new Date('2026-12-02T12:00:00Z'), googleConnectionId: 'conn-1', googleCalendarId: 'primary', googleEventId: 'g-convite' },
            { id: 't2', workspaceId: 'w1', title: 'Prazo', description: null, location: null, status: 'PENDENTE', startsAt: null, endsAt: null, dueDate: new Date('2026-12-03T12:00:00Z'), googleConnectionId: 'conn-1', googleCalendarId: 'primary', googleEventId: 'g-prazo' },
          ],
          update: async () => ({}),
        },
        googleCalendarConnection: { update: async () => ({}) },
      },
    });
    const result = await lib.syncGoogleCalendar({ id: 'conn-1', workspaceId: 'w1', userId: 'u1', calendarId: 'primary', refreshTokenEncrypted: 'x', syncToken: null, syncFromGoogle: false, syncToGoogle: true });
    return { result: plainValue(result), patched };
  };
  const forbidden = Object.assign(new Error('forbidden'), { code: 403, response: { status: 403, data: { error: { errors: [{ reason: 'forbiddenForNonOrganizer' }] } } } });
  const skipped = await run(forbidden);
  assert.equal(skipped.result.exported, 1);
  assert.deepEqual(skipped.patched, ['g-prazo'], 'o outro compromisso continua sincronizando');

  const rateLimited = Object.assign(new Error('rate'), { code: 403, response: { status: 403, data: { error: { errors: [{ reason: 'rateLimitExceeded' }] } } } });
  await assert.rejects(run(rateLimited), /rate/, 'limite de uso interrompe para tentar depois');
});
