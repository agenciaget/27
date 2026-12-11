"use client";

import { Check, Minus, X } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { cn } from "@/components/ui/primitives";
import { sendOrQueue } from "@/lib/offline/queue";
import type { Habit, HabitLog } from "@/lib/types";
import { saveHabitLogOffline } from "./actions";

type Status = HabitLog["status"] | null;

/** Registro de hábito em 1 toque (funciona offline). */
export function HabitCheck({
  habit,
  date,
  status: initial,
  value: initialValue,
  showName = true,
}: {
  habit: Pick<Habit, "id" | "name" | "kind" | "measure" | "target_value" | "unit">;
  date: string;
  status: Status;
  value?: number | null;
  showName?: boolean;
}) {
  const router = useRouter();
  const [status, setStatus] = useState<Status>(initial);
  const [value, setValue] = useState<string>(initialValue != null ? String(initialValue) : "");
  const [, start] = useTransition();

  async function save(next: Status, v?: number | null) {
    const prev = status;
    setStatus(next);
    const r = await sendOrQueue(
      "habit",
      { habit_id: habit.id, log_date: date, status: next, value: v ?? null, client_id: crypto.randomUUID() },
      (p) => saveHabitLogOffline(p),
    );
    if (!r.ok) {
      setStatus(prev);
      toast.error(r.error ?? "Não foi possível registrar");
      return;
    }
    if (r.queued) toast.success("Salvo offline");
    else start(() => router.refresh());
  }

  const measured = habit.measure !== "check";
  const btn = (active: boolean, tone: "ok" | "warn" | "danger" | "neutral") =>
    cn(
      "flex h-10 min-w-10 items-center justify-center rounded-xl border px-2.5 text-sm transition-colors",
      active
        ? { ok: "border-accent bg-accent text-accent-fg", warn: "border-warn bg-warn-soft text-warn", danger: "border-danger bg-danger-soft text-danger", neutral: "border-line-strong bg-surface-2" }[tone]
        : "border-line text-muted hover:bg-surface-2",
    );

  return (
    <div className="flex w-full items-center gap-3">
      {showName ? (
        <Link href={`/habitos/${habit.id}`} className="min-w-0 flex-1">
          <div className={cn("truncate text-[15px]", status === "done" || status === "avoided" ? "text-muted line-through decoration-1" : "")}>
            {habit.name}
          </div>
          {habit.kind === "reduce" ? <div className="text-xs text-faint">reduzir</div> : measured && habit.target_value ? (
            <div className="text-xs text-faint">meta: {habit.target_value} {habit.unit}</div>
          ) : null}
        </Link>
      ) : null}
      <div className="flex shrink-0 items-center gap-1.5">
        {habit.kind === "reduce" ? (
          <>
            <button type="button" className={btn(status === "avoided", "ok")} onClick={() => save(status === "avoided" ? null : "avoided")}>
              Evitei
            </button>
            <button type="button" className={btn(status === "occurred", "warn")} onClick={() => save(status === "occurred" ? null : "occurred")}>
              Aconteceu
            </button>
          </>
        ) : measured ? (
          <form
            className="flex items-center gap-1.5"
            onSubmit={(e) => {
              e.preventDefault();
              const n = Number(value.replace(",", "."));
              if (!value) return save(null);
              if (!Number.isFinite(n) || n < 0) return toast.error("Valor inválido");
              const target = Number(habit.target_value ?? 0);
              save(target && n < target ? "partial" : "done", n);
            }}
          >
            <input
              value={value}
              onChange={(e) => setValue(e.target.value)}
              inputMode="decimal"
              placeholder={habit.unit ?? "valor"}
              aria-label={`Quantidade de ${habit.name}`}
              className="h-10 w-20 rounded-xl border border-line bg-surface px-2 text-center text-sm"
            />
            <button type="submit" className={btn(status === "done" || status === "partial", status === "partial" ? "warn" : "ok")} aria-label="Registrar">
              <Check size={18} />
            </button>
          </form>
        ) : (
          <>
            <button type="button" className={btn(status === "partial", "warn")} onClick={() => save(status === "partial" ? null : "partial")} aria-label="Parcial" title="Parcial">
              <Minus size={18} />
            </button>
            <button type="button" className={btn(status === "done", "ok")} onClick={() => save(status === "done" ? null : "done")} aria-label="Feito" title="Feito">
              <Check size={18} />
            </button>
          </>
        )}
        {status === "missed" ? (
          <span className={btn(true, "neutral")} title="Marcado como não feito">
            <X size={16} />
          </span>
        ) : null}
      </div>
    </div>
  );
}
