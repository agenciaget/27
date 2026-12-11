"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { check, f, parseForm, runAction, UserError, type ActionResult } from "@/lib/actions";
import type { WorkoutPlanExercise } from "@/lib/types";

type Prev = ActionResult | null;

// ---------------------------------------------------------------------------
// Exercícios
// ---------------------------------------------------------------------------
const exerciseSchema = z.object({
  id: f.optId(),
  name: f.text("Nome", 120),
  muscle_group: f.optText(60),
  equipment: f.optText(60),
  instructions: f.optText(),
  notes: f.optText(),
  reference_url: z.preprocess((v) => (v === "" ? null : v), z.string().url("Link inválido").nullable()),
  default_sets: f.int("Séries", 1, 20),
  default_reps: f.text("Repetições", 20),
  default_rest_sec: f.int("Descanso", 0, 900),
});

export async function saveExercise(_: Prev, fd: FormData) {
  return runAction(async ({ supabase }) => {
    const { id, ...row } = parseForm(exerciseSchema, fd);
    if (id) check(await supabase.from("exercises").update(row).eq("id", id));
    else check(await supabase.from("exercises").insert(row));
    return { ok: true, message: id ? "Exercício atualizado" : "Exercício criado" };
  });
}

export async function archiveExercise(id: string) {
  return runAction(async ({ supabase }) => {
    check(await supabase.from("exercises").update({ archived_at: new Date().toISOString() }).eq("id", id));
    return { ok: true, message: "Exercício arquivado (histórico preservado)" };
  });
}

// ---------------------------------------------------------------------------
// Planos de treino
// ---------------------------------------------------------------------------
export async function savePlan(_: Prev, fd: FormData) {
  return runAction(async ({ supabase }) => {
    const d = parseForm(z.object({ id: f.optId(), name: f.text("Nome", 80), description: f.optText() }), fd);
    if (d.id) {
      check(await supabase.from("workout_plans").update({ name: d.name, description: d.description }).eq("id", d.id));
      return { ok: true, message: "Treino atualizado" };
    }
    const { count } = await supabase.from("workout_plans").select("id", { count: "exact", head: true });
    const created = check(
      await supabase.from("workout_plans").insert({ name: d.name, description: d.description, position: count ?? 0 }).select("id").single(),
    ) as { id: string };
    return { ok: true, message: "Treino criado", id: created.id };
  });
}

export async function archivePlan(id: string) {
  return runAction(async ({ supabase }) => {
    check(await supabase.from("workout_plans").update({ archived_at: new Date().toISOString() }).eq("id", id));
    return { ok: true, message: "Treino arquivado" };
  });
}

const planExerciseSchema = z.object({
  id: f.optId(),
  plan_id: f.id(),
  exercise_id: f.id(),
  sets: f.int("Séries", 1, 20),
  reps_target: f.text("Repetições", 20),
  rest_sec: f.int("Descanso", 0, 900),
  start_load_kg: f.optNum(0, 1000),
  intensity: f.optText(60),
  notes: f.optText(500),
});

export async function savePlanExercise(_: Prev, fd: FormData) {
  return runAction(async ({ supabase }) => {
    const { id, ...row } = parseForm(planExerciseSchema, fd);
    if (id) {
      check(await supabase.from("workout_plan_exercises").update(row).eq("id", id));
      return { ok: true, message: "Exercício atualizado" };
    }
    const { count } = await supabase
      .from("workout_plan_exercises")
      .select("id", { count: "exact", head: true })
      .eq("plan_id", row.plan_id);
    check(await supabase.from("workout_plan_exercises").insert({ ...row, position: count ?? 0 }));
    return { ok: true, message: "Exercício adicionado" };
  });
}

export async function removePlanExercise(id: string) {
  return runAction(async ({ supabase }) => {
    check(await supabase.from("workout_plan_exercises").delete().eq("id", id));
  });
}

export async function movePlanExercise(id: string, direction: -1 | 1) {
  return runAction(async ({ supabase }) => {
    const item = check(await supabase.from("workout_plan_exercises").select("plan_id").eq("id", id).single()) as { plan_id: string };
    const list = check(
      await supabase.from("workout_plan_exercises").select("id,position").eq("plan_id", item.plan_id).order("position").order("created_at"),
    ) as { id: string; position: number }[];
    const idx = list.findIndex((x) => x.id === id);
    const swap = idx + direction;
    if (idx < 0 || swap < 0 || swap >= list.length) return;
    [list[idx], list[swap]] = [list[swap], list[idx]];
    for (let i = 0; i < list.length; i++) {
      check(await supabase.from("workout_plan_exercises").update({ position: i }).eq("id", list[i].id));
    }
  });
}

// ---------------------------------------------------------------------------
// Sessão
// ---------------------------------------------------------------------------
/** Inicia (ou retoma) a sessão. Cria as séries planejadas com a última carga usada como sugestão. */
export async function startSession(planId: string | null) {
  const r = await runAction(async ({ supabase, today }) => {
    const active = check(await supabase.from("workout_sessions").select("id").eq("status", "active").maybeSingle()) as { id: string } | null;
    if (active) return { ok: true, id: active.id };

    let name = "Treino livre";
    let items: WorkoutPlanExercise[] = [];
    if (planId) {
      const plan = check(await supabase.from("workout_plans").select("name").eq("id", planId).single()) as { name: string };
      name = plan.name;
      items = check(
        await supabase.from("workout_plan_exercises").select("*").eq("plan_id", planId).order("position").order("created_at"),
      ) as WorkoutPlanExercise[];
    }
    const session = check(
      await supabase.from("workout_sessions").insert({ plan_id: planId, name, session_date: today }).select("id").single(),
    ) as { id: string };

    if (items.length) {
      const exerciseIds = [...new Set(items.map((i) => i.exercise_id))];
      const last = check(
        await supabase
          .from("workout_sets")
          .select("exercise_id,load_kg,completed_at")
          .in("exercise_id", exerciseIds)
          .eq("status", "done")
          .not("load_kg", "is", null)
          .order("completed_at", { ascending: false })
          .limit(200),
      ) as { exercise_id: string; load_kg: number }[];
      const lastLoad = new Map<string, number>();
      for (const s of last) if (!lastLoad.has(s.exercise_id)) lastLoad.set(s.exercise_id, Number(s.load_kg));
      const sets = items.flatMap((it, pos) =>
        Array.from({ length: it.sets }, (_, i) => ({
          session_id: session.id,
          exercise_id: it.exercise_id,
          exercise_position: pos,
          set_number: i + 1,
          target_reps: it.reps_target,
          rest_sec: it.rest_sec,
          load_kg: lastLoad.get(it.exercise_id) ?? it.start_load_kg ?? null,
          status: "planned",
        })),
      );
      check(await supabase.from("workout_sets").insert(sets));
    }
    return { ok: true, id: session.id };
  });
  if (!r.ok) return r;
  redirect(`/treinos/sessao/${r.id}`);
}

const setSchema = z.object({
  id: z.string().uuid(),
  reps: z.number().int().min(0).max(1000).nullable(),
  load_kg: z.number().min(0).max(1000).nullable(),
  rir: z.number().int().min(0).max(10).nullable().optional(),
  rpe: z.number().min(1).max(10).nullable().optional(),
  status: z.enum(["planned", "done", "skipped"]),
  notes: z.string().max(500).nullable().optional(),
  completed_at: z.string().datetime({ offset: true }).nullable().optional(),
  session_id: z.string().uuid().optional(),
  rest_ends_at: z.string().datetime({ offset: true }).nullable().optional(),
  rest_duration_sec: z.number().int().min(0).max(900).nullable().optional(),
});

/** Salva uma série (fluxo offline). Idempotente: atualiza a série pelo id. */
export async function saveSetOffline(payload: Record<string, unknown>) {
  return runAction(
    async ({ supabase }) => {
      const d = setSchema.parse(payload);
      check(
        await supabase
          .from("workout_sets")
          .update({
            reps: d.reps,
            load_kg: d.load_kg,
            rir: d.rir ?? null,
            rpe: d.rpe ?? null,
            status: d.status,
            notes: d.notes ?? null,
            completed_at: d.status === "done" ? d.completed_at ?? new Date().toISOString() : null,
          })
          .eq("id", d.id),
      );
      if (d.session_id && d.rest_ends_at !== undefined) {
        check(
          await supabase
            .from("workout_sessions")
            .update({ rest_ends_at: d.rest_ends_at, rest_duration_sec: d.rest_duration_sec ?? null })
            .eq("id", d.session_id)
            .eq("status", "active"),
        );
      }
    },
    { revalidate: false },
  );
}

export async function setRest(sessionId: string, restEndsAt: string | null, durationSec: number | null) {
  return runAction(
    async ({ supabase }) => {
      check(
        await supabase
          .from("workout_sessions")
          .update({ rest_ends_at: restEndsAt, rest_duration_sec: durationSec })
          .eq("id", sessionId)
          .eq("status", "active"),
      );
    },
    { revalidate: false },
  );
}

export async function addSet(sessionId: string, exerciseId: string, position: number) {
  return runAction(async ({ supabase }) => {
    const sets = check(
      await supabase
        .from("workout_sets")
        .select("set_number,target_reps,rest_sec,load_kg")
        .eq("session_id", sessionId)
        .eq("exercise_position", position)
        .order("set_number", { ascending: false })
        .limit(1),
    ) as { set_number: number; target_reps: string | null; rest_sec: number; load_kg: number | null }[];
    const last = sets[0];
    check(
      await supabase.from("workout_sets").insert({
        session_id: sessionId,
        exercise_id: exerciseId,
        exercise_position: position,
        set_number: (last?.set_number ?? 0) + 1,
        target_reps: last?.target_reps ?? null,
        rest_sec: last?.rest_sec ?? 90,
        load_kg: last?.load_kg ?? null,
        status: "planned",
      }),
    );
  });
}

export async function addExerciseToSession(_: Prev, fd: FormData) {
  return runAction(async ({ supabase }) => {
    const d = parseForm(z.object({ session_id: f.id(), exercise_id: f.id(), sets: f.int("Séries", 1, 20) }), fd);
    const ex = check(await supabase.from("exercises").select("default_reps,default_rest_sec").eq("id", d.exercise_id).single()) as {
      default_reps: string;
      default_rest_sec: number;
    };
    const maxPos = check(
      await supabase.from("workout_sets").select("exercise_position").eq("session_id", d.session_id).order("exercise_position", { ascending: false }).limit(1),
    ) as { exercise_position: number }[];
    const pos = (maxPos[0]?.exercise_position ?? -1) + 1;
    check(
      await supabase.from("workout_sets").insert(
        Array.from({ length: d.sets }, (_, i) => ({
          session_id: d.session_id,
          exercise_id: d.exercise_id,
          exercise_position: pos,
          set_number: i + 1,
          target_reps: ex.default_reps,
          rest_sec: ex.default_rest_sec,
          status: "planned",
        })),
      ),
    );
    return { ok: true, message: "Exercício adicionado à sessão" };
  });
}

export async function removeSet(id: string) {
  return runAction(async ({ supabase }) => {
    const s = check(await supabase.from("workout_sets").select("status").eq("id", id).single()) as { status: string };
    if (s.status === "done") throw new UserError("Séries concluídas não podem ser removidas; edite os valores.");
    check(await supabase.from("workout_sets").delete().eq("id", id));
  });
}

/** Encerra: séries não executadas ficam como "puladas" (registro fiel do que aconteceu). */
export async function finishSession(sessionId: string, notes: string | null) {
  return runAction(async ({ supabase }) => {
    check(await supabase.from("workout_sets").update({ status: "skipped" }).eq("session_id", sessionId).eq("status", "planned"));
    check(
      await supabase
        .from("workout_sessions")
        .update({ status: "finished", finished_at: new Date().toISOString(), rest_ends_at: null, notes })
        .eq("id", sessionId),
    );
    return { ok: true, message: "Treino concluído" };
  });
}

export async function abandonSession(sessionId: string) {
  return runAction(async ({ supabase }) => {
    check(
      await supabase
        .from("workout_sessions")
        .update({ status: "abandoned", finished_at: new Date().toISOString(), rest_ends_at: null })
        .eq("id", sessionId),
    );
    return { ok: true, message: "Sessão encerrada (séries registradas foram mantidas)" };
  });
}

// ---------------------------------------------------------------------------
// Outras atividades
// ---------------------------------------------------------------------------
export async function saveActivity(_: Prev, fd: FormData) {
  return runAction(async ({ supabase, today }) => {
    const d = parseForm(
      z.object({
        id: f.optId(),
        modality: f.text("Modalidade", 60),
        activity_date: f.optDate(),
        start_time: f.optTime(),
        duration_min: f.int("Duração", 1, 1440),
        intensity: f.optInt(1, 5),
        location: f.optText(120),
        notes: f.optText(),
      }),
      fd,
    );
    const { id, ...row } = d;
    const data = { ...row, activity_date: row.activity_date ?? today };
    if (id) check(await supabase.from("sports_activities").update(data).eq("id", id));
    else check(await supabase.from("sports_activities").insert(data));
    return { ok: true, message: "Atividade registrada" };
  });
}

export async function deleteActivity(id: string) {
  return runAction(async ({ supabase }) => {
    check(await supabase.from("sports_activities").delete().eq("id", id));
  });
}
