"use server";

import {
  TaskSource,
  TaskStatus,
  TaskType,
} from "@prisma/client";

import {
  revalidatePath,
} from "next/cache";

import {
  z,
} from "zod";

import {
  ActionError,
} from "@/lib/actions/action-error";

import type {
  ActionResult,
} from "@/lib/actions/action-result";

import {
  runActionResult,
} from "@/lib/actions/run-action";

import {
  createCalendarApi,
} from "@/lib/google-calendar";

import {
  GOOGLE_REAUTH_MESSAGE,
  isGoogleReauthRequired,
} from "@/lib/google-oauth-error";

import {
  requireWorkspacePermission,
} from "@/lib/permissions";

import {
  prisma,
} from "@/lib/prisma";

import {
  safeErrorSummary,
} from "@/lib/security/safe-error";

import {
  getImportBlockReason,
  getImportDates,
  type GoogleImportCandidate,
  toImportCandidate,
} from "../lib/google-events";

const DAY_IN_MS = 24 * 60 * 60 * 1000;

// Período oferecido na importação.
const IMPORT_PAST_DAYS = 30;
const IMPORT_FUTURE_DAYS = 365;
const MAX_LISTED = 250;
const MAX_PER_IMPORT = 100;

const NOT_CONNECTED_MESSAGE =
  "Conecte sua conta Google em Configurações > Integrações para importar eventos.";

const RECURRING_REASON = "Evento que se repete";

export type GoogleImportList = {
  candidates: GoogleImportCandidate[];
  // Ocorrências de eventos que se repetem, deixadas de fora da lista.
  hiddenRecurring: number;
};

async function getConnection(
  workspaceId: string,
  userId: string,
) {
  const connection =
    await prisma.googleCalendarConnection.findUnique({
      where: {
        workspaceId_userId: {
          workspaceId,
          userId,
        },
      },
      select: {
        id: true,
        calendarId: true,
        refreshTokenEncrypted: true,
        syncFromGoogle: true,
        syncToGoogle: true,
      },
    });

  if (
    !connection ||
    !connection.refreshTokenEncrypted ||
    (!connection.syncFromGoogle && !connection.syncToGoogle)
  ) {
    throw new ActionError(NOT_CONNECTED_MESSAGE);
  }

  return connection;
}

async function getLinkedEventIds(
  workspaceId: string,
  connectionId: string,
): Promise<Set<string>> {
  const linked =
    await prisma.task.findMany({
      where: {
        workspaceId,
        googleConnectionId: connectionId,
        googleEventId: { not: null },
      },
      select: { googleEventId: true },
    });

  return new Set(linked.map((task) => task.googleEventId!));
}

function googleFailure(error: unknown): never {
  if (isGoogleReauthRequired(error)) {
    throw new ActionError(GOOGLE_REAUTH_MESSAGE);
  }

  console.error(
    "Falha ao ler o Google Agenda para importar:",
    safeErrorSummary(error),
  );

  throw new ActionError(
    "Não foi possível ler o Google Agenda agora. Tente de novo em instantes.",
  );
}

function googleStatus(error: unknown): number | null {
  const candidate = error as { code?: number; response?: { status?: number } } | null;

  return candidate?.code ?? candidate?.response?.status ?? null;
}

/*
 * Lista os eventos da agenda principal da pessoa (de 30 dias atrás até um
 * ano à frente) para ela escolher quais viram compromissos do escritório.
 */
async function listGoogleEventsForImportImpl(): Promise<ActionResult<GoogleImportList>> {
  const { workspace, user } =
    await requireWorkspacePermission("AGENDA_CREATE");

  const connection = await getConnection(workspace.id, user.id);
  const linkedEventIds = await getLinkedEventIds(workspace.id, connection.id);
  const calendar = createCalendarApi(connection.refreshTokenEncrypted);
  const now = Date.now();

  let items;

  try {
    const response =
      await calendar.events.list({
        calendarId: connection.calendarId,
        timeMin: new Date(now - IMPORT_PAST_DAYS * DAY_IN_MS).toISOString(),
        timeMax: new Date(now + IMPORT_FUTURE_DAYS * DAY_IN_MS).toISOString(),
        singleEvents: true,
        orderBy: "startTime",
        showDeleted: false,
        maxResults: MAX_LISTED,
        fields: "items(id,status,summary,location,start,end,eventType,recurringEventId,recurrence,extendedProperties)",
      });

    items = response.data.items ?? [];
  } catch (error) {
    googleFailure(error);
  }

  const all = items
    .map((event) => toImportCandidate(event, linkedEventIds))
    .filter((candidate): candidate is GoogleImportCandidate => candidate !== null);

  return {
    success: true,
    data: {
      candidates: all.filter((candidate) => candidate.blockedReason !== RECURRING_REASON),
      hiddenRecurring: all.filter((candidate) => candidate.blockedReason === RECURRING_REASON).length,
    },
  };
}

const importSchema =
  z.array(
    z.object({
      eventId: z.string().min(1).max(1024),
      type: z.nativeEnum(TaskType),
    }),
  )
    .min(1, "Escolha ao menos um evento.")
    .max(MAX_PER_IMPORT, `Importe até ${MAX_PER_IMPORT} eventos por vez.`);

/*
 * Transforma os eventos escolhidos em compromissos do escritório, ligados
 * ao evento original para continuarem sincronizados. Cada evento é lido de
 * novo no Google: o que vem do navegador é só a escolha.
 */
async function importGoogleEventsImpl(
  selections: unknown,
): Promise<ActionResult<{ imported: number; skipped: number }>> {
  const { workspace, user } =
    await requireWorkspacePermission("AGENDA_CREATE");

  const parsed = importSchema.safeParse(selections);

  if (!parsed.success) {
    throw new ActionError(parsed.error.issues[0]?.message ?? "Seleção inválida.");
  }

  const connection = await getConnection(workspace.id, user.id);
  const linkedEventIds = await getLinkedEventIds(workspace.id, connection.id);
  const calendar = createCalendarApi(connection.refreshTokenEncrypted);

  // Uma escolha por evento.
  const unique = new Map(parsed.data.map((item) => [item.eventId, item.type]));

  let imported = 0;
  let skipped = 0;

  for (const [eventId, type] of unique) {
    let event;

    try {
      event = (await calendar.events.get({ calendarId: connection.calendarId, eventId })).data;
    } catch (error) {
      const status = googleStatus(error);

      // Apagado no Google depois de listado.
      if (status === 404 || status === 410) {
        skipped += 1;
        continue;
      }

      googleFailure(error);
    }

    const dates = getImportDates(event);

    if (
      !event.id ||
      event.status === "cancelled" ||
      (event.eventType && event.eventType !== "default") ||
      getImportBlockReason(event, linkedEventIds) ||
      !dates
    ) {
      skipped += 1;
      continue;
    }

    await prisma.task.create({
      data: {
        workspaceId: workspace.id,
        title: (event.summary?.trim() || "Compromisso do Google Agenda").slice(0, 300),
        description: event.description?.trim() || null,
        location: event.location?.trim() || null,
        type,
        status: TaskStatus.PENDENTE,
        // Gerenciado pelo LexFlow daqui em diante, como os criados nele.
        source: TaskSource.LEXFLOW,
        startsAt: dates.startsAt,
        endsAt: dates.endsAt,
        dueDate: dates.dueDate,
        googleConnectionId: connection.id,
        googleCalendarId: connection.calendarId,
        googleEventId: event.id,
      },
    });

    linkedEventIds.add(event.id);
    imported += 1;
  }

  if (imported > 0) {
    revalidatePath("/agenda");
    revalidatePath("/dashboard");
  }

  return {
    success: true,
    data: { imported, skipped },
    message:
      imported === 0
        ? "Nenhum evento foi importado: eles já estavam no LexFlow ou mudaram no Google."
        : `${imported} ${imported === 1 ? "compromisso importado" : "compromissos importados"}${skipped ? `; ${skipped} ignorado(s) porque já estavam no LexFlow ou mudaram no Google` : ""}.`,
  };
}

export async function listGoogleEventsForImport(): Promise<ActionResult<GoogleImportList>> {
  return runActionResult(() => listGoogleEventsForImportImpl());
}

export async function importGoogleEvents(
  selections: { eventId: string; type: TaskType }[],
): Promise<ActionResult<{ imported: number; skipped: number }>> {
  return runActionResult(() => importGoogleEventsImpl(selections));
}
