import {
  AppShell,
} from "@/components/app-shell/app-shell";

import {
  AgendaMonth,
} from "@/features/agenda/components/agenda-month";

import {
  getAgendaData,
  getAgendaGrid,
} from "@/features/agenda/services/get-agenda-data";

import {
  getGooglePersonalEvents,
} from "@/features/agenda/services/get-google-personal-events";

import {
  canUsePermission,
  requireWorkspacePagePermission,
} from "@/lib/permissions";

import {
  prisma,
} from "@/lib/prisma";

type Props = {
  searchParams: Promise<{
    month?: string;
  }>;
};

export default async function AgendaPage({
  searchParams,
}: Props) {
  const {
    membership,
    workspace,
    user,
  } =
    await requireWorkspacePagePermission(
      "AGENDA_VIEW",
    );

  const canCreateAgenda =
    canUsePermission(
      membership,
      "AGENDA_CREATE",
    );

  const canEditAgenda =
    canUsePermission(
      membership,
      "AGENDA_EDIT",
    );

  const canDeleteAgenda =
    canUsePermission(
      membership,
      "AGENDA_DELETE",
    );

  /*
   * O helper de permissões retorna
   * somente id e role do membership.
   *
   * As preferências pessoais da Agenda
   * são buscadas separadamente.
   */
  const agendaPreferences =
    await prisma.membership.findUniqueOrThrow({
      where: {
        id:
          membership.id,
      },

      select: {
        agendaShowCompleted:
          true,

        agendaDefaultStatus:
          true,

        agendaItemsPerDay:
          true,

        agendaShowAttention:
          true,
      },
    });

  const params =
    await searchParams;

  const grid =
    getAgendaGrid(
      params.month,
    );

  const [
    data,
    google,
  ] =
    await Promise.all([
      getAgendaData(
        params.month,
      ),
      getGooglePersonalEvents({
        workspaceId:
          workspace.id,
        userId:
          user.id,
        fromKey:
          grid.gridStartKey,
        toKeyExclusive:
          grid.gridEndKey,
      }),
    ]);

  return (
    <AppShell>
      <AgendaMonth
        data={
          data
        }
        showCompleted={
          agendaPreferences.agendaShowCompleted
        }
        defaultStatusFilter={
          agendaPreferences.agendaDefaultStatus
        }
        itemsPerDay={
          agendaPreferences.agendaItemsPerDay
        }
        showAttention={
          agendaPreferences.agendaShowAttention
        }
        canCreateAgenda={
          canCreateAgenda
        }
        canEditAgenda={
          canEditAgenda
        }
        canDeleteAgenda={
          canDeleteAgenda
        }
        googleEvents={
          google.events
        }
        googleStatus={
          google.status
        }
        canImportFromGoogle={
          canCreateAgenda &&
          google.status !== "not-connected"
        }
      />
    </AppShell>
  );
}