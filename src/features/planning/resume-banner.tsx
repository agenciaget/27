"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/primitives";
import { handleOverdue } from "./actions";

/** Retomada sem culpa: resumo curto + ações em lote para as pendências. */
export function ResumeBanner({ daysAway, overdue }: { daysAway: number; overdue: number }) {
  const router = useRouter();
  const [hidden, setHidden] = useState(false);
  const [pending, start] = useTransition();
  if (hidden) return null;

  const act = (mode: "today" | "next_week" | "no_date" | "archive") =>
    start(async () => {
      const r = await handleOverdue(mode);
      if (r.ok) toast.success(r.message ?? "Pronto");
      else toast.error(r.error);
      router.refresh();
    });

  return (
    <div className="mb-8 rounded-2xl border border-line bg-surface p-5">
      <p className="font-medium">Que bom te ver de volta.</p>
      <p className="mt-1 text-sm text-muted">
        Foram {daysAway} dias desde o último acesso — tudo bem, o histórico está preservado.
        {overdue
          ? ` Há ${overdue} tarefa(s) com data passada. Decida em um toque o que fazer com elas:`
          : " Escolha até 3 prioridades abaixo para recomeçar com calma."}
      </p>
      {overdue ? (
        <div className="mt-4 flex flex-wrap gap-2">
          <Button size="sm" disabled={pending} onClick={() => act("today")}>
            Trazer para hoje
          </Button>
          <Button size="sm" variant="outline" disabled={pending} onClick={() => act("next_week")}>
            Próxima semana
          </Button>
          <Button size="sm" variant="outline" disabled={pending} onClick={() => act("no_date")}>
            Tirar a data
          </Button>
          <Button size="sm" variant="ghost" disabled={pending} onClick={() => act("archive")}>
            Arquivar todas
          </Button>
        </div>
      ) : null}
      <button type="button" className="mt-3 text-xs text-muted hover:text-fg" onClick={() => setHidden(true)}>
        Dispensar
      </button>
    </div>
  );
}
