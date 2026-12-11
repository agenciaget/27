import type { Metadata } from "next";
import { BarList, Columns } from "@/components/ui/charts";
import { List, ListItem, Muted, PageHeader, Section, Stat } from "@/components/ui/primitives";
import { addDays, eachDay, formatShort, startOfWeek, weekday, WEEKDAYS_SHORT } from "@/domain/dates";
import { FocusTimer, StartFocusForm } from "@/features/misc/focus";
import { getContext, rows } from "@/lib/session";
import type { Context, FocusSession, Task } from "@/lib/types";

export const metadata: Metadata = { title: "Foco" };

export default async function FocoPage({ searchParams }: { searchParams: Promise<{ tarefa?: string }> }) {
  const { tarefa } = await searchParams;
  const { supabase, today } = await getContext();
  const from = addDays(today, -27);
  const [sessions, tasks, contexts] = await Promise.all([
    supabase.from("focus_sessions").select("*").or(`status.eq.active,session_date.gte.${from}`).order("started_at", { ascending: false }).then((r) => rows<FocusSession>(r)),
    supabase.from("tasks").select("id,title,focus_on,due_date").in("status", ["todo", "doing"]).order("focus_on", { ascending: false, nullsFirst: false }).order("due_date", { nullsFirst: false }).limit(100).then((r) => rows<Pick<Task, "id" | "title" | "focus_on" | "due_date">>(r)),
    supabase.from("contexts").select("id,name").is("archived_at", null).order("position").then((r) => rows<Context>(r)),
  ]);
  const active = sessions.find((s) => s.status === "active");
  const done = sessions.filter((s) => s.status !== "active");
  const taskTitle = new Map(tasks.map((t) => [t.id, t.title]));
  const ctxName = new Map(contexts.map((c) => [c.id, c.name]));
  const weekStart = startOfWeek(today);
  const weekMin = done.filter((s) => s.session_date >= weekStart).reduce((a, s) => a + (s.actual_min ?? 0), 0);
  const todayMin = done.filter((s) => s.session_date === today).reduce((a, s) => a + (s.actual_min ?? 0), 0);
  const days = eachDay(addDays(today, -6), today);
  const byCtx = new Map<string, number>();
  for (const s of done) {
    const k = s.context_id ? ctxName.get(s.context_id) ?? "Outro" : "Sem contexto";
    byCtx.set(k, (byCtx.get(k) ?? 0) + (s.actual_min ?? 0));
  }
  const titleOf = (s: FocusSession) => (s.task_id ? taskTitle.get(s.task_id) ?? s.label ?? "Tarefa" : s.label ?? "Foco");

  return (
    <>
      <PageHeader title="Foco" subtitle="Blocos de trabalho concentrado, ligados às suas tarefas." />
      {active ? (
        <Section>
          <FocusTimer session={active} title={titleOf(active)} />
        </Section>
      ) : (
        <Section title="Novo bloco">
          <div className="rounded-2xl border border-line bg-surface p-5">
            <StartFocusForm tasks={tasks} contexts={contexts} defaultTask={tarefa} />
          </div>
        </Section>
      )}
      <div className="mb-8 grid grid-cols-3 gap-4 rounded-2xl border border-line bg-surface p-5">
        <Stat label="Hoje" value={`${todayMin} min`} />
        <Stat label="Nesta semana" value={`${Math.floor(weekMin / 60)}h ${weekMin % 60}min`} />
        <Stat label="Blocos (28 dias)" value={done.length} hint={`${done.filter((s) => s.status === "completed").length} concluídos`} />
      </div>
      <Section title="Últimos 7 dias">
        <Columns
          items={days.map((d) => ({ label: WEEKDAYS_SHORT[weekday(d)], value: done.filter((s) => s.session_date === d).reduce((a, s) => a + (s.actual_min ?? 0), 0) }))}
          format={(v) => `${v} min`}
        />
      </Section>
      {byCtx.size ? (
        <Section title="Por contexto (28 dias)">
          <BarList items={[...byCtx].sort((a, b) => b[1] - a[1]).map(([label, value]) => ({ label, value, tone: "neutral" as const }))} format={(v) => `${v} min`} />
        </Section>
      ) : null}
      {done.length ? (
        <Section title="Histórico">
          <List>
            {done.slice(0, 15).map((s) => (
              <ListItem key={s.id}>
                <span className="w-12 shrink-0 text-sm text-muted">{formatShort(s.session_date)}</span>
                <div className="min-w-0 flex-1">
                  <div className="truncate">{titleOf(s)}</div>
                  {s.note ? <Muted className="block truncate text-xs">{s.note}</Muted> : null}
                </div>
                <span className="tabular text-sm">{s.actual_min ?? 0} min</span>
                {s.status === "interrupted" ? <Muted className="text-xs">interrompido</Muted> : null}
              </ListItem>
            ))}
          </List>
        </Section>
      ) : null}
    </>
  );
}
