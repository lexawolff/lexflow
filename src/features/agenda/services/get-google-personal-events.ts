import "server-only";

import {
  createCalendarApi,
} from "@/lib/google-calendar";

import {
  isGoogleReauthRequired,
} from "@/lib/google-oauth-error";

import {
  officeDateTimeToUtc,
} from "@/lib/format/date";

import {
  prisma,
} from "@/lib/prisma";

import {
  safeErrorSummary,
} from "@/lib/security/safe-error";

import {
  type GoogleAgendaEvent,
  toGoogleAgendaEvent,
} from "../lib/google-events";

export type GooglePersonalEvents = {
  status: "ok" | "not-connected" | "reauth" | "error";
  events: GoogleAgendaEvent[];
};

// A agenda abre sem os eventos do Google se ele demorar.
const GOOGLE_TIMEOUT_MS = 4000;
const MAX_EVENTS = 500;

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error("Google Agenda demorou para responder.")), ms);

    promise.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (error) => {
        clearTimeout(timer);
        reject(error);
      },
    );
  });
}

/*
 * Eventos que a pessoa criou direto no Google, para mostrar só a ela na
 * agenda do LexFlow. São lidos na hora e nunca gravados.
 */
export async function getGooglePersonalEvents({
  workspaceId,
  userId,
  fromKey,
  toKeyExclusive,
}: {
  workspaceId: string;
  userId: string;
  fromKey: string;
  toKeyExclusive: string;
}): Promise<GooglePersonalEvents> {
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
      },
    });

  if (
    !connection ||
    !connection.refreshTokenEncrypted ||
    !connection.syncFromGoogle
  ) {
    return { status: "not-connected", events: [] };
  }

  try {
    const linked =
      await prisma.task.findMany({
        where: {
          workspaceId,
          googleConnectionId: connection.id,
          googleEventId: { not: null },
        },
        select: { googleEventId: true },
      });

    const linkedEventIds = new Set(
      linked.map((task) => task.googleEventId!),
    );

    const calendar = createCalendarApi(connection.refreshTokenEncrypted);

    // A cor da agenda é opcional: sem ela, usa a cor padrão do Google.
    const calendarColor = withTimeout(
      calendar.calendarList.get({
        calendarId: connection.calendarId,
        fields: "backgroundColor",
      }),
      GOOGLE_TIMEOUT_MS,
    )
      .then((entry) => entry.data.backgroundColor ?? null)
      .catch(() => null);

    const response = await withTimeout(
      calendar.events.list({
        calendarId: connection.calendarId,
        timeMin: officeDateTimeToUtc(fromKey, "00:00").toISOString(),
        timeMax: officeDateTimeToUtc(toKeyExclusive, "00:00").toISOString(),
        // Repetições viram ocorrências, cada uma no seu dia.
        singleEvents: true,
        orderBy: "startTime",
        showDeleted: false,
        maxResults: MAX_EVENTS,
        fields: "items(id,status,summary,start,end,htmlLink,eventType,colorId,extendedProperties)",
      }),
      GOOGLE_TIMEOUT_MS,
    );

    const color = await calendarColor;

    const events = (response.data.items ?? [])
      .map((event) => toGoogleAgendaEvent(event, linkedEventIds, color))
      .filter((event): event is GoogleAgendaEvent => event !== null);

    return { status: "ok", events };
  } catch (error) {
    if (isGoogleReauthRequired(error)) {
      return { status: "reauth", events: [] };
    }

    console.error(
      "Não foi possível ler os eventos do Google Agenda:",
      safeErrorSummary(error),
    );

    return { status: "error", events: [] };
  }
}
