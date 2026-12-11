import type { Metadata } from "next";
import Link from "next/link";
import { Dialog } from "@/components/ui/dialog";
import { Button, Empty, List, ListItem, Muted, PageHeader, Section } from "@/components/ui/primitives";
import { addDays, WEEKDAYS_SHORT, weekday } from "@/domain/dates";
import { consistency, describeSchedule, parseSchedule, type HabitStatus } from "@/domain/habits";
import { HabitForm, WeekStrip } from "@/features/habits/forms";
import { getContext, rows } from "@/lib/session";
import type { Habit, HabitLog, LifeArea } from "@/lib/types";

export const metadata: Metadata = { title: "Hábitos" };

export default async function HabitosPage() {
  const { supabase, today } = await getContext();
  const from30 = addDays(today, -29);
  const [habits, logs, areas] = await Promise.all([
    supabase.from("habits").select("*").is("archived_at", null).order("position").order("created_at").then((r) => rows<Habit>(r)),
    supabase.from("habit_logs").select("habit_id,log_date,status,value").gte("log_date", from30).then((r) => rows<HabitLog>(r)),
    supabase.from("life_areas").select("id,name").is("archived_at", null).order("position").then((r) => rows<LifeArea>(r)),
  ]);
  const days = Array.from({ length: 7 }, (_, i) => addDays(today, i - 6));
  const active = habits.filter((h) => h.active);
  const paused = habits.filter((h) => !h.active);

  const render = (h: Habit) => {
    const habit = { ...h, schedule: parseSchedule(h.schedule) };
    const hl = logs.filter((l) => l.habit_id === h.id);
    const c = consistency(habit, hl, from30 < h.start_date ? h.start_date : from30, today);
    const map: Record<string, HabitStatus> = {};
    for (const l of hl) map[l.log_date] = l.status;
    return (
      <ListItem key={h.id} className="flex-wrap">
        <Link href={`/habitos/${h.id}`} className="min-w-0 flex-1">
          <div className="truncate">{h.name}</div>
          <Muted className="text-xs">
            {describeSchedule(habit.schedule)}
            {h.kind === "reduce" ? ` · ${c.occurrences} ocorrência(s) em 30 dias` : c.scheduled ? ` · ${c.positive} de ${c.scheduled} em 30 dias` : ""}
          </Muted>
        </Link>
        <WeekStrip habit={habit} days={days} logs={map} />
      </ListItem>
    );
  };

  return (
    <>
      <PageHeader
        title="Hábitos"
        subtitle="Consistência ao longo do tempo importa mais que sequências perfeitas."
        actions={
          <Dialog title="Novo hábito" trigger={<Button>Novo hábito</Button>}>
            <HabitForm areas={areas} />
          </Dialog>
        }
      />
      {active.length ? (
        <Section
          title="Últimos 7 dias"
          action={
            <div className="hidden gap-1 text-[10px] text-faint sm:flex">
              {days.map((d) => (
                <span key={d} className="w-7 text-center">
                  {WEEKDAYS_SHORT[weekday(d)]}
                </span>
              ))}
            </div>
          }
        >
          <List>{active.map(render)}</List>
          <p className="mt-3 text-xs text-faint">
            Toque em um dia para alternar: feito → parcial → não feito → sem registro. Dias sem registro não contam como falha.
          </p>
        </Section>
      ) : (
        <Empty title="Nenhum hábito ativo">Comece com 2 ou 3 hábitos. Você também pode acompanhar comportamentos que quer reduzir.</Empty>
      )}
      {paused.length ? (
        <Section title="Pausados">
          <List>{paused.map(render)}</List>
        </Section>
      ) : null}
    </>
  );
}
