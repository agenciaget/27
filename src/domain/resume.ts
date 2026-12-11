/**
 * Retomada sem culpa (PARTE 11.4): depois de alguns dias fora, mostrar um resumo curto,
 * permitir reagendar/arquivar pendências em lote e sugerir poucas prioridades.
 */
import { diffDays, type YMD } from "./dates";

export const RESUME_AFTER_DAYS = 3;

export function daysAway(lastSeenOn: YMD | null, today: YMD): number {
  if (!lastSeenOn) return 0;
  return Math.max(0, diffDays(lastSeenOn, today));
}

export function shouldOfferResume(lastSeenOn: YMD | null, today: YMD): boolean {
  return daysAway(lastSeenOn, today) >= RESUME_AFTER_DAYS;
}

export interface TaskLike {
  id: string;
  priority: number;
  due_date: YMD | null;
}

/** Sugere no máximo `limit` tarefas para recomeçar: maior prioridade, depois as mais antigas. */
export function suggestRestart<T extends TaskLike>(tasks: T[], limit = 3): T[] {
  return [...tasks]
    .sort((a, b) => a.priority - b.priority || (a.due_date ?? "9999").localeCompare(b.due_date ?? "9999"))
    .slice(0, limit);
}
