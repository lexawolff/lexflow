/*
 * Fuso do escritório. Em produção o servidor roda em UTC; sem fixar o
 * fuso, horários renderizados no servidor apareceriam 3 horas adiantados
 * e datas perto da meia-noite cairiam no dia seguinte.
 */
export const OFFICE_TIME_ZONE = "America/Sao_Paulo";

/*
 * Data e hora do relógio do escritório ("2026-11-30" e "14:30") convertidas
 * para o instante real. Segue as regras do fuso, inclusive horário de verão,
 * se ele voltar; um deslocamento fixo de -03:00 deixaria de valer.
 */
export function officeDateTimeToUtc(
  dateKey: string,
  time: string,
): Date {
  const [year, month, day] = dateKey.split("-").map(Number);
  const [hour, minute] = time.split(":").map(Number);
  const wallClock = Date.UTC(year, month - 1, day, hour, minute);

  // Diferença entre o relógio do escritório e o UTC naquele instante.
  const offsetAt = (instant: number) => {
    const parts = new Intl.DateTimeFormat("en-US", {
      timeZone: OFFICE_TIME_ZONE,
      hourCycle: "h23",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
    }).formatToParts(new Date(instant));
    const part = (type: string) =>
      Number(parts.find((item) => item.type === type)?.value);

    return (
      Date.UTC(part("year"), part("month") - 1, part("day"), part("hour"), part("minute")) -
      instant
    );
  };

  // A segunda passada acerta horários perto de uma mudança de fuso.
  const firstGuess = wallClock - offsetAt(wallClock);

  return new Date(wallClock - offsetAt(firstGuess));
}

/*
 * Momentos (criado em, enviado em, histórico): horário de São Paulo.
 */
const ptBR = new Intl.DateTimeFormat("pt-BR", {
  timeZone: OFFICE_TIME_ZONE,
});

const ptBRDateTime = new Intl.DateTimeFormat("pt-BR", {
  dateStyle: "short",
  timeStyle: "short",
  timeZone: OFFICE_TIME_ZONE,
});

/*
 * Datas sem horário (nascimento, DER, distribuição, vencimento) são
 * gravadas como dia do calendário em UTC, à 00:00 ou às 12:00.
 * Formatando em UTC, as duas convenções mostram o dia correto em
 * qualquer servidor.
 */
const ptBRDateOnly = new Intl.DateTimeFormat("pt-BR", {
  timeZone: "UTC",
});

export function formatDate(
  value: Date | string | null | undefined
) {
  if (!value) {
    return "—";
  }

  return ptBR.format(new Date(value));
}

export function formatDateOnly(
  value: Date | string | null | undefined
) {
  if (!value) {
    return "—";
  }

  return ptBRDateOnly.format(new Date(value));
}

export function formatDateTime(
  value: Date | string | null | undefined
) {
  if (!value) {
    return "—";
  }

  return ptBRDateTime.format(new Date(value));
}

export function formatInputDate(
  value: Date | string | null | undefined
) {
  if (!value) {
    return "";
  }

  return new Date(value).toISOString().split("T")[0];
}

export function formatMonthYear(
  value: Date | string | null | undefined
) {
  if (!value) {
    return "—";
  }

  return new Intl.DateTimeFormat("pt-BR", {
    month: "2-digit",
    year: "numeric",
    timeZone: OFFICE_TIME_ZONE,
  }).format(new Date(value));
}

export function isPastDate(
  value: Date | string | null | undefined
) {
  if (!value) {
    return false;
  }

  return new Date(value) < new Date();
}

export function isToday(
  value: Date | string | null | undefined
) {
  if (!value) {
    return false;
  }

  return formatDate(value) === formatDate(new Date());
}
