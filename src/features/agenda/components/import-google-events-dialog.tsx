"use client";

import {
  useMemo,
  useState,
  useTransition,
} from "react";

import {
  useRouter,
} from "next/navigation";

import {
  toast,
} from "sonner";

import {
  TaskType,
} from "@prisma/client";

import {
  CalendarSync,
  Loader2,
} from "lucide-react";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

import {
  type GoogleImportList,
  importGoogleEvents,
  listGoogleEventsForImport,
} from "../actions/import-google-events";

const TYPE_OPTIONS: { value: TaskType; label: string }[] = [
  { value: TaskType.PRAZO_PROCESSUAL, label: "Prazo processual" },
  { value: TaskType.AUDIENCIA, label: "Audiência" },
  { value: TaskType.PERICIA, label: "Perícia" },
  { value: TaskType.ATENDIMENTO, label: "Atendimento" },
  { value: TaskType.PRORROGACAO_BENEFICIO, label: "Prorrogação de benefício" },
  { value: TaskType.DOCUMENTO_PENDENTE, label: "Documento pendente" },
  { value: TaskType.CONTATO_CLIENTE, label: "Contato com cliente" },
  { value: TaskType.RPV, label: "RPV / Precatório" },
  { value: TaskType.OUTRO, label: "Outro" },
];

// Sugere o tipo pelo título; a pessoa pode trocar antes de importar.
function guessType(title: string): TaskType {
  const text = title.toLocaleLowerCase("pt-BR");

  if (text.includes("audiência") || text.includes("audiencia")) return TaskType.AUDIENCIA;
  if (text.includes("perícia") || text.includes("pericia")) return TaskType.PERICIA;
  if (text.includes("prazo")) return TaskType.PRAZO_PROCESSUAL;
  if (text.includes("atendimento")) return TaskType.ATENDIMENTO;
  if (text.includes("rpv") || text.includes("precatório") || text.includes("precatorio")) return TaskType.RPV;

  return TaskType.OUTRO;
}

function formatWhen(dateKey: string, time: string | null): string {
  const [year, month, day] = dateKey.split("-");

  return `${day}/${month}/${year} · ${time ?? "dia inteiro"}`;
}

/*
 * Lista os eventos do Google Agenda da pessoa para ela escolher quais
 * viram compromissos do escritório (visíveis à equipe e sincronizados).
 */
export function ImportGoogleEventsDialog() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [list, setList] = useState<GoogleImportList | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [selected, setSelected] = useState<Map<string, TaskType>>(new Map());
  const [loading, startLoading] = useTransition();
  const [importing, startImporting] = useTransition();

  const available = useMemo(
    () => list?.candidates.filter((candidate) => !candidate.blockedReason) ?? [],
    [list],
  );

  function load() {
    setError(null);
    setList(null);
    setSelected(new Map());

    startLoading(async () => {
      const result = await listGoogleEventsForImport();

      if (!result.success) {
        setError(result.message);
        return;
      }

      setList(result.data);
    });
  }

  function handleOpenChange(value: boolean) {
    if (importing) {
      return;
    }

    setOpen(value);

    if (value) {
      load();
    }
  }

  function toggle(id: string, title: string, checked: boolean) {
    setSelected((current) => {
      const next = new Map(current);

      if (checked) {
        next.set(id, current.get(id) ?? guessType(title));
      } else {
        next.delete(id);
      }

      return next;
    });
  }

  function setType(id: string, type: TaskType) {
    setSelected((current) => new Map(current).set(id, type));
  }

  function submit() {
    setError(null);

    startImporting(async () => {
      const result = await importGoogleEvents(
        [...selected].map(([eventId, type]) => ({ eventId, type })),
      );

      if (!result.success) {
        setError(result.message);
        return;
      }

      toast.success(result.message ?? "Eventos importados.");
      setOpen(false);
      router.refresh();
    });
  }

  return (
    <>
      <button
        type="button"
        onClick={() => handleOpenChange(true)}
        className="inline-flex h-10 items-center justify-center gap-2 rounded-lg border bg-background px-4 text-sm font-medium transition hover:bg-muted"
      >
        <CalendarSync className="size-4" aria-hidden="true" />
        Importar do Google
      </button>

      <Dialog open={open} onOpenChange={handleOpenChange}>
        <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>Importar do Google Agenda</DialogTitle>

            <DialogDescription>
              Marque os eventos de trabalho que devem virar compromissos do
              escritório. Eles passam a aparecer para a equipe e continuam
              sincronizados com o seu Google. Os que você não marcar continuam
              visíveis só para você.
            </DialogDescription>
          </DialogHeader>

          {loading ? (
            <p className="flex items-center gap-2 py-6 text-sm text-muted-foreground">
              <Loader2 className="size-4 animate-spin" aria-hidden="true" />
              Lendo o seu Google Agenda...
            </p>
          ) : null}

          {error ? (
            <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700 dark:bg-red-950/20 dark:text-red-300">
              {error}
            </p>
          ) : null}

          {list ? (
            list.candidates.length === 0 ? (
              <p className="py-6 text-sm text-muted-foreground">
                Nenhum evento encontrado de 30 dias atrás até um ano à frente.
              </p>
            ) : (
              <ul className="divide-y rounded-xl border">
                {list.candidates.map((candidate) => {
                  const checked = selected.has(candidate.id);
                  const blocked = Boolean(candidate.blockedReason);

                  return (
                    <li
                      key={candidate.id}
                      className={`flex flex-col gap-2 p-3 sm:flex-row sm:items-center ${blocked ? "opacity-60" : ""}`}
                    >
                      <label className="flex min-w-0 flex-1 cursor-pointer items-start gap-3">
                        <input
                          type="checkbox"
                          checked={checked}
                          disabled={blocked || importing}
                          onChange={(event) => toggle(candidate.id, candidate.title, event.target.checked)}
                          className="mt-1 size-4 accent-primary"
                        />

                        <span className="min-w-0">
                          <span className="block text-xs text-muted-foreground">
                            {formatWhen(candidate.dateKey, candidate.time)}
                          </span>

                          <span className="block truncate text-sm font-medium">
                            {candidate.title}
                          </span>

                          {candidate.location ? (
                            <span className="block truncate text-xs text-muted-foreground">
                              {candidate.location}
                            </span>
                          ) : null}
                        </span>
                      </label>

                      {blocked ? (
                        <span className="shrink-0 rounded-full bg-muted px-2.5 py-1 text-xs text-muted-foreground">
                          {candidate.blockedReason}
                        </span>
                      ) : checked ? (
                        <select
                          aria-label={`Tipo de ${candidate.title}`}
                          value={selected.get(candidate.id)}
                          disabled={importing}
                          onChange={(event) => setType(candidate.id, event.target.value as TaskType)}
                          className="h-9 shrink-0 rounded-lg border bg-background px-2 text-sm"
                        >
                          {TYPE_OPTIONS.map((option) => (
                            <option key={option.value} value={option.value}>
                              {option.label}
                            </option>
                          ))}
                        </select>
                      ) : null}
                    </li>
                  );
                })}
              </ul>
            )
          ) : null}

          {list && list.hiddenRecurring > 0 ? (
            <p className="text-xs text-muted-foreground">
              {list.hiddenRecurring} {list.hiddenRecurring === 1 ? "ocorrência de evento que se repete não aparece" : "ocorrências de eventos que se repetem não aparecem"} aqui:
              o LexFlow ainda não tem compromissos recorrentes.
            </p>
          ) : null}

          <DialogFooter className="items-center gap-3 sm:justify-between">
            <span className="text-sm text-muted-foreground">
              {selected.size} de {available.length} {available.length === 1 ? "evento selecionado" : "eventos selecionados"}
            </span>

            <button
              type="button"
              onClick={submit}
              disabled={selected.size === 0 || importing}
              className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-primary px-5 text-sm font-semibold text-primary-foreground transition hover:bg-primary/90 disabled:opacity-60"
            >
              {importing ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : null}
              {importing ? "Importando..." : `Importar ${selected.size || ""}`.trim()}
            </button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
