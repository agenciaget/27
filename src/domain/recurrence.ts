/**
 * Recorrência de tarefas: ao concluir uma tarefa recorrente, cria-se a próxima ocorrência.
 * Formato simples e legível guardado em jsonb (tasks.recurrence).
 */
import { addDays, addMonths, weekday, type YMD } from "./dates";

export type TaskRecurrence =
  | { type: "daily"; every?: number }
  | { type: "weekly"; days: number[] } // 0 = domingo
  | { type: "monthly"; day?: number }
  | { type: "yearly" };

export function parseRecurrence(raw: unknown): TaskRecurrence | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  switch (r.type) {
    case "daily":
      return { type: "daily", every: Math.max(1, Number(r.every) || 1) };
    case "weekly": {
      const days = Array.isArray(r.days) ? r.days.map(Number).filter((d) => d >= 0 && d <= 6) : [];
      return days.length ? { type: "weekly", days } : null;
    }
    case "monthly":
      return { type: "monthly", day: r.day ? Number(r.day) : undefined };
    case "yearly":
      return { type: "yearly" };
    default:
      return null;
  }
}

/** Próxima data estritamente depois de `from` (normalmente o vencimento atual). */
export function nextOccurrence(rec: TaskRecurrence, from: YMD): YMD {
  switch (rec.type) {
    case "daily":
      return addDays(from, rec.every ?? 1);
    case "weekly": {
      for (let i = 1; i <= 7; i++) {
        const d = addDays(from, i);
        if (rec.days.includes(weekday(d))) return d;
      }
      return addDays(from, 7);
    }
    case "monthly":
      return addMonths(from, 1, rec.day ?? Number(from.slice(8, 10)));
    case "yearly":
      return addMonths(from, 12);
  }
}

export function describeRecurrence(rec: TaskRecurrence | null): string {
  if (!rec) return "";
  const names = ["dom", "seg", "ter", "qua", "qui", "sex", "sáb"];
  switch (rec.type) {
    case "daily":
      return rec.every && rec.every > 1 ? `a cada ${rec.every} dias` : "diária";
    case "weekly":
      return "semanal: " + [...rec.days].sort().map((d) => names[d]).join(", ");
    case "monthly":
      return "mensal";
    case "yearly":
      return "anual";
  }
}
