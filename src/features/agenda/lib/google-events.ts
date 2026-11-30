/*
 * Regras para os eventos que a pessoa criou direto no Google Agenda.
 * Sem dependências de servidor: usado nas telas, nas ações e nos testes.
 *
 * - Na agenda do LexFlow, eles aparecem só para a própria pessoa, lidos do
 *   Google na hora, sem serem gravados.
 * - Só viram compromissos do escritório quando a pessoa escolhe importá-los.
 */

import type {
  calendar_v3,
} from "googleapis";

const TIME_ZONE = "America/Sao_Paulo";
const DAY_IN_MS = 24 * 60 * 60 * 1000;

// Evento do Google exibido na agenda, só para quem conectou a conta.
export type GoogleAgendaEvent = {
  id: string;
  title: string;
  dateKey: string;
  time: string | null;
  htmlLink: string | null;
  // Cor do evento no Google (#rrggbb).
  color: string;
};

// Cores de evento do Google Agenda (colorId 1 a 11), como aparecem nele.
const GOOGLE_EVENT_COLORS: Record<string, string> = {
  "1": "#7986cb",
  "2": "#33b679",
  "3": "#8e24aa",
  "4": "#e67c73",
  "5": "#f6bf26",
  "6": "#f4511e",
  "7": "#039be5",
  "8": "#616161",
  "9": "#3f51b5",
  "10": "#0b8043",
  "11": "#d50000",
};

// Cor padrão do Google Agenda (Pavão), quando a agenda não informa outra.
export const GOOGLE_DEFAULT_COLOR = "#039be5";

const HEX_COLOR = /^#[0-9a-f]{6}$/i;

// Só cores no formato #rrggbb chegam ao estilo da página.
export function safeColor(value: string | null | undefined): string | null {
  return value && HEX_COLOR.test(value) ? value.toLowerCase() : null;
}

/*
 * Texto legível sobre a cor: escuro nas cores claras (como Banana) e
 * branco nas escuras.
 */
export function readableTextColor(background: string): string {
  const hex = safeColor(background) ?? GOOGLE_DEFAULT_COLOR;
  const [r, g, b] = [1, 3, 5].map((index) => parseInt(hex.slice(index, index + 2), 16) / 255);
  const luminance = 0.2126 * r + 0.7152 * g + 0.0722 * b;

  return luminance > 0.6 ? "#1f2937" : "#ffffff";
}

// Evento oferecido na tela de importação.
export type GoogleImportCandidate = {
  id: string;
  title: string;
  dateKey: string;
  time: string | null;
  location: string | null;
  // Motivo de não poder ser importado; null quando pode.
  blockedReason: string | null;
};

function dateKeyInSaoPaulo(value: Date): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(value);
}

function timeInSaoPaulo(value: Date): string {
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: TIME_ZONE,
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).format(value);
}

function validDate(value: string | null | undefined): Date | null {
  if (!value) {
    return null;
  }

  const date = new Date(value);

  return Number.isNaN(date.getTime()) ? null : date;
}

// Criado pelo LexFlow (já é um compromisso do escritório).
export function isLexFlowEvent(
  event: calendar_v3.Schema$Event,
): boolean {
  const tag = event.extendedProperties?.private;

  return Boolean(tag?.lexflowTaskId || tag?.lexflowWorkspaceId);
}

// Aniversários, local de trabalho, tempo de foco etc. ficam de fora.
function isRegularEvent(
  event: calendar_v3.Schema$Event,
): boolean {
  return (
    Boolean(event.id) &&
    event.status !== "cancelled" &&
    (!event.eventType || event.eventType === "default")
  );
}

// Dia e hora de início no relógio do escritório.
function startOf(
  event: calendar_v3.Schema$Event,
): { dateKey: string; time: string | null } | null {
  const dateTime = validDate(event.start?.dateTime);

  if (dateTime) {
    return { dateKey: dateKeyInSaoPaulo(dateTime), time: timeInSaoPaulo(dateTime) };
  }

  if (event.start?.date && /^\d{4}-\d{2}-\d{2}$/.test(event.start.date)) {
    return { dateKey: event.start.date, time: null };
  }

  return null;
}

/*
 * Evento pessoal para exibir na agenda de quem conectou a conta. Os que já
 * são compromissos do LexFlow (com a marca ou ligados a um compromisso)
 * não se repetem.
 */
export function toGoogleAgendaEvent(
  event: calendar_v3.Schema$Event,
  linkedEventIds: ReadonlySet<string>,
  // Cor da agenda, usada nos eventos sem cor própria.
  calendarColor: string | null = null,
): GoogleAgendaEvent | null {
  if (!isRegularEvent(event) || isLexFlowEvent(event) || linkedEventIds.has(event.id!)) {
    return null;
  }

  const start = startOf(event);

  if (!start) {
    return null;
  }

  return {
    id: event.id!,
    title: event.summary?.trim() || "(sem título)",
    dateKey: start.dateKey,
    time: start.time,
    htmlLink: event.htmlLink?.startsWith("https://") ? event.htmlLink : null,
    color:
      (event.colorId ? GOOGLE_EVENT_COLORS[event.colorId] : undefined) ??
      safeColor(calendarColor) ??
      GOOGLE_DEFAULT_COLOR,
  };
}

/*
 * Motivo de um evento não poder virar compromisso do escritório:
 * - já está no LexFlow;
 * - é recorrente (o compromisso não tem repetição);
 * - é de dia inteiro e dura mais de um dia, como férias: o compromisso tem
 *   um dia só, e a sincronização encurtaria o evento no Google.
 */
export function getImportBlockReason(
  event: calendar_v3.Schema$Event,
  linkedEventIds: ReadonlySet<string>,
): string | null {
  if (isLexFlowEvent(event) || (event.id && linkedEventIds.has(event.id))) {
    return "Já está no LexFlow";
  }

  if (event.recurringEventId || (event.recurrence?.length ?? 0) > 0) {
    return "Evento que se repete";
  }

  if (event.start?.date && event.end?.date) {
    const days = (Date.parse(event.end.date) - Date.parse(event.start.date)) / DAY_IN_MS;

    if (days > 1) {
      return "Dura mais de um dia";
    }
  }

  return null;
}

export function toImportCandidate(
  event: calendar_v3.Schema$Event,
  linkedEventIds: ReadonlySet<string>,
): GoogleImportCandidate | null {
  if (!isRegularEvent(event)) {
    return null;
  }

  const start = startOf(event);

  if (!start) {
    return null;
  }

  return {
    id: event.id!,
    title: event.summary?.trim() || "(sem título)",
    dateKey: start.dateKey,
    time: start.time,
    location: event.location?.trim() || null,
    blockedReason: getImportBlockReason(event, linkedEventIds),
  };
}

/*
 * Datas do compromisso a partir do evento: com horário, início e fim
 * reais; de dia inteiro, só o dia (meio-dia UTC, como no resto do sistema).
 */
export function getImportDates(
  event: calendar_v3.Schema$Event,
): { startsAt: Date | null; endsAt: Date | null; dueDate: Date } | null {
  const start = startOf(event);

  if (!start) {
    return null;
  }

  const dueDate = new Date(`${start.dateKey}T12:00:00.000Z`);
  const startsAt = validDate(event.start?.dateTime);

  if (!startsAt) {
    return { startsAt: null, endsAt: null, dueDate };
  }

  return {
    startsAt,
    endsAt: validDate(event.end?.dateTime),
    dueDate,
  };
}
