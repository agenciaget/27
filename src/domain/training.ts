/**
 * Treino (PARTE 15.3): sessão retomável; série só conta quando confirmada;
 * timer baseado em horário de término (sobrevive a fechar o app); RIR/RPE opcionais.
 */

/** Segundos restantes do descanso a partir do horário de término salvo. */
export function restRemaining(restEndsAt: string | Date | null | undefined, now: Date = new Date()): number {
  if (!restEndsAt) return 0;
  const end = restEndsAt instanceof Date ? restEndsAt : new Date(restEndsAt);
  return Math.max(0, Math.ceil((end.getTime() - now.getTime()) / 1000));
}

export function restEndsAtFrom(seconds: number, now: Date = new Date()): string {
  return new Date(now.getTime() + Math.max(0, seconds) * 1000).toISOString();
}

/** Ajusta (+/-) um descanso em andamento, nunca para antes de agora. */
export function adjustRest(restEndsAt: string, deltaSec: number, now: Date = new Date()): string {
  const base = Math.max(new Date(restEndsAt).getTime(), now.getTime());
  return new Date(Math.max(now.getTime(), base + deltaSec * 1000)).toISOString();
}

export function formatClock(totalSec: number): string {
  const s = Math.max(0, Math.round(totalSec));
  const m = Math.floor(s / 60);
  return `${m}:${String(s % 60).padStart(2, "0")}`;
}

export interface SetRow {
  exercise_id: string;
  exercise_position: number;
  set_number: number;
  reps: number | null;
  load_kg: number | null;
  status: "planned" | "done" | "skipped";
  completed_at?: string | null;
}

/** Volume (carga × reps) apenas das séries concluídas. Volume ≠ qualidade do treino. */
export function volumeKg(sets: Pick<SetRow, "reps" | "load_kg" | "status">[]): number {
  return Math.round(
    sets
      .filter((s) => s.status === "done")
      .reduce((acc, s) => acc + Number(s.load_kg ?? 0) * Number(s.reps ?? 0), 0),
  );
}

/** 1RM estimado (Epley). Útil apenas para comparar progressão do próprio usuário. */
export function estimated1RM(loadKg: number, reps: number): number | null {
  if (!loadKg || !reps || reps <= 0) return null;
  if (reps === 1) return loadKg;
  if (reps > 15) return null; // fórmula pouco confiável para muitas repetições
  return Math.round(loadKg * (1 + reps / 30) * 10) / 10;
}

export function bestSet(sets: SetRow[]): SetRow | null {
  let best: SetRow | null = null;
  let bestScore = -1;
  for (const s of sets) {
    if (s.status !== "done" || !s.load_kg || !s.reps) continue;
    const score = estimated1RM(Number(s.load_kg), s.reps) ?? Number(s.load_kg);
    if (score > bestScore) {
      best = s;
      bestScore = score;
    }
  }
  return best;
}

/** Próxima série pendente (ordem do treino), ou null se acabou. */
export function nextPendingSet<T extends SetRow>(sets: T[]): T | null {
  return (
    [...sets]
      .sort((a, b) => a.exercise_position - b.exercise_position || a.set_number - b.set_number)
      .find((s) => s.status === "planned") ?? null
  );
}

export function sessionProgress(sets: SetRow[]): { done: number; skipped: number; total: number } {
  return {
    done: sets.filter((s) => s.status === "done").length,
    skipped: sets.filter((s) => s.status === "skipped").length,
    total: sets.length,
  };
}

/** Faixa de repetições "8-12" → {min:8,max:12}; "10" → {min:10,max:10}. */
export function parseRepsTarget(target: string | null | undefined): { min: number; max: number } | null {
  if (!target) return null;
  const m = target.trim().match(/^(\d+)\s*(?:[-–a]\s*(\d+))?$/);
  if (!m) return null;
  const min = Number(m[1]);
  const max = m[2] ? Number(m[2]) : min;
  return min <= max ? { min, max } : null;
}

export function durationMin(startedAt: string, finishedAt: string | null, now: Date = new Date()): number {
  const end = finishedAt ? new Date(finishedAt) : now;
  return Math.max(0, Math.round((end.getTime() - new Date(startedAt).getTime()) / 60000));
}
