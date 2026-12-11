import { ArrowRight, Dumbbell } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { ActionButton } from "@/components/ui/action-form";
import { Bar, Empty, LinkButton, List, ListItem, Muted, PageHeader, Section, Stat } from "@/components/ui/primitives";
import { addDays, endOfMonth, formatLong, greeting, relativeLabel, startOfMonth } from "@/domain/dates";
import { summarize } from "@/domain/finance";
import { isScheduledOn, parseSchedule } from "@/domain/habits";
import { formatCents } from "@/domain/money";
import { progress, sumNutrients } from "@/domain/nutrition";
import { daysAway, shouldOfferResume } from "@/domain/resume";
import { HabitCheck } from "@/features/habits/habit-check";
import { WaterButtons } from "@/features/health/water-buttons";
import { TaskForm } from "@/features/planning/forms";
import { EVENT_KINDS } from "@/features/planning/labels";
import { ResumeBanner } from "@/features/planning/resume-banner";
import { TaskRow } from "@/features/planning/task-row";
import { startSession } from "@/features/training/actions";
import { Dialog } from "@/components/ui/dialog";
import { loadAccountsWithBalances, loadInstallments, toTx } from "@/lib/finance-data";
import { getContext, rows } from "@/lib/session";
import type { CalendarEvent, Goal, Habit, HabitLog, MealEntry, NutritionTarget, Task, Transaction, WorkoutPlan, WorkoutSession } from "@/lib/types";

export const metadata: Metadata = { title: "Hoje" };

export default async function HojePage() {
  const { supabase, profile, today, tz } = await getContext();
  const week = addDays(today, 7);
  const month = { from: startOfMonth(today), to: endOfMonth(today) };

  const [tasks, events, habits, logs, water, meals, targets, plans, sessions, goals, monthTxs, overdueCount] = await Promise.all([
    supabase
      .from("tasks")
      .select("*")
      .in("status", ["todo", "doing"])
      .is("archived_at", null)
      .or(`due_date.lte.${week},focus_on.eq.${today}`)
      .order("due_date", { ascending: true, nullsFirst: false })
      .order("priority")
      .then((r) => rows<Task>(r)),
    supabase
      .from("calendar_events")
      .select("*")
      .lte("start_date", week)
      .or(`start_date.gte.${today},end_date.gte.${today}`)
      .order("start_date")
      .order("start_time", { nullsFirst: true })
      .then((r) => rows<CalendarEvent>(r)),
    supabase.from("habits").select("*").eq("active", true).is("archived_at", null).order("position").order("created_at").then((r) => rows<Habit>(r)),
    supabase.from("habit_logs").select("*").eq("log_date", today).then((r) => rows<HabitLog>(r)),
    supabase.from("hydration_logs").select("amount_ml").eq("log_date", today).then((r) => rows<{ amount_ml: number }>(r)),
    supabase.from("meal_entries").select("kcal,protein_g,carb_g,fat_g").eq("eaten_on", today).then((r) => rows<MealEntry>(r)),
    supabase.from("nutrition_targets").select("*").lte("valid_from", today).order("valid_from", { ascending: false }).limit(1).then((r) => rows<NutritionTarget>(r)),
    supabase.from("workout_plans").select("*").is("archived_at", null).order("position").then((r) => rows<WorkoutPlan>(r)),
    supabase.from("workout_sessions").select("*").order("started_at", { ascending: false }).limit(20).then((r) => rows<WorkoutSession>(r)),
    supabase.from("goals").select("*").eq("status", "active").is("archived_at", null).order("priority").limit(3).then((r) => rows<Goal>(r)),
    supabase.from("transactions").select("*").gte("occurred_on", month.from).lte("occurred_on", month.to).then((r) => rows<Transaction>(r)),
    supabase
      .from("tasks")
      .select("id", { count: "exact", head: true })
      .lt("due_date", today)
      .in("status", ["todo", "doing"])
      .is("archived_at", null)
      .then((r) => r.count ?? 0),
  ]);
  const { accounts } = await loadAccountsWithBalances(supabase);
  const installments = await loadInstallments(supabase, startOfMonth(today));

  const away = daysAway(profile.last_seen_on, today);
  const focus = tasks.filter((t) => t.focus_on === today);
  const overdue = tasks.filter((t) => t.due_date && t.due_date < today && t.focus_on !== today);
  const todayTasks = tasks.filter((t) => t.due_date === today && t.focus_on !== today);
  const upcoming = tasks.filter((t) => t.due_date && t.due_date > today && t.focus_on !== today).slice(0, 5);
  const todayEvents = events.filter((e) => e.start_date <= today && (e.end_date ?? e.start_date) >= today);
  const nextEvents = events.filter((e) => e.start_date > today).slice(0, 4);

  const logMap = new Map(logs.map((l) => [l.habit_id, l]));
  const todaysHabits = habits.filter((h) => isScheduledOn({ ...h, schedule: parseSchedule(h.schedule) }, today));

  const waterTotal = water.reduce((s, w) => s + w.amount_ml, 0);
  const nutrition = sumNutrients(meals);
  const target = targets[0];

  const active = sessions.find((s) => s.status === "active");
  const lastByPlan = new Map<string, string>();
  for (const s of sessions) if (s.plan_id && s.status === "finished" && !lastByPlan.has(s.plan_id)) lastByPlan.set(s.plan_id, s.session_date);
  const nextPlan = [...plans].sort((a, b) => (lastByPlan.get(a.id) ?? "0000").localeCompare(lastByPlan.get(b.id) ?? "0000"))[0];
  const trainedToday = sessions.some((s) => s.session_date === today && s.status === "finished");

  const fin = summarize(monthTxs.map(toTx), month.from, month.to);
  const cash = accounts.filter((a) => a.kind !== "credit_card" && !a.archived_at).reduce((s, a) => s + a.balance_cents, 0);
  const nextDue = installments
    .filter((i) => i.transaction_status !== "canceled" && i.due_date >= today)
    .reduce<Map<string, { due: string; total: number }>>((m, i) => {
      const k = `${i.account_id}:${i.invoice_month}`;
      const cur = m.get(k) ?? { due: i.due_date, total: 0 };
      cur.total += Number(i.amount_cents);
      m.set(k, cur);
      return m;
    }, new Map());
  const firstDue = [...nextDue.values()].sort((a, b) => a.due.localeCompare(b.due))[0];

  const name = profile.display_name?.split(" ")[0];

  return (
    <>
      <PageHeader title={`${greeting(new Date(), tz)}${name ? `, ${name}` : ""}`} subtitle={formatLong(today)} />

      {shouldOfferResume(profile.last_seen_on, today) ? <ResumeBanner daysAway={away} overdue={overdueCount} /> : null}

      <Section
        title="Prioridades de hoje"
        action={
          <Dialog title="Nova tarefa" trigger={<button className="text-sm text-accent">+ Tarefa</button>}>
            <TaskForm today={today} compact />
          </Dialog>
        }
      >
        {focus.length ? (
          <List>
            {focus.map((t) => (
              <TaskRow key={t.id} task={t} today={today} />
            ))}
          </List>
        ) : (
          <p className="rounded-2xl border border-dashed border-line-strong px-4 py-4 text-sm text-muted">
            Marque até 3 tarefas com a estrela para definir o que mais importa hoje.
          </p>
        )}
      </Section>

      {todayEvents.length || todayTasks.length || overdue.length ? (
        <Section title="Agenda e tarefas" action={<Link href="/planejar" className="text-sm text-muted hover:text-fg">Ver tudo</Link>}>
          <List>
            {todayEvents.map((e) => (
              <ListItem key={e.id}>
                <div className="w-12 shrink-0 text-xs tabular text-muted">{e.all_day ? "dia" : e.start_time?.slice(0, 5)}</div>
                <div className="min-w-0 flex-1">
                  <div className="truncate">{e.title}</div>
                  <div className="text-xs text-muted">{EVENT_KINDS[e.kind]}{e.location ? ` · ${e.location}` : ""}</div>
                </div>
              </ListItem>
            ))}
            {todayTasks.map((t) => (
              <TaskRow key={t.id} task={t} today={today} />
            ))}
            {overdue.length ? (
              <ListItem>
                <Link href="/planejar" className="flex w-full items-center justify-between text-sm text-warn">
                  {overdue.length} tarefa(s) de dias anteriores <ArrowRight size={16} />
                </Link>
              </ListItem>
            ) : null}
          </List>
        </Section>
      ) : null}

      {todaysHabits.length ? (
        <Section title="Hábitos de hoje" action={<Link href="/habitos" className="text-sm text-muted hover:text-fg">Hábitos</Link>}>
          <List>
            {todaysHabits.map((h) => (
              <ListItem key={h.id}>
                <HabitCheck habit={h} date={today} status={logMap.get(h.id)?.status ?? null} value={logMap.get(h.id)?.value} />
              </ListItem>
            ))}
          </List>
        </Section>
      ) : null}

      <Section title="Alimentação e água" action={<Link href="/saude/alimentacao" className="text-sm text-muted hover:text-fg">Diário</Link>}>
        <div className="grid gap-6 rounded-2xl border border-line bg-surface p-5 sm:grid-cols-2">
          <div>
            {target ? (
              <>
                <MacroLine label="Calorias" value={nutrition.kcal} target={target.kcal} unit="kcal" />
                {target.protein_g ? <MacroLine label="Proteína" value={nutrition.protein_g} target={Number(target.protein_g)} unit="g" /> : null}
              </>
            ) : (
              <p className="text-sm text-muted">
                {nutrition.kcal ? `${nutrition.kcal} kcal registradas hoje. ` : ""}
                <Link href="/saude" className="text-accent">Defina sua meta</Link> para acompanhar o progresso.
              </p>
            )}
            {nutrition.incompleteItems ? (
              <p className="mt-2 text-xs text-warn">{nutrition.incompleteItems} item(ns) sem dados completos na fonte — total parcial.</p>
            ) : null}
          </div>
          <WaterButtons buttons={profile.water_buttons ?? [200, 300, 500]} totalMl={waterTotal} goalMl={profile.water_goal_ml ?? 2500} compact />
        </div>
      </Section>

      <Section title="Treino">
        {active ? (
          <LinkButton href={`/treinos/sessao/${active.id}`} size="lg" className="w-full">
            <Dumbbell size={18} /> Continuar {active.name}
          </LinkButton>
        ) : trainedToday ? (
          <p className="text-sm text-muted">Treino de hoje concluído. Bom trabalho.</p>
        ) : nextPlan ? (
          <div className="flex items-center justify-between gap-3 rounded-2xl border border-line bg-surface px-4 py-3">
            <div className="min-w-0">
              <div className="font-medium">{nextPlan.name}</div>
              <Muted>
                {lastByPlan.get(nextPlan.id) ? `Último: ${relativeLabel(lastByPlan.get(nextPlan.id)!, today)}` : "Ainda não realizado"}
              </Muted>
            </div>
            <ActionButton action={startSession.bind(null, nextPlan.id)} variant="primary" size="md">
              Iniciar
            </ActionButton>
          </div>
        ) : (
          <Empty title="Nenhum treino montado" action={<LinkButton href="/treinos" variant="outline" size="sm">Montar treino</LinkButton>} />
        )}
      </Section>

      <Section title="Finanças do mês" action={<Link href="/financas" className="text-sm text-muted hover:text-fg">Finanças</Link>}>
        <div className="grid grid-cols-2 gap-4 rounded-2xl border border-line bg-surface p-5 sm:grid-cols-3">
          <Stat label="Gasto no mês" value={formatCents(fin.netExpenseCents)} />
          <Stat label="Saldo em contas" value={formatCents(cash)} />
          {firstDue ? (
            <Stat label="Próxima fatura" value={formatCents(firstDue.total)} hint={`vence ${relativeLabel(firstDue.due, today)}`} />
          ) : null}
        </div>
      </Section>

      {goals.length ? (
        <Section title="Metas principais" action={<Link href="/planejar/objetivos" className="text-sm text-muted hover:text-fg">Objetivos</Link>}>
          <List>
            {goals.map((g) => {
              const hasMetric = g.target_value !== null && g.start_value !== null && g.current_value !== null;
              const span = hasMetric ? Number(g.target_value) - Number(g.start_value) : 0;
              const done = hasMetric ? Number(g.current_value) - Number(g.start_value) : 0;
              return (
                <ListItem key={g.id}>
                  <Link href={`/planejar/objetivos/${g.id}`} className="min-w-0 flex-1">
                    <div className="truncate">{g.title}</div>
                    {hasMetric && span !== 0 ? (
                      <div className="mt-2 flex items-center gap-3">
                        <Bar value={done} max={span} className="flex-1" />
                        <span className="tabular text-xs text-muted">
                          {Number(g.current_value)} / {Number(g.target_value)} {g.unit}
                        </span>
                      </div>
                    ) : g.due_date ? (
                      <Muted className="text-xs">prazo {relativeLabel(g.due_date, today)}</Muted>
                    ) : null}
                  </Link>
                </ListItem>
              );
            })}
          </List>
        </Section>
      ) : null}

      {upcoming.length || nextEvents.length ? (
        <Section title="Próximos dias">
          <List>
            {nextEvents.map((e) => (
              <ListItem key={e.id}>
                <div className="w-16 shrink-0 text-xs text-muted">{relativeLabel(e.start_date, today)}</div>
                <div className="min-w-0 flex-1 truncate">{e.title}</div>
              </ListItem>
            ))}
            {upcoming.map((t) => (
              <TaskRow key={t.id} task={t} today={today} />
            ))}
          </List>
        </Section>
      ) : null}
    </>
  );
}

function MacroLine({ label, value, target, unit }: { label: string; value: number; target: number; unit: string }) {
  const p = progress(value, target);
  const over = p.remaining !== null && p.remaining < 0;
  return (
    <div className="mb-3">
      <div className="mb-1 flex items-baseline justify-between text-sm">
        <span>{label}</span>
        <span className="tabular text-muted">
          {value} / {target} {unit}
          <span className={over ? "ml-2 text-warn" : "ml-2 text-faint"}>
            {p.remaining === null ? "" : over ? `+${Math.abs(p.remaining)} acima` : `faltam ${p.remaining}`}
          </span>
        </span>
      </div>
      <Bar value={value} max={target} tone={over ? "warn" : "ok"} />
    </div>
  );
}
