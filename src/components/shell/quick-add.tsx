"use client";

import { ArrowLeftRight, CheckSquare, Droplet, Dumbbell, Lightbulb, Plus, Receipt, Repeat, Utensils } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { Dialog } from "@/components/ui/dialog";
import { Button, cn } from "@/components/ui/primitives";
import { TransactionForm, TransferForm } from "@/features/finance/forms";
import { HabitCheck } from "@/features/habits/habit-check";
import { WaterButtons } from "@/features/health/water-buttons";
import { getQuickAddData, type QuickAddData } from "@/features/misc/quick-data";
import { InboxForm, TaskForm } from "@/features/planning/forms";

type Mode = "menu" | "expense" | "income" | "transfer" | "water" | "habit" | "task" | "idea";

const OPTIONS: { mode: Mode | "meal" | "workout"; label: string; icon: typeof Plus; href?: string }[] = [
  { mode: "expense", label: "Despesa", icon: Receipt },
  { mode: "income", label: "Receita", icon: Receipt },
  { mode: "water", label: "Água", icon: Droplet },
  { mode: "habit", label: "Hábito", icon: Repeat },
  { mode: "task", label: "Tarefa", icon: CheckSquare },
  { mode: "idea", label: "Nota / ideia", icon: Lightbulb },
  { mode: "meal", label: "Refeição", icon: Utensils, href: "/saude/alimentacao?add=1" },
  { mode: "workout", label: "Treino", icon: Dumbbell, href: "/treinos" },
  { mode: "transfer", label: "Transferência", icon: ArrowLeftRight },
];

/** Registro rápido global: poucos toques para os registros mais frequentes. */
export function QuickAdd({ variant }: { variant: "fab" | "sidebar" }) {
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState<Mode>("menu");
  const [data, setData] = useState<QuickAddData | null>(null);

  useEffect(() => {
    if (!open) return;
    let alive = true;
    getQuickAddData().then((d) => alive && setData(d));
    return () => {
      alive = false;
    };
  }, [open, mode]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (e.key.toLowerCase() === "n" && !e.metaKey && !e.ctrlKey && !["INPUT", "TEXTAREA", "SELECT"].includes(t.tagName) && !t.isContentEditable) {
        e.preventDefault();
        setMode("menu");
        setOpen(true);
      }
    };
    if (variant === "sidebar") window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [variant]);

  const title = { menu: "Registrar", expense: "Nova despesa", income: "Nova receita", transfer: "Transferência / fatura", water: "Água", habit: "Hábitos de hoje", task: "Nova tarefa", idea: "Caixa de entrada" }[mode];

  return (
    <>
      {variant === "fab" ? (
        <button
          type="button"
          onClick={() => {
            setMode("menu");
            setOpen(true);
          }}
          className="flex h-12 w-12 items-center justify-center rounded-2xl bg-accent text-accent-fg shadow-lg shadow-accent/20 active:scale-95"
          aria-label="Registrar"
        >
          <Plus size={24} strokeWidth={2.4} />
        </button>
      ) : (
        <Button
          className="w-full justify-start"
          onClick={() => {
            setMode("menu");
            setOpen(true);
          }}
        >
          <Plus size={18} /> Registrar <kbd className="ml-auto rounded bg-black/15 px-1.5 text-[11px]">N</kbd>
        </Button>
      )}
      <Dialog title={title} open={open} onOpenChange={setOpen}>
        {mode !== "menu" ? (
          <button type="button" onClick={() => setMode("menu")} className="mb-3 text-sm text-muted hover:text-fg">
            ← Voltar
          </button>
        ) : null}
        {mode === "menu" ? (
          <div className="grid grid-cols-3 gap-2">
            {OPTIONS.map((o) => {
              const Icon = o.icon;
              const cls = "flex flex-col items-center gap-2 rounded-2xl border border-line px-2 py-4 text-sm hover:bg-surface-2";
              return o.href ? (
                <Link key={o.mode} href={o.href} className={cls} onClick={() => setOpen(false)}>
                  <Icon size={22} strokeWidth={1.8} />
                  {o.label}
                </Link>
              ) : (
                <button key={o.mode} type="button" className={cls} onClick={() => setMode(o.mode as Mode)}>
                  <Icon size={22} strokeWidth={1.8} className={o.mode === "income" ? "text-accent" : undefined} />
                  {o.label}
                </button>
              );
            })}
          </div>
        ) : !data ? (
          <p className="py-6 text-center text-sm text-muted">Carregando…</p>
        ) : mode === "expense" || mode === "income" ? (
          <TransactionForm key={mode} kind={mode} accounts={data.accounts} categories={data.categories} history={data.history} today={data.today} />
        ) : mode === "transfer" ? (
          <TransferForm accounts={data.accounts} today={data.today} />
        ) : mode === "water" ? (
          <WaterButtons buttons={data.waterButtons} goalMl={data.waterGoal} totalMl={data.waterToday} />
        ) : mode === "habit" ? (
          data.habits.length ? (
            <ul className={cn("divide-y divide-line")}>
              {data.habits.map((h) => (
                <li key={h.habit.id} className="py-2.5">
                  <HabitCheck habit={h.habit} date={data.today} status={h.status} value={h.value} />
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-muted">Nenhum hábito programado para hoje.</p>
          )
        ) : mode === "task" ? (
          <TaskForm today={data.today} compact />
        ) : mode === "idea" ? (
          <InboxForm />
        ) : null}
      </Dialog>
    </>
  );
}
