import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ActionButton } from "@/components/ui/action-form";
import { Dialog } from "@/components/ui/dialog";
import { Button, cn, Muted, PageHeader, Section, Stat } from "@/components/ui/primitives";
import { addDays, addMonths, endOfMonth, formatShort, startOfMonth, startOfWeek, WEEKDAYS_SHORT } from "@/domain/dates";
import { consistency, currentRun, describeSchedule, isScheduledOn, parseSchedule } from "@/domain/habits";
import { archiveHabit, setHabitActive } from "@/features/habits/actions";
import { HabitForm } from "@/features/habits/forms";
import { getContext, one, rows } from "@/lib/session";
import type { Habit, HabitLog, LifeArea } from "@/lib/types";

export const metadata: Metadata = { title: "Hábito" };

export default async function HabitPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { supabase, today } = await getContext();
  const raw = one<Habit>(await supabase.from("habits").select("*").eq("id", id).maybeSingle());
  if (!raw) notFound();
  const habit = { ...raw, schedule: parseSchedule(raw.schedule) };
  const weeks = 16;
  const gridStart = addDays(startOfWeek(today), -(weeks - 1) * 7);
  const [logs, areas] = await Promise.all([
    supabase.from("habit_logs").select("*").eq("habit_id", id).gte("log_date", addDays(today, -365)).order("log_date").then((r) => rows<HabitLog>(r)),
    supabase.from("life_areas").select("id,name").is("archived_at", null).order("position").then((r) => rows<LifeArea>(r)),
  ]);
  const map = new Map(logs.map((l) => [l.log_date, l]));
  const period = (n: number) => {
    const from = addDays(today, -(n - 1));
    return consistency(habit, logs, from < habit.start_date ? habit.start_date : from, today);
  };
  const c7 = period(7);
  const c30 = period(30);
  const c90 = period(90);
  const run = currentRun(habit, logs, today);
  const fmt = (c: ReturnType<typeof period>) =>
    habit.kind === "reduce" ? `${c.occurrences}×` : c.rate === null ? "—" : `${c.rate}%`;
  const hint = (c: ReturnType<typeof period>) => (habit.kind === "reduce" ? `${c.positive} dia(s) evitado(s)` : `${c.positive} de ${c.scheduled} dias`);

  // meses: média de consistência por mês nos últimos 6 meses
  const monthly: { label: string; rate: number | null }[] = [];
  for (let i = 5; i >= 0; i--) {
    const first = addMonths(startOfMonth(today), -i);
    const last = endOfMonth(first);
    const from = first < habit.start_date ? habit.start_date : first;
    const to = last > today ? today : last;
    if (from > to) continue;
    const c = consistency(habit, logs, from, to);
    monthly.push({ label: first.slice(5, 7) + "/" + first.slice(2, 4), rate: habit.kind === "reduce" ? c.occurrences : c.rate });
  }

  return (
    <>
      <PageHeader
        title={habit.name}
        subtitle={`${describeSchedule(habit.schedule)}${habit.kind === "reduce" ? " · hábito a reduzir" : ""}${habit.active ? "" : " · pausado"}`}
        actions={
          <Dialog title="Editar hábito" trigger={<Button variant="outline" size="sm">Editar</Button>}>
            <HabitForm habit={habit} areas={areas} />
          </Dialog>
        }
      />
      <div className="mb-8 grid grid-cols-2 gap-4 rounded-2xl border border-line bg-surface p-5 sm:grid-cols-4">
        <Stat label="7 dias" value={fmt(c7)} hint={hint(c7)} />
        <Stat label="30 dias" value={fmt(c30)} hint={hint(c30)} />
        <Stat label="90 dias" value={fmt(c90)} hint={hint(c90)} />
        <Stat label="Sequência atual" value={run} hint="informativa" />
      </div>

      <Section title={`Últimas ${weeks} semanas`}>
        <div className="overflow-x-auto">
          <div className="flex gap-1">
            <div className="mr-1 flex flex-col gap-1 pt-0 text-[10px] text-faint">
              {[1, 2, 3, 4, 5, 6, 0].map((d) => (
                <span key={d} className="flex h-4 items-center">{d % 2 ? WEEKDAYS_SHORT[d] : ""}</span>
              ))}
            </div>
            {Array.from({ length: weeks }, (_, w) => (
              <div key={w} className="flex flex-col gap-1">
                {Array.from({ length: 7 }, (_, d) => {
                  const day = addDays(gridStart, w * 7 + d);
                  const l = map.get(day);
                  const future = day > today;
                  const sched = isScheduledOn(habit, day);
                  return (
                    <span
                      key={d}
                      title={`${formatShort(day)}: ${l?.status ?? (sched ? "sem registro" : "não programado")}`}
                      className={cn(
                        "h-4 w-4 rounded-[4px]",
                        future
                          ? "bg-transparent"
                          : l?.status === "done" || l?.status === "avoided"
                            ? "bg-accent"
                            : l?.status === "partial"
                              ? "bg-accent/45"
                              : l?.status === "occurred"
                                ? "bg-warn"
                                : sched && day >= habit.start_date
                                  ? "bg-surface-2"
                                  : "bg-surface-2/40",
                      )}
                    />
                  );
                })}
              </div>
            ))}
          </div>
        </div>
        <p className="mt-3 text-xs text-faint">Cinza = sem registro (não é tratado como falha).</p>
      </Section>

      {monthly.length > 1 ? (
        <Section title={habit.kind === "reduce" ? "Ocorrências por mês" : "Consistência por mês"}>
          <div className="flex items-end gap-3">
            {monthly.map((m) => (
              <div key={m.label} className="flex flex-1 flex-col items-center gap-1">
                <span className="tabular text-sm font-medium">{m.rate === null ? "—" : habit.kind === "reduce" ? m.rate : `${m.rate}%`}</span>
                <span className="text-[11px] text-faint">{m.label}</span>
              </div>
            ))}
          </div>
        </Section>
      ) : null}

      {logs.some((l) => l.note) ? (
        <Section title="Notas">
          <ul className="flex flex-col gap-2 text-sm">
            {logs
              .filter((l) => l.note)
              .reverse()
              .slice(0, 10)
              .map((l) => (
                <li key={l.id}>
                  <Muted>{formatShort(l.log_date)}</Muted> {l.note}
                </li>
              ))}
          </ul>
        </Section>
      ) : null}

      <div className="mt-10 flex flex-wrap gap-2 border-t border-line pt-6">
        <ActionButton action={setHabitActive.bind(null, habit.id, !habit.active)} variant="outline">
          {habit.active ? "Pausar hábito" : "Reativar"}
        </ActionButton>
        <ActionButton action={archiveHabit.bind(null, habit.id)} variant="danger" confirm="Arquivar este hábito? O histórico é preservado.">
          Arquivar
        </ActionButton>
      </div>
    </>
  );
}
