import { toLocalDate, type YMD } from "@/domain/dates";
import { summarize } from "@/domain/finance";
import { consistency, parseSchedule } from "@/domain/habits";
import { sumNutrients } from "@/domain/nutrition";
import { toTx } from "@/lib/finance-data";
import { rows, type AppContext } from "@/lib/session";
import type { BodyMetric, Goal, Habit, HabitLog, MealEntry, Task, Transaction, WorkoutSession } from "@/lib/types";

/** Resumo automático de um período, para apoiar a revisão (sem julgamentos). */
export async function loadPeriodSummary(ctx: Pick<AppContext, "supabase" | "tz">, from: YMD, to: YMD) {
  const { supabase, tz } = ctx;
  const pad = (d: YMD, n: number) => new Date(Date.parse(d + "T00:00:00Z") + n * 86_400_000).toISOString();
  const [tasks, overdue, habits, logs, sessions, activities, focus, txs, metrics, meals, goals] = await Promise.all([
    supabase.from("tasks").select("id,title,completed_at").eq("status", "done").gte("completed_at", pad(from, -1)).lte("completed_at", pad(to, 2)).then((r) => rows<Pick<Task, "id" | "title" | "completed_at">>(r)),
    supabase.from("tasks").select("id", { count: "exact", head: true }).in("status", ["todo", "doing"]).lte("due_date", to).then((r) => r.count ?? 0),
    supabase.from("habits").select("*").is("archived_at", null).then((r) => rows<Habit>(r)),
    supabase.from("habit_logs").select("habit_id,log_date,status,value").gte("log_date", from).lte("log_date", to).then((r) => rows<HabitLog>(r)),
    supabase.from("workout_sessions").select("id,status,session_date").eq("status", "finished").gte("session_date", from).lte("session_date", to).then((r) => rows<WorkoutSession>(r)),
    supabase.from("sports_activities").select("duration_min").gte("activity_date", from).lte("activity_date", to).then((r) => rows<{ duration_min: number }>(r)),
    supabase.from("focus_sessions").select("actual_min").neq("status", "active").gte("session_date", from).lte("session_date", to).then((r) => rows<{ actual_min: number | null }>(r)),
    supabase.from("transactions").select("*").gte("occurred_on", from).lte("occurred_on", to).then((r) => rows<Transaction>(r)),
    supabase.from("body_metrics").select("measured_on,weight_kg").not("weight_kg", "is", null).gte("measured_on", from).lte("measured_on", to).order("measured_on").then((r) => rows<BodyMetric>(r)),
    supabase.from("meal_entries").select("eaten_on,kcal,protein_g,carb_g,fat_g").gte("eaten_on", from).lte("eaten_on", to).then((r) => rows<MealEntry>(r)),
    supabase.from("goals").select("id,title,status,updated_at").is("archived_at", null).then((r) => rows<Goal & { updated_at: string }>(r)),
  ]);

  const done = tasks.filter((t) => t.completed_at && toLocalDate(t.completed_at, tz) >= from && toLocalDate(t.completed_at, tz) <= to);
  const habitStats = habits
    .filter((h) => h.start_date <= to)
    .map((h) => {
      const c = consistency({ ...h, schedule: parseSchedule(h.schedule) }, logs.filter((l) => l.habit_id === h.id), h.start_date > from ? h.start_date : from, to);
      return { name: h.name, kind: h.kind, ...c };
    })
    .filter((h) => h.scheduled > 0 || h.occurrences > 0);
  const fin = summarize(txs.map(toTx), from, to);
  const mealDays = new Map<string, MealEntry[]>();
  for (const m of meals) mealDays.set(m.eaten_on, [...(mealDays.get(m.eaten_on) ?? []), m]);
  const kcalAvg = mealDays.size ? Math.round([...mealDays.values()].reduce((a, ms) => a + sumNutrients(ms).kcal, 0) / mealDays.size) : null;
  const w0 = metrics[0];
  const w1 = metrics[metrics.length - 1];

  return {
    tasksDone: done,
    overdueOpen: overdue,
    habits: habitStats,
    workouts: sessions.length,
    activities: activities.length,
    activityMin: activities.reduce((a, x) => a + x.duration_min, 0),
    focusMin: focus.reduce((a, x) => a + (x.actual_min ?? 0), 0),
    finance: fin,
    weight: w0 && w1 ? { from: Number(w0.weight_kg), to: Number(w1.weight_kg) } : null,
    mealDays: mealDays.size,
    kcalAvg,
    goalsDone: goals.filter((g) => g.status === "done" && toLocalDate(g.updated_at, tz) >= from && toLocalDate(g.updated_at, tz) <= to),
    goalsActive: goals.filter((g) => g.status === "active").length,
  };
}
