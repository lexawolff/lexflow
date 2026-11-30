import type {
  TaskStatus,
  TaskType,
} from "@prisma/client";

export type AgendaCaseOption = {
  id: string;
  title: string;
  number: string | null;
};

export type AgendaClientOption = {
  id: string;
  name: string;
  cases: AgendaCaseOption[];
};

export type AgendaTask = {
  id: string;

  clientId: string | null;
  clientName: string | null;

  caseId: string | null;
  caseTitle: string | null;
  caseNumber: string | null;

  title: string;
  description: string | null;

  type: TaskType;
  status: TaskStatus;

  startsAt: string | null;
  dueDate: string;

  completedAt: string | null;

  location: string | null;

  googleEventId: string | null;

  createdAt: string;
  updatedAt: string;
};

export type AgendaData = {
  todayKey: string;

  monthKey: string;

  /*
   * "weeks": a partir da semana atual (hoje na primeira linha), quando
   * nenhum mês foi escolhido; "month": o mês escolhido, completo.
   */
  view: "weeks" | "month";

  // Período da grade: 42 dias a partir da segunda-feira (fim exclusivo).
  gridStartKey: string;
  gridEndKey: string;

  clients: AgendaClientOption[];

  tasks: AgendaTask[];

  overdueTasks: AgendaTask[];

  // Total de atrasadas; a lista traz só as primeiras.
  overdueCount: number;

  // Hoje, independente do mês em exibição.
  todayTasks: AgendaTask[];
};