"use server";

import { z } from "zod";
import { isYmd } from "@/domain/dates";
import { check, f, parseForm, runAction, UserError, type ActionResult } from "@/lib/actions";

type Prev = ActionResult | null;

// ---------------------------------------------------------------------------
// Foco
// ---------------------------------------------------------------------------
export async function startFocus(_: Prev, fd: FormData) {
  return runAction(async ({ supabase, today }) => {
    const d = parseForm(
      z.object({ task_id: f.optId(), context_id: f.optId(), label: f.optText(120), planned_min: f.int("Duração", 1, 480) }),
      fd,
    );
    const active = check(await supabase.from("focus_sessions").select("id").eq("status", "active").maybeSingle());
    if (active) throw new UserError("Já existe uma sessão de foco em andamento.");
    if (!d.task_id && !d.label) throw new UserError("Escolha uma tarefa ou descreva o foco.");
    check(await supabase.from("focus_sessions").insert({ ...d, session_date: today }));
    return { ok: true, message: "Foco iniciado" };
  });
}

export async function finishFocus(id: string, status: "completed" | "interrupted", note: string | null) {
  return runAction(async ({ supabase }) => {
    const s = check(await supabase.from("focus_sessions").select("*").eq("id", id).single()) as {
      started_at: string;
      task_id: string | null;
      planned_min: number;
    };
    const elapsed = Math.max(0, Math.round((Date.now() - new Date(s.started_at).getTime()) / 60000));
    const actual = Math.min(elapsed, 24 * 60);
    check(await supabase.from("focus_sessions").update({ status, actual_min: actual, note }).eq("id", id));
    if (s.task_id && actual > 0) {
      const t = check(await supabase.from("tasks").select("spent_min").eq("id", s.task_id).single()) as { spent_min: number };
      check(await supabase.from("tasks").update({ spent_min: (t.spent_min ?? 0) + actual }).eq("id", s.task_id));
    }
    return { ok: true, message: status === "completed" ? `Foco concluído · ${actual} min` : `Foco interrompido · ${actual} min registrados` };
  });
}

// ---------------------------------------------------------------------------
// Revisões
// ---------------------------------------------------------------------------
export async function saveReview(_: Prev, fd: FormData) {
  return runAction(async ({ supabase, userId }) => {
    const period = z.enum(["week", "month", "year"]).parse(fd.get("period"));
    const periodStart = String(fd.get("period_start") ?? "");
    if (!isYmd(periodStart)) throw new UserError("Período inválido");
    const answers: Record<string, string> = {};
    for (const [k, v] of fd.entries()) {
      if (k.startsWith("q_")) answers[k.slice(2)] = String(v).slice(0, 5000);
    }
    check(
      await supabase
        .from("reviews")
        .upsert({ user_id: userId, period, period_start: periodStart, answers }, { onConflict: "user_id,period,period_start" }),
    );
    return { ok: true, message: "Revisão salva" };
  });
}

// ---------------------------------------------------------------------------
// Ajustes
// ---------------------------------------------------------------------------
export async function saveSettings(_: Prev, fd: FormData) {
  return runAction(async ({ supabase, userId }) => {
    const d = parseForm(
      z.object({
        display_name: f.optText(80),
        timezone: z.string().refine((tz) => {
          try {
            new Intl.DateTimeFormat("pt-BR", { timeZone: tz });
            return true;
          } catch {
            return false;
          }
        }, "Fuso horário inválido"),
        water_goal_ml: f.int("Meta de água", 0, 10000),
        water_buttons: z.string().transform((s, ctx) => {
          const list = s.split(/[,;\s]+/).filter(Boolean).map(Number);
          if (!list.length || list.some((n) => !Number.isInteger(n) || n < 1 || n > 5000) || list.length > 6) {
            ctx.addIssue({ code: "custom", message: "Botões de água: até 6 valores em ml, separados por vírgula" });
            return z.NEVER;
          }
          return list;
        }),
        rest_default_sec: f.int("Descanso padrão", 0, 900),
        track_rir: f.bool(),
      }),
      fd,
    );
    check(await supabase.from("profiles").update(d).eq("id", userId));
    return { ok: true, message: "Ajustes salvos" };
  });
}

type SimpleTable = "meal_types" | "life_areas" | "contexts";
const TABLES: SimpleTable[] = ["meal_types", "life_areas", "contexts"];

export async function addSimpleItem(table: SimpleTable, name: string) {
  return runAction(async ({ supabase }) => {
    if (!TABLES.includes(table)) throw new UserError("Tabela inválida");
    const n = name.trim();
    if (!n || n.length > 60) throw new UserError("Nome inválido");
    const { count } = await supabase.from(table).select("id", { count: "exact", head: true });
    check(await supabase.from(table).insert({ name: n, position: (count ?? 0) + 1 }));
  });
}

export async function renameSimpleItem(table: SimpleTable, id: string, name: string) {
  return runAction(async ({ supabase }) => {
    if (!TABLES.includes(table)) throw new UserError("Tabela inválida");
    const n = name.trim();
    if (!n || n.length > 60) throw new UserError("Nome inválido");
    check(await supabase.from(table).update({ name: n }).eq("id", id));
  });
}

export async function moveSimpleItem(table: SimpleTable, id: string, direction: -1 | 1) {
  return runAction(async ({ supabase }) => {
    if (!TABLES.includes(table)) throw new UserError("Tabela inválida");
    const list = check(await supabase.from(table).select("id,position").order("position").order("created_at")) as { id: string }[];
    const idx = list.findIndex((x) => x.id === id);
    const swap = idx + direction;
    if (idx < 0 || swap < 0 || swap >= list.length) return;
    [list[idx], list[swap]] = [list[swap], list[idx]];
    for (let i = 0; i < list.length; i++) check(await supabase.from(table).update({ position: i + 1 }).eq("id", list[i].id));
  });
}

/** Refeições são desativadas (não apagadas) para preservar o histórico. Áreas e contextos são arquivados. */
export async function toggleSimpleItem(table: SimpleTable, id: string, enabled: boolean) {
  return runAction(async ({ supabase }) => {
    if (!TABLES.includes(table)) throw new UserError("Tabela inválida");
    const patch = table === "meal_types" ? { active: enabled } : { archived_at: enabled ? null : new Date().toISOString() };
    check(await supabase.from(table).update(patch).eq("id", id));
  });
}
