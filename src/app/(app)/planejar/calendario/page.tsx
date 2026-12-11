import { ChevronLeft, ChevronRight } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { ActionButton } from "@/components/ui/action-form";
import { Dialog } from "@/components/ui/dialog";
import { Badge, Button, cn, List, ListItem, Muted, PageHeader, Section } from "@/components/ui/primitives";
import { addDays, addMonths, endOfMonth, formatLong, formatMonth, isYmd, startOfMonth, startOfWeek, WEEKDAYS_SHORT } from "@/domain/dates";
import { brazilHolidays } from "@/domain/holidays";
import { deleteEvent } from "@/features/planning/actions";
import { EventForm, TaskForm } from "@/features/planning/forms";
import { EVENT_KINDS } from "@/features/planning/labels";
import { TaskRow } from "@/features/planning/task-row";
import { getContext, rows } from "@/lib/session";
import type { CalendarEvent, GoalMilestone, Task } from "@/lib/types";

export const metadata: Metadata = { title: "Calendário" };

const KIND_TONE: Record<string, string> = {
  trip: "bg-info/15 text-info",
  holiday: "bg-accent-soft text-accent",
  party: "bg-warn-soft text-warn",
  exam: "bg-danger-soft text-danger",
  deadline: "bg-danger-soft text-danger",
  milestone: "bg-accent-soft text-accent",
};

export default async function CalendarioPage({ searchParams }: { searchParams: Promise<{ m?: string; d?: string }> }) {
  const sp = await searchParams;
  const { supabase, today } = await getContext();
  const month = sp.m && /^\d{4}-\d{2}$/.test(sp.m) ? `${sp.m}-01` : startOfMonth(today);
  const selected = sp.d && isYmd(sp.d) ? sp.d : month === startOfMonth(today) ? today : month;
  const gridStart = startOfWeek(month);
  const gridEnd = addDays(startOfWeek(endOfMonth(month)), 6);

  const [events, tasks, milestones] = await Promise.all([
    supabase
      .from("calendar_events")
      .select("*")
      .lte("start_date", gridEnd)
      .or(`start_date.gte.${gridStart},end_date.gte.${gridStart}`)
      .order("start_date")
      .order("start_time", { nullsFirst: true })
      .then((r) => rows<CalendarEvent>(r)),
    supabase
      .from("tasks")
      .select("*")
      .gte("due_date", gridStart)
      .lte("due_date", gridEnd)
      .is("archived_at", null)
      .neq("status", "canceled")
      .then((r) => rows<Task>(r)),
    supabase.from("goal_milestones").select("*").gte("due_date", gridStart).lte("due_date", gridEnd).then((r) => rows<GoalMilestone>(r)),
  ]);
  const holidays = [...brazilHolidays(Number(gridStart.slice(0, 4))), ...brazilHolidays(Number(gridEnd.slice(0, 4)))];

  const onDay = (d: string) => ({
    events: events.filter((e) => e.start_date <= d && (e.end_date ?? e.start_date) >= d),
    tasks: tasks.filter((t) => t.due_date === d),
    milestones: milestones.filter((m) => m.due_date === d),
    holidays: holidays.filter((h) => h.date === d),
  });

  const days: string[] = [];
  for (let d = gridStart; d <= gridEnd; d = addDays(d, 1)) days.push(d);
  const sel = onDay(selected);
  const prev = addMonths(month, -1).slice(0, 7);
  const next = addMonths(month, 1).slice(0, 7);

  return (
    <>
      <PageHeader
        title={<span className="capitalize">{formatMonth(month)}</span>}
        actions={
          <>
            <Link href={`/planejar/calendario?m=${prev}`} className="rounded-xl p-2 text-muted hover:bg-surface-2" aria-label="Mês anterior">
              <ChevronLeft size={20} />
            </Link>
            <Link href={`/planejar/calendario`} className="rounded-xl px-2 py-1 text-sm text-muted hover:bg-surface-2">
              Hoje
            </Link>
            <Link href={`/planejar/calendario?m=${next}`} className="rounded-xl p-2 text-muted hover:bg-surface-2" aria-label="Próximo mês">
              <ChevronRight size={20} />
            </Link>
          </>
        }
      />
      <div className="mb-8 overflow-hidden rounded-2xl border border-line bg-surface">
        <div className="grid grid-cols-7 border-b border-line text-center text-[11px] uppercase tracking-wide text-faint">
          {[1, 2, 3, 4, 5, 6, 0].map((i) => (
            <div key={i} className="py-2">
              {WEEKDAYS_SHORT[i]}
            </div>
          ))}
        </div>
        <div className="grid grid-cols-7">
          {days.map((d) => {
            const info = onDay(d);
            const inMonth = d.slice(0, 7) === month.slice(0, 7);
            const count = info.events.length + info.tasks.length + info.milestones.length;
            return (
              <Link
                key={d}
                href={`/planejar/calendario?m=${month.slice(0, 7)}&d=${d}`}
                scroll={false}
                className={cn(
                  "flex min-h-14 flex-col gap-0.5 border-b border-r border-line p-1 text-left last:border-r-0 sm:min-h-20 sm:p-1.5 [&:nth-child(7n)]:border-r-0",
                  !inMonth && "bg-surface-2/50 text-faint",
                  d === selected && "bg-accent-soft",
                )}
              >
                <span
                  className={cn(
                    "flex h-6 w-6 items-center justify-center rounded-full text-xs tabular",
                    d === today && "bg-accent font-semibold text-accent-fg",
                    info.holidays.some((h) => !h.optional) && d !== today && "text-accent font-semibold",
                  )}
                >
                  {Number(d.slice(8))}
                </span>
                <div className="hidden flex-col gap-0.5 sm:flex">
                  {info.events.slice(0, 2).map((e) => (
                    <span key={e.id} className={cn("truncate rounded px-1 text-[10px] leading-4", KIND_TONE[e.kind] ?? "bg-surface-2 text-fg")}>
                      {e.title}
                    </span>
                  ))}
                  {count > 2 ? <span className="text-[10px] text-faint">+{count - 2}</span> : null}
                </div>
                {count ? <span className="mx-auto mt-auto h-1 w-1 rounded-full bg-accent sm:hidden" /> : null}
              </Link>
            );
          })}
        </div>
      </div>

      <Section
        title={formatLong(selected)}
        action={
          <div className="flex gap-2">
            <Dialog title="Novo evento" trigger={<Button size="sm" variant="outline">+ Evento</Button>}>
              <EventForm date={selected} />
            </Dialog>
            <Dialog title="Nova tarefa" trigger={<Button size="sm" variant="outline">+ Tarefa</Button>}>
              <TaskForm today={today} defaultDue={selected} />
            </Dialog>
          </div>
        }
      >
        {sel.holidays.length + sel.events.length + sel.tasks.length + sel.milestones.length === 0 ? (
          <Muted>Nada marcado neste dia.</Muted>
        ) : (
          <List>
            {sel.holidays.map((h) => (
              <ListItem key={h.name}>
                <div className="flex-1">{h.name}</div>
                <Badge tone="ok">{h.optional ? "ponto facultativo" : "feriado nacional"}</Badge>
              </ListItem>
            ))}
            {sel.events.map((e) => (
              <ListItem key={e.id}>
                <div className="w-14 shrink-0 text-xs tabular text-muted">
                  {e.all_day ? "dia todo" : `${e.start_time?.slice(0, 5)}${e.end_time ? `–${e.end_time.slice(0, 5)}` : ""}`}
                </div>
                <Dialog title="Editar evento" trigger={<button className="min-w-0 flex-1 text-left"><div className="truncate">{e.title}</div><div className="text-xs text-muted">{EVENT_KINDS[e.kind]}{e.location ? ` · ${e.location}` : ""}{e.end_date && e.end_date !== e.start_date ? ` · até ${e.end_date.split("-").reverse().slice(0, 2).join("/")}` : ""}</div></button>}>
                  <EventForm event={e} date={selected} />
                </Dialog>
                <ActionButton action={deleteEvent.bind(null, e.id)} confirm="Remover este evento?" title="Remover">
                  Remover
                </ActionButton>
              </ListItem>
            ))}
            {sel.milestones.map((m) => (
              <ListItem key={m.id}>
                <Link href={`/planejar/objetivos/${m.goal_id}`} className="flex-1">
                  Marco: {m.title}
                </Link>
                {m.done_at ? <Badge tone="ok">concluído</Badge> : <Badge>marco</Badge>}
              </ListItem>
            ))}
            {sel.tasks.map((t) => (
              <TaskRow key={t.id} task={t} today={today} />
            ))}
          </List>
        )}
      </Section>
    </>
  );
}
