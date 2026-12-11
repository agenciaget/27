import type { Goal } from "@/lib/types";

export const STATUS_LABEL = { active: "ativo", paused: "pausado", done: "concluído", dropped: "abandonado" } as const;

/** Progresso (0–100) de um objetivo mensurável; null se não houver indicador completo. */
export function goalProgress(g: Pick<Goal, "target_value" | "start_value" | "current_value">): number | null {
  if (g.target_value === null || g.start_value === null || g.current_value === null) return null;
  const span = Number(g.target_value) - Number(g.start_value);
  if (span === 0) return null;
  return Math.max(0, Math.min(100, Math.round(((Number(g.current_value) - Number(g.start_value)) / span) * 100)));
}
