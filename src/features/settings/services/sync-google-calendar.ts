import "server-only";

import {
  TaskSource,
  TaskStatus,
} from "@prisma/client";

import {
  google,
  type calendar_v3,
} from "googleapis";

import {
  decryptSecret,
} from "@/lib/crypto";

import {
  createGoogleOAuthClient,
} from "@/lib/google-calendar";

import {
  prisma,
} from "@/lib/prisma";

const TIME_ZONE =
  "America/Sao_Paulo";

const IMPORT_PAST_DAYS =
  30;

const IMPORT_FUTURE_YEARS =
  2;

type GoogleConnection = {
  id: string;
  workspaceId: string;
  userId: string;

  calendarId: string;

  refreshTokenEncrypted:
    string;

  syncToken:
    string | null;

  syncFromGoogle:
    boolean;

  syncToGoogle:
    boolean;
};

export type GoogleCalendarSyncResult = {
  // Alterações feitas no Google aplicadas no LexFlow.
  updated:
    number;

  exported:
    number;

  skippedRecurring:
    number;
};

/* =========================================
   DATAS
========================================= */

function getDateKeyInSaoPaulo(
  value: Date,
): string {
  const parts =
    new Intl.DateTimeFormat(
      "en-US",
      {
        timeZone:
          TIME_ZONE,

        year:
          "numeric",

        month:
          "2-digit",

        day:
          "2-digit",
      },
    ).formatToParts(
      value,
    );

  const year =
    parts.find(
      (part) =>
        part.type ===
        "year",
    )?.value;

  const month =
    parts.find(
      (part) =>
        part.type ===
        "month",
    )?.value;

  const day =
    parts.find(
      (part) =>
        part.type ===
        "day",
    )?.value;

  if (
    !year ||
    !month ||
    !day
  ) {
    throw new Error(
      "Não foi possível determinar a data.",
    );
  }

  return `${year}-${month}-${day}`;
}

function dateFromKey(
  value: string,
): Date {
  return new Date(
    `${value}T12:00:00.000Z`,
  );
}

function shiftDateKey(
  value: string,
  days: number,
): string {
  const date =
    new Date(
      `${value}T00:00:00.000Z`,
    );

  date.setUTCDate(
    date.getUTCDate() +
      days,
  );

  return date
    .toISOString()
    .slice(
      0,
      10,
    );
}

function getImportWindow() {
  const todayKey =
    getDateKeyInSaoPaulo(
      new Date(),
    );

  const today =
    dateFromKey(
      todayKey,
    );

  const from =
    new Date(
      today,
    );

  from.setUTCDate(
    from.getUTCDate() -
      IMPORT_PAST_DAYS,
  );

  const until =
    new Date(
      today,
    );

  until.setUTCFullYear(
    until.getUTCFullYear() +
      IMPORT_FUTURE_YEARS,
  );

  return {
    from,
    until,
  };
}

/* =========================================
   GOOGLE CLIENT
========================================= */

function getCalendarClient(
  connection:
    GoogleConnection,
) {
  const oauthClient =
    createGoogleOAuthClient();

  const refreshToken =
    decryptSecret(
      connection
        .refreshTokenEncrypted,
    );

  oauthClient.setCredentials({
    refresh_token:
      refreshToken,
  });

  return google.calendar({
    version:
      "v3",

    auth:
      oauthClient,
  });
}

/* =========================================
   GOOGLE EVENT -> DATAS DA TASK
========================================= */

function getTaskDatesFromGoogleEvent(
  event:
    calendar_v3.Schema$Event,
) {
  const googleStart =
    event.start;

  if (
    googleStart
      ?.dateTime
  ) {
    const startsAt =
      new Date(
        googleStart.dateTime,
      );

    if (
      Number.isNaN(
        startsAt.getTime(),
      )
    ) {
      return null;
    }

    const endsAt =
      event.end
        ?.dateTime
        ? new Date(
            event.end
              .dateTime,
          )
        : null;

    const dateKey =
      getDateKeyInSaoPaulo(
        startsAt,
      );

    return {
      startsAt,

      endsAt:
        endsAt &&
        !Number.isNaN(
          endsAt.getTime(),
        )
          ? endsAt
          : null,

      dueDate:
        dateFromKey(
          dateKey,
        ),
    };
  }

  if (
    googleStart
      ?.date
  ) {
    return {
      startsAt:
        null,

      endsAt:
        null,

      dueDate:
        dateFromKey(
          googleStart.date,
        ),
    };
  }

  return null;
}

/* =========================================
   IDENTIFICAR EVENTO DO LEXFLOW
========================================= */

function getLexFlowEventTag(
  event:
    calendar_v3.Schema$Event,
) {
  const privateProperties =
    event
      .extendedProperties
      ?.private;

  const taskId =
    privateProperties
      ?.lexflowTaskId ??
    null;

  const workspaceId =
    privateProperties
      ?.lexflowWorkspaceId ??
    null;

  return {
    taskId,
    workspaceId,

    isTagged:
      Boolean(
        taskId ||
          workspaceId,
      ),
  };
}

/* =========================================
   LOCALIZAR TASK DO EVENTO GOOGLE
========================================= */

async function findTaskForGoogleEvent(
  connection:
    GoogleConnection,

  event:
    calendar_v3.Schema$Event,
) {
  if (!event.id) {
    return null;
  }

  const tag =
    getLexFlowEventTag(
      event,
    );

  /*
   * Se o evento tiver sido criado
   * pelo LexFlow, conseguimos
   * localizar diretamente a Task.
   */
  if (
    tag.taskId &&
    tag.workspaceId ===
      connection.workspaceId
  ) {
    const taggedTask =
      await prisma.task.findFirst({
        where: {
          id:
            tag.taskId,

          workspaceId:
            connection.workspaceId,
        },
      });

    if (taggedTask) {
      return taggedTask;
    }
  }

  /*
   * Também tentamos localizar
   * pela conexão + eventId.
   */
  return prisma.task.findFirst({
    where: {
      workspaceId:
        connection.workspaceId,

      googleConnectionId:
        connection.id,

      googleEventId:
        event.id,
    },
  });
}

/* =========================================
   GOOGLE -> LEXFLOW
========================================= */

type PullCounts = {
  updated: number;
  skippedRecurring: number;
};

const NOTHING: PullCounts = {
  updated: 0,
  skippedRecurring: 0,
};

/*
 * Aplica no LexFlow uma alteração feita no Google. Só vale para
 * compromissos do LexFlow: eventos pessoais do Google nunca viram tarefas.
 *
 * - Vence a versão mais recente: se a tarefa foi alterada no LexFlow
 *   depois do evento, quem é atualizado é o Google (no envio).
 * - Apagar o evento no Google não cancela a tarefa: enquanto ela estiver
 *   ativa no LexFlow, o evento volta no próximo envio. Um prazo do
 *   escritório não some por uma limpeza na agenda pessoal.
 */
async function applyGoogleEvent(
  connection:
    GoogleConnection,

  event:
    calendar_v3.Schema$Event,
): Promise<PullCounts> {
  if (!event.id) {
    return NOTHING;
  }

  const tag =
    getLexFlowEventTag(
      event,
    );

  // Evento de outro escritório do LexFlow.
  if (
    tag.isTagged &&
    tag.workspaceId &&
    tag.workspaceId !==
      connection.workspaceId
  ) {
    return NOTHING;
  }

  // Apagado no Google: a tarefa continua; o envio recria o evento.
  if (
    event.status ===
    "cancelled"
  ) {
    return NOTHING;
  }

  // Aniversário, local de trabalho, tempo de foco etc.
  if (
    event.eventType &&
    event.eventType !==
      "default"
  ) {
    return NOTHING;
  }

  const existingTask =
    await findTaskForGoogleEvent(
      connection,
      event,
    );

  /*
   * Só compromissos do LexFlow: com a marca do LexFlow ou, em versões
   * antigas que publicavam sem a marca, ligados a uma tarefa do LexFlow.
   */
  if (
    !existingTask ||
    existingTask.source !==
      TaskSource.LEXFLOW
  ) {
    return NOTHING;
  }

  // Tarefa ligada a outra conta Google do escritório.
  if (
    existingTask.googleConnectionId &&
    existingTask.googleConnectionId !==
      connection.id
  ) {
    return NOTHING;
  }

  // A tarefa não tem recorrência: uma série do Google não vira uma só.
  if (
    event.recurringEventId ||
    (
      event.recurrence &&
      event.recurrence.length >
        0
    )
  ) {
    return {
      updated: 0,
      skippedRecurring: 1,
    };
  }

  // Vence a versão mais recente.
  const googleUpdatedAt =
    event.updated
      ? new Date(
          event.updated,
        )
      : null;

  if (
    googleUpdatedAt &&
    !Number.isNaN(
      googleUpdatedAt.getTime(),
    ) &&
    googleUpdatedAt.getTime() <=
      existingTask.updatedAt.getTime()
  ) {
    return NOTHING;
  }

  const dates =
    getTaskDatesFromGoogleEvent(
      event,
    );

  if (!dates) {
    return NOTHING;
  }

  await prisma.task.update({
    where: {
      id:
        existingTask.id,
    },

    data: {
      title:
        event.summary?.trim() ||
        existingTask.title,

      description:
        event.description?.trim() ||
        null,

      location:
        event.location?.trim() ||
        null,

      startsAt:
        dates.startsAt,

      endsAt:
        dates.endsAt,

      dueDate:
        dates.dueDate,

      googleConnectionId:
        connection.id,

      googleCalendarId:
        connection.calendarId,

      googleEventId:
        event.id,
    },
  });

  return {
    updated: 1,
    skippedRecurring: 0,
  };
}

/* =========================================
   BUSCAR ALTERAÇÕES DO GOOGLE
========================================= */

function getGoogleStatus(
  error: unknown,
): number | null {
  if (
    typeof error !==
      "object" ||
    error === null
  ) {
    return null;
  }

  const candidate =
    error as {
      code?: number;

      response?: {
        status?:
          number;
      };
    };

  return (
    candidate.code ??
    candidate.response
      ?.status ??
    null
  );
}

function isMissingGoogleEvent(
  error: unknown,
): boolean {
  const status =
    getGoogleStatus(
      error,
    );

  return (
    status === 404 ||
    status === 410
  );
}

/*
 * Recusa do Google para um evento específico (por exemplo, convite em que
 * a pessoa não é a organizadora). Limite de uso e falta de permissão na
 * conta não entram aqui: esses interrompem a sincronização.
 */
function isForbiddenForThisEvent(
  error: unknown,
): boolean {
  const candidate =
    error as {
      response?: {
        data?: {
          error?: {
            errors?: { reason?: string }[];
          };
        };
      };
    } | null;

  const reasons =
    candidate?.response?.data?.error?.errors?.map(
      (item) =>
        item.reason,
    ) ?? [];

  return (
    getGoogleStatus(
      error,
    ) === 403 &&
    reasons.some(
      (reason) =>
        reason === "forbiddenForNonOrganizer" ||
        reason === "forbidden",
    )
  );
}

function isSyncTokenExpired(
  error: unknown,
): boolean {
  return (
    getGoogleStatus(
      error,
    ) === 410
  );
}

async function pullGoogleChanges(
  connection:
    GoogleConnection,

  calendar:
    calendar_v3.Calendar,

  syncToken:
    string | null,
) {
  /*
   * Eventos ligados a tarefas desta conexão. Versões antigas publicavam
   * sem a marca do LexFlow; os demais eventos sem marca são pessoais e
   * são pulados sem consultar o banco (a primeira leitura percorre a
   * agenda inteira da pessoa).
   */
  const linkedTasks =
    await prisma.task.findMany({
      where: {
        workspaceId:
          connection.workspaceId,

        googleConnectionId:
          connection.id,

        googleEventId: {
          not:
            null,
        },
      },

      select: {
        googleEventId:
          true,
      },
    });

  const linkedEventIds =
    new Set(
      linkedTasks.map(
        (task) =>
          task.googleEventId,
      ),
    );

  let pageToken:
    string | undefined;

  let nextSyncToken:
    string | null =
      null;

  let updated =
    0;

  let skippedRecurring =
    0;

  do {
    const response =
      await calendar.events.list({
        calendarId:
          connection.calendarId,

        // Recorrências não são expandidas.
        singleEvents:
          false,

        showDeleted:
          true,

        maxResults:
          2500,

        pageToken,

        syncToken:
          syncToken ??
          undefined,
      });

    for (
      const event
      of response.data.items ??
        []
    ) {
      if (
        !event.id ||
        (
          !getLexFlowEventTag(
            event,
          ).isTagged &&
          !linkedEventIds.has(
            event.id,
          )
        )
      ) {
        continue;
      }

      const result =
        await applyGoogleEvent(
          connection,
          event,
        );

      updated +=
        result.updated;

      skippedRecurring +=
        result.skippedRecurring;
    }

    pageToken =
      response.data
        .nextPageToken ??
      undefined;

    if (
      response.data
        .nextSyncToken
    ) {
      nextSyncToken =
        response.data
          .nextSyncToken;
    }
  } while (
    pageToken
  );

  return {
    updated,
    skippedRecurring,
    nextSyncToken,
  };
}

/* =========================================
   TASK -> GOOGLE EVENT
========================================= */

type LexFlowTaskForGoogle =
  Awaited<
    ReturnType<
      typeof getLexFlowTasksForGoogle
    >
  >[number];

function buildGoogleEvent(
  task:
    LexFlowTaskForGoogle,
): calendar_v3.Schema$Event {
  const base:
    calendar_v3.Schema$Event =
    {
      summary:
        task.title,

      description:
        task.description ??
        undefined,

      location:
        task.location ??
        undefined,

      // Um evento apagado no Google volta enquanto a tarefa estiver ativa.
      status:
        "confirmed",

      extendedProperties: {
        private: {
          lexflowTaskId:
            task.id,

          lexflowWorkspaceId:
            task.workspaceId,
        },
      },
    };

  /*
   * Compromisso com horário.
   */
  if (
    task.startsAt
  ) {
    const start =
      task.startsAt;

    let end =
      task.endsAt;

    if (
      !end ||
      end <= start
    ) {
      end =
        new Date(
          start.getTime() +
            60 *
              60 *
              1000,
        );
    }

    return {
      ...base,

      start: {
        dateTime:
          start.toISOString(),

        timeZone:
          TIME_ZONE,
      },

      end: {
        dateTime:
          end.toISOString(),

        timeZone:
          TIME_ZONE,
      },
    };
  }

  /*
   * Prazo/tarefa sem horário:
   * evento de dia inteiro.
   */
  const dateKey =
    getDateKeyInSaoPaulo(
      task.dueDate,
    );

  return {
    ...base,

    start: {
      date:
        dateKey,
    },

    /*
     * No Google o final de
     * evento de dia inteiro
     * é exclusivo.
     */
    end: {
      date:
        shiftDateKey(
          dateKey,
          1,
        ),
    },
  };
}

async function getLexFlowTasksForGoogle(
  connection:
    GoogleConnection,
) {
  const {
    from,
    until,
  } =
    getImportWindow();

   /*
   * Enquanto Task não possui um campo
   * explícito de proprietário/usuário,
   * uma Task sem googleConnectionId é
   * ambígua em workspaces com mais de
   * um membro.
   *
   * Só podemos assumir uma Task sem
   * vínculo quando existe exatamente
   * um membro no workspace.
   *
   * Em workspaces com equipe, cada
   * sincronização só pode manipular
   * Tasks já vinculadas à própria
   * conexão Google.
   */
  const memberCount =
    await prisma.membership.count({
      where: {
        workspaceId:
          connection.workspaceId,
      },
    });

  const canClaimUnlinkedTasks =
    memberCount === 1;

  return prisma.task.findMany({
    where: {
      workspaceId:
        connection.workspaceId,

      source:
        TaskSource.LEXFLOW,

      OR: [
        /*
         * Tasks ativas dentro da janela
         * normal de sincronização.
         */
        {
          status: {
            not:
              TaskStatus.CANCELADA,
          },

          dueDate: {
            gte:
              from,

            lte:
              until,
          },

          OR: [
            {
              googleConnectionId:
                connection.id,
            },

            ...(
              canClaimUnlinkedTasks
                ? [
                    {
                      googleConnectionId:
                        null,
                    },
                  ]
                : []
            ),
          ],
        },

        /*
         * Cancelamentos pendentes de
         * limpeza precisam ser tentados
         * novamente mesmo que estejam
         * fora da janela de datas.
         */
        {
          status:
            TaskStatus.CANCELADA,

          googleConnectionId:
            connection.id,

          googleEventId: {
            not:
              null,
          },
        },
      ],
    },

    orderBy: [
      {
        dueDate:
          "asc",
      },

      {
        startsAt:
          "asc",
      },
    ],
  });
}

/* =========================================
   PUBLICAR UMA TASK
========================================= */

async function removeCancelledTaskFromGoogle(
  connection:
    GoogleConnection,

  calendar:
    calendar_v3.Calendar,

  task:
    LexFlowTaskForGoogle,
) {
  /*
   * Esta função é chamada apenas para
   * Tasks CANCELADAS que ainda mantêm
   * vínculo externo.
   */
  if (
    !task.googleEventId ||
    task.googleConnectionId !==
      connection.id
  ) {
    return;
  }

  try {
    await calendar.events.delete({
      calendarId:
        task.googleCalendarId ??
        connection.calendarId,

      eventId:
        task.googleEventId,
    });
  } catch (error) {
    /*
     * 404/410 significa que o evento
     * já não existe no Google.
     */
    if (
      !isMissingGoogleEvent(
        error,
      )
    ) {
      throw error;
    }
  }

  /*
   * Só limpamos o vínculo depois de
   * confirmar a remoção externa ou
   * saber que o evento já não existe.
   */
  await prisma.task.update({
    where: {
      id:
        task.id,
    },

    data: {
      googleConnectionId:
        null,

      googleCalendarId:
        null,

      googleEventId:
        null,
    },
  });
}

async function publishTaskToGoogle(
  connection:
    GoogleConnection,

  calendar:
    calendar_v3.Calendar,

  task:
    LexFlowTaskForGoogle,
) {
  /*
   * Proteção adicional. A consulta
   * anterior já impede isso, mas não
   * permitimos que uma conexão sobrescreva
   * vínculo pertencente a outra.
   */
  if (
    task.googleConnectionId &&
    task.googleConnectionId !==
      connection.id
  ) {
    return;
  }

  const requestBody =
    buildGoogleEvent(
      task,
    );

  let googleEventId =
    task.googleEventId;

  let googleCalendarId =
    task.googleCalendarId ??
    connection.calendarId;

  if (
    googleEventId &&
    task.googleConnectionId ===
      connection.id
  ) {
    try {
      const response =
        await calendar.events.patch({
          calendarId:
            googleCalendarId,

          eventId:
            googleEventId,

          requestBody,
        });

      googleEventId =
        response.data.id ??
        googleEventId;
    } catch (error) {
      if (
        !isMissingGoogleEvent(
          error,
        )
      ) {
        throw error;
      }

      /*
       * Caso o evento tenha sido
       * removido no Google, recriamos
       * no calendário atualmente
       * configurado na conexão.
       */
      const response =
        await calendar.events.insert({
          calendarId:
            connection.calendarId,

          requestBody,
        });

      googleEventId =
        response.data.id ??
        null;

      googleCalendarId =
        connection.calendarId;
    }
  } else {
    const response =
      await calendar.events.insert({
        calendarId:
          connection.calendarId,

        requestBody,
      });

    googleEventId =
      response.data.id ??
      null;

    googleCalendarId =
      connection.calendarId;
  }

  if (!googleEventId) {
    throw new Error(
      `O Google não retornou o ID do evento da tarefa "${task.title}".`,
    );
  }

  await prisma.task.update({
    where: {
      id:
        task.id,
    },

    data: {
      googleConnectionId:
        connection.id,

      googleCalendarId,

      googleEventId,
    },
  });
}

/* =========================================
   LEXFLOW -> GOOGLE
========================================= */

async function pushLexFlowTasks(
  connection:
    GoogleConnection,

  calendar:
    calendar_v3.Calendar,
) {
  const tasks =
    await getLexFlowTasksForGoogle(
      connection,
    );

  let exported =
    0;

  for (
    const task
    of tasks
  ) {
    if (
      task.status ===
      TaskStatus.CANCELADA
    ) {
      await removeCancelledTaskFromGoogle(
        connection,
        calendar,
        task,
      );

      continue;
    }

    try {
      await publishTaskToGoogle(
        connection,
        calendar,
        task,
      );
    } catch (error) {
      /*
       * Evento importado em que a pessoa é só convidada: o Google não
       * deixa alterar. Os demais compromissos seguem sincronizando.
       */
      if (!isForbiddenForThisEvent(error)) {
        throw error;
      }

      console.warn(
        "Evento do Google não pode ser alterado por esta conta; compromisso mantido só no LexFlow.",
      );

      continue;
    }

    exported += 1;
  }

  return exported;
}

/* =========================================
   SINCRONIZAÇÃO COMPLETA
========================================= */

export async function syncGoogleCalendar(
  connection:
    GoogleConnection,
): Promise<GoogleCalendarSyncResult> {
  const calendar =
    getCalendarClient(
      connection,
    );

  let updated =
    0;

  let skippedRecurring =
    0;

  let nextSyncToken =
    connection.syncToken;

  /* ==========================
     GOOGLE -> LEXFLOW
  ========================== */

  if (
    connection.syncFromGoogle
  ) {
    let result;

    try {
      result =
        await pullGoogleChanges(
          connection,
          calendar,
          connection.syncToken,
        );
    } catch (error) {
      /*
       * O Google exige nova leitura completa quando o syncToken vence.
       */
      if (
        !connection.syncToken ||
        !isSyncTokenExpired(
          error,
        )
      ) {
        throw error;
      }

      result =
        await pullGoogleChanges(
          connection,
          calendar,
          null,
        );
    }

    updated =
      result.updated;

    skippedRecurring =
      result.skippedRecurring;

    nextSyncToken =
      result.nextSyncToken;
  }

  /* ==========================
     LEXFLOW -> GOOGLE
  ========================== */

  let exported =
    0;

  if (
    connection.syncToGoogle
  ) {
    exported =
      await pushLexFlowTasks(
        connection,
        calendar,
      );
  }

  await prisma.googleCalendarConnection.update({
    where: {
      id:
        connection.id,
    },

    data: {
      syncToken:
        nextSyncToken,

      lastSyncedAt:
        new Date(),
    },
  });

  return {
    updated,
    exported,
    skippedRecurring,
  };
}
