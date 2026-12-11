/**
 * Hábitos (PARTE 6 e 15.4): dias sem registro NÃO contam como falha automaticamente.
 * A consistência é mostrada como "X de Y dias programados", sem streak punitivo.
 */
import { addDays, eachDay, startOfWeek, weekday, type YMD } from "./dates";

export type Schedule =
  | { type: "daily" }
  | { type: "weekdays"; days: number[] } // 0 = domingo
  | { type: "times_per_week"; times: number }
  | { type: "interval"; every: number };

export type HabitStatus = "done" | "partial" | "missed" | "occurred" | "avoided";

export interface HabitLike {
  kind: "build" | "reduce";
  schedule: Schedule;
  start_date: YMD;
}

export interface LogLike {
  log_date: YMD;
  status: HabitStatus;
  value?: number | null;
}

export function parseSchedule(raw: unknown): Schedule {
  const s = raw as Partial<Schedule> & Record<string, unknown>;
  if (s?.type === "weekdays" && Array.isArray(s.days)) {
    const days = (s.days as unknown[]).map(Number).filter((d) => d >= 0 && d <= 6);
    if (days.length) return { type: "weekdays", days };
  }
  if (s?.type === "times_per_week" && Number(s.times) >= 1 && Number(s.times) <= 7) {
    return { type: "times_per_week", times: Number(s.times) };
  }
  if (s?.type === "interval" && Number(s.every) >= 2) return { type: "interval", every: Number(s.every) };
  return { type: "daily" };
}

/** O hábito está programado para este dia? (times_per_week: qualquer dia conta) */
export function isScheduledOn(habit: HabitLike, date: YMD): boolean {
  if (date < habit.start_date) return false;
  const s = habit.schedule;
  switch (s.type) {
    case "daily":
    case "times_per_week":
      return true;
    case "weekdays":
      return s.days.includes(weekday(date));
    case "interval": {
      const diff = Math.round(
        (Date.parse(date + "T00:00:00Z") - Date.parse(habit.start_date + "T00:00:00Z")) / 86_400_000,
      );
      return diff % s.every === 0;
    }
  }
}

export function describeSchedule(s: Schedule): string {
  const names = ["dom", "seg", "ter", "qua", "qui", "sex", "sáb"];
  switch (s.type) {
    case "daily":
      return "Todos os dias";
    case "weekdays":
      return [...s.days].sort().map((d) => names[d]).join(", ");
    case "times_per_week":
      return `${s.times}× por semana`;
    case "interval":
      return `A cada ${s.every} dias`;
  }
}

function isPositive(habit: HabitLike, status: HabitStatus): boolean {
  return habit.kind === "build" ? status === "done" : status === "avoided";
}

export interface Consistency {
  /** dias programados no período (até hoje) */
  scheduled: number;
  /** dias com registro positivo (feito / evitado) */
  positive: number;
  partial: number;
  /** ocorrências (para hábitos a reduzir) */
  occurrences: number;
  /** dias com qualquer registro */
  logged: number;
  /** 0–100, ou null se não há dias programados */
  rate: number | null;
}

export function consistency(habit: HabitLike, logs: LogLike[], from: YMD, to: YMD): Consistency {
  const byDate = new Map(logs.map((l) => [l.log_date, l]));
  const result: Consistency = { scheduled: 0, positive: 0, partial: 0, occurrences: 0, logged: 0, rate: null };

  if (habit.schedule.type === "times_per_week") {
    // meta semanal: conta semanas (completas ou parciais) e realizações limitadas à meta
    const times = habit.schedule.times;
    for (let w = startOfWeek(from); w <= to; w = addDays(w, 7)) {
      const days = eachDay(w < from ? from : w, addDays(w, 6) > to ? to : addDays(w, 6)).filter(
        (d) => d >= habit.start_date,
      );
      if (!days.length) continue;
      const done = days.filter((d) => {
        const l = byDate.get(d);
        return l && isPositive(habit, l.status);
      }).length;
      const goal = Math.min(times, days.length);
      result.scheduled += goal;
      result.positive += Math.min(done, goal);
    }
    for (const l of logs) if (l.log_date >= from && l.log_date <= to) result.logged++;
  } else {
    for (const d of eachDay(from, to)) {
      if (!isScheduledOn(habit, d)) continue;
      result.scheduled++;
      const l = byDate.get(d);
      if (!l) continue;
      result.logged++;
      if (isPositive(habit, l.status)) result.positive++;
      else if (l.status === "partial") result.partial++;
      if (l.status === "occurred") result.occurrences++;
    }
  }
  if (habit.kind === "reduce") {
    result.occurrences = logs.filter((l) => l.log_date >= from && l.log_date <= to && l.status === "occurred").length;
  }
  if (result.scheduled > 0) {
    result.rate = Math.round(((result.positive + result.partial * 0.5) / result.scheduled) * 100);
  }
  return result;
}

/** Sequência atual de dias programados com registro positivo (informativa, não punitiva). */
export function currentRun(habit: HabitLike, logs: LogLike[], today: YMD): number {
  const byDate = new Map(logs.map((l) => [l.log_date, l]));
  let run = 0;
  let d = today;
  // hoje ainda não registrado não quebra a sequência
  if (!byDate.has(d)) d = addDays(d, -1);
  for (let i = 0; i < 400; i++, d = addDays(d, -1)) {
    if (d < habit.start_date) break;
    if (!isScheduledOn(habit, d)) continue;
    const l = byDate.get(d);
    if (l && isPositive(habit, l.status)) run++;
    else break;
  }
  return run;
}
