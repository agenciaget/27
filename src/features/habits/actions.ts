"use server";

import { z } from "zod";
import { isYmd } from "@/domain/dates";
import { check, f, parseForm, runAction, type ActionResult } from "@/lib/actions";

type Prev = ActionResult | null;

const habitSchema = z.object({
  id: f.optId(),
  name: f.text("Nome", 120),
  description: f.optText(),
  kind: z.enum(["build", "reduce"]).default("build"),
  measure: z.enum(["check", "count", "duration"]).default("check"),
  target_value: f.optNum(0, 100000),
  unit: f.optText(20),
  schedule_type: z.enum(["daily", "weekdays", "times_per_week", "interval"]).default("daily"),
  days: z.array(z.string()).optional(),
  times: f.optInt(1, 7),
  every: f.optInt(2, 365),
  preferred_time: f.optTime(),
  start_date: f.optDate(),
  area_id: f.optId(),
});

export async function saveHabit(_: Prev, fd: FormData) {
  return runAction(async ({ supabase, today }) => {
    const d = parseForm(habitSchema, fd);
    let schedule: Record<string, unknown> = { type: "daily" };
    if (d.schedule_type === "weekdays") {
      const days = (d.days ?? []).map(Number).filter((x) => x >= 0 && x <= 6);
      if (!days.length) return { ok: false, error: "Escolha ao menos um dia da semana." };
      schedule = { type: "weekdays", days };
    } else if (d.schedule_type === "times_per_week") {
      schedule = { type: "times_per_week", times: d.times ?? 3 };
    } else if (d.schedule_type === "interval") {
      schedule = { type: "interval", every: d.every ?? 2 };
    }
    const row = {
      name: d.name,
      description: d.description,
      kind: d.kind,
      measure: d.measure,
      target_value: d.measure === "check" ? null : d.target_value,
      unit: d.measure === "check" ? null : d.unit,
      schedule,
      preferred_time: d.preferred_time,
      area_id: d.area_id,
      ...(d.start_date ? { start_date: d.start_date } : {}),
    };
    if (d.id) {
      check(await supabase.from("habits").update(row).eq("id", d.id));
      return { ok: true, message: "Hábito atualizado" };
    }
    check(await supabase.from("habits").insert({ ...row, start_date: d.start_date ?? today }));
    return { ok: true, message: "Hábito criado" };
  });
}

export async function setHabitActive(id: string, active: boolean) {
  return runAction(async ({ supabase }) => {
    check(await supabase.from("habits").update({ active }).eq("id", id));
    return { ok: true, message: active ? "Hábito reativado" : "Hábito pausado (histórico preservado)" };
  });
}

export async function archiveHabit(id: string) {
  return runAction(async ({ supabase }) => {
    check(await supabase.from("habits").update({ active: false, archived_at: new Date().toISOString() }).eq("id", id));
    return { ok: true, message: "Hábito arquivado (histórico preservado)" };
  });
}

const logSchema = z.object({
  habit_id: z.string().uuid(),
  log_date: z.string().refine(isYmd),
  status: z.enum(["done", "partial", "missed", "occurred", "avoided"]).nullable(),
  value: z.number().min(0).max(100000).nullable().optional(),
  note: z.string().max(500).nullable().optional(),
  client_id: z.string().uuid().optional(),
});

/** Registra (ou remove, se status = null) o hábito em um dia. Idempotente por (hábito, dia). */
export async function saveHabitLogOffline(payload: Record<string, unknown>) {
  return runAction(async ({ supabase }) => {
    const d = logSchema.parse(payload);
    if (d.status === null) {
      check(await supabase.from("habit_logs").delete().eq("habit_id", d.habit_id).eq("log_date", d.log_date));
      return;
    }
    check(
      await supabase.from("habit_logs").upsert(
        {
          habit_id: d.habit_id,
          log_date: d.log_date,
          status: d.status,
          value: d.value ?? null,
          note: d.note ?? null,
          client_id: d.client_id ?? null,
        },
        { onConflict: "habit_id,log_date" },
      ),
    );
  });
}
