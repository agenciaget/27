"use client";

import { useEffect } from "react";
import { markSeen } from "@/features/planning/actions";

/**
 * Registra o último dia de uso (para a "retomada sem culpa").
 * Atualiza só uma vez por dia e depois que a tela já mostrou o banner de retomada.
 */
export function SeenTracker({ lastSeen, today }: { lastSeen: string | null; today: string }) {
  useEffect(() => {
    if (lastSeen === today) return;
    const t = setTimeout(() => {
      markSeen().catch(() => undefined);
    }, 4000);
    return () => clearTimeout(t);
  }, [lastSeen, today]);
  return null;
}
