"use server";

import { z } from "zod";
import { addDays, startOfWeek } from "@/domain/dates";
import { nextOccurrence, parseRecurrence, type TaskRecurrence } from "@/domain/recurrence";
import { check, f, parseForm, runAction, UserError, type ActionResult } from "@/lib/actions";

type Prev = ActionResult | null;

// ---------------------------------------------------------------------------
// Tarefas
// ---------------------------------------------------------------------------
function recurrenceFrom(kind: string | undefined, dueDate: string | null, weekdays: string[] | undefined): TaskRecurrence | null {
  switch (kind) {
    case "daily":
      return { type: "daily" };
    case "weekdays":
      return { type: "weekly", days: [1, 2, 3, 4, 5] };
    case "weekly": {
      const days = (weekdays ?? []).map(Number).filter((d) => d >= 0 && d <= 6);
      if (days.length) return { type: "weekly", days };
      if (!dueDate) throw new UserError("Para repetir semanalmente, informe a data ou os dias da semana.");
      return { type: "weekly", days: [new Date(dueDate + "T12:00:00Z").getUTCDay()] };
    }
    case "monthly":
      if (!dueDate) throw new UserError("Para repetir mensalmente, informe a data.");
      return { type: "monthly", day: Number(dueDate.slice(8, 10)) };
    case "yearly":
      if (!dueDate) throw new UserError("Para repetir anualmente, informe a data.");
      return { type: "yearly" };
    default:
      return null;
  }
}

const taskSchema = z.object({
  id: f.optId(),
  title: f.text("Título", 300),
  notes: f.optText(),
  due_date: f.optDate(),
  due_time: f.optTime(),
  priority: f.priority(),
  project_id: f.optId(),
  goal_id: f.optId(),
  context_id: f.optId(),
  estimate_min: f.optInt(0, 100000),
  repeat: z.string().optional(),
  weekdays: z.array(z.string()).optional(),
  focus: f.bool().optional(),
});

export async function saveTask(_: Prev, fd: FormData) {
  return runAction(async ({ supabase, today }) => {
    const d = parseForm(taskSchema, fd);
    const recurrence = recurrenceFrom(d.repeat, d.due_date, d.weekdays);
    const row = {
      title: d.title,
      notes: d.notes,
      due_date: d.due_date ?? (recurrence ? today : null),
      due_time: d.due_time,
      priority: d.priority,
      project_id: d.project_id,
      goal_id: d.goal_id,
      context_id: d.context_id,
      estimate_min: d.estimate_min,
      recurrence,
      ...(d.focus ? { focus_on: today } : {}),
    };
    if (d.id) {
      check(await supabase.from("tasks").update(row).eq("id", d.id));
      return { ok: true, message: "Tarefa atualizada" };
    }
    check(await supabase.from("tasks").insert(row));
    return { ok: true, message: "Tarefa criada" };
  });
}

export async function quickTask(_: Prev, fd: FormData) {
  return saveTask(_, fd);
}

/** Salva a nova ordem de um grupo (e move tarefas para ele), em uma única chamada. */
export async function reorderTasks(projectId: string | null, ids: string[]) {
  return runAction(
    async ({ supabase }) => {
      const parsed = z.array(z.string().uuid()).max(500).safeParse(ids);
      if (!parsed.success || (projectId && !z.string().uuid().safeParse(projectId).success)) {
        throw new UserError("Ordem inválida.");
      }
      check(await supabase.rpc("reorder_tasks", { p_project: projectId, p_ids: parsed.data }));
    },
  );
}

export async function setTaskDone(id: string, done: boolean) {
  return runAction(async ({ supabase }) => {
    const task = check(await supabase.from("tasks").select("*").eq("id", id).single()) as {
      status: string;
      recurrence: unknown;
      due_date: string | null;
    } & Record<string, unknown>;
    check(
      await supabase
        .from("tasks")
        .update({ status: done ? "done" : "todo", completed_at: done ? new Date().toISOString() : null })
        .eq("id", id),
    );
    const rec = parseRecurrence(task.recurrence);
    if (done && rec && task.status !== "done") {
      // cria a próxima ocorrência (o histórico da atual é preservado)
      const next = nextOccurrence(rec, (task.due_date as string) ?? new Date().toISOString().slice(0, 10));
      const { id: _old, created_at: _c, updated_at: _u, completed_at: _d, focus_on: _f, ...rest } = task;
      void _old; void _c; void _u; void _d; void _f;
      check(await supabase.from("tasks").insert({ ...rest, status: "todo", due_date: next, spent_min: 0 }));
      return { ok: true, message: "Concluída · próxima em " + next.split("-").reverse().slice(0, 2).join("/") };
    }
  });
}

export async function setTaskFocus(id: string, on: boolean) {
  return runAction(async ({ supabase, today }) => {
    if (on) {
      const { count } = await supabase
        .from("tasks")
        .select("id", { count: "exact", head: true })
        .eq("focus_on", today)
        .neq("status", "done");
      if ((count ?? 0) >= 3) throw new UserError("Já há 3 prioridades hoje. Conclua ou remova uma antes.");
    }
    check(await supabase.from("tasks").update({ focus_on: on ? today : null }).eq("id", id));
  });
}

export async function rescheduleTask(id: string, target: "today" | "tomorrow" | "next_week" | "none") {
  return runAction(async ({ supabase, today }) => {
    const due = target === "today" ? today : target === "tomorrow" ? addDays(today, 1) : target === "next_week" ? addDays(startOfWeek(today), 7) : null;
    check(await supabase.from("tasks").update({ due_date: due }).eq("id", id));
  });
}

export async function cancelTask(id: string) {
  return runAction(async ({ supabase }) => {
    check(await supabase.from("tasks").update({ status: "canceled", archived_at: new Date().toISOString() }).eq("id", id));
    return { ok: true, message: "Tarefa cancelada" };
  });
}

/** Retomada: trata todas as tarefas atrasadas de uma vez. */
export async function handleOverdue(mode: "today" | "next_week" | "no_date" | "archive") {
  return runAction(async ({ supabase, today }) => {
    const base = supabase.from("tasks");
    let patch: Record<string, unknown>;
    if (mode === "today") patch = { due_date: today };
    else if (mode === "next_week") patch = { due_date: addDays(startOfWeek(today), 7) };
    else if (mode === "no_date") patch = { due_date: null };
    else patch = { status: "canceled", archived_at: new Date().toISOString() };
    const res = check(
      await base.update(patch).lt("due_date", today).in("status", ["todo", "doing"]).is("archived_at", null).select("id"),
    ) as { id: string }[];
    return { ok: true, message: `${res.length} tarefa(s) atualizada(s)` };
  });
}

export async function markSeen() {
  return runAction(
    async ({ supabase, userId, today }) => {
      check(await supabase.from("profiles").update({ last_seen_on: today }).eq("id", userId));
    },
    { revalidate: false },
  );
}

// ---------------------------------------------------------------------------
// Objetivos, marcos e progresso
// ---------------------------------------------------------------------------
const goalSchema = z.object({
  id: f.optId(),
  title: f.text("Nome", 200),
  description: f.optText(),
  why: f.optText(),
  area_id: f.optId(),
  start_date: f.optDate(),
  due_date: f.optDate(),
  metric: f.optText(120),
  unit: f.optText(20),
  start_value: f.optNum(-1e12, 1e12),
  target_value: f.optNum(-1e12, 1e12),
  priority: f.priority(),
});

export async function saveGoal(_: Prev, fd: FormData) {
  return runAction(async ({ supabase, today }) => {
    const d = parseForm(goalSchema, fd);
    const { id, ...row } = d;
    if (id) {
      check(await supabase.from("goals").update(row).eq("id", id));
      return { ok: true, message: "Objetivo atualizado" };
    }
    const created = check(
      await supabase
        .from("goals")
        .insert({ ...row, start_date: row.start_date ?? today, current_value: row.start_value })
        .select("id")
        .single(),
    ) as { id: string };
    return { ok: true, message: "Objetivo criado", id: created.id };
  });
}

export async function setGoalStatus(id: string, status: "active" | "paused" | "done" | "dropped") {
  return runAction(async ({ supabase }) => {
    check(await supabase.from("goals").update({ status }).eq("id", id));
  });
}

export async function archiveGoal(id: string) {
  return runAction(async ({ supabase }) => {
    check(await supabase.from("goals").update({ archived_at: new Date().toISOString() }).eq("id", id));
  });
}

export async function logGoalProgress(_: Prev, fd: FormData) {
  return runAction(async ({ supabase, today }) => {
    const d = parseForm(
      z.object({ goal_id: f.id(), value: f.num("Valor", -1e12, 1e12), note: f.optText(500), logged_on: f.optDate() }),
      fd,
    );
    check(await supabase.from("goal_progress_logs").insert({ ...d, logged_on: d.logged_on ?? today }));
    check(await supabase.from("goals").update({ current_value: d.value }).eq("id", d.goal_id));
    return { ok: true, message: "Progresso registrado" };
  });
}

export async function addMilestone(_: Prev, fd: FormData) {
  return runAction(async ({ supabase }) => {
    const d = parseForm(z.object({ goal_id: f.id(), title: f.text("Marco"), due_date: f.optDate() }), fd);
    check(await supabase.from("goal_milestones").insert(d));
    return { ok: true, message: "Marco adicionado" };
  });
}

export async function toggleMilestone(id: string, done: boolean) {
  return runAction(async ({ supabase }) => {
    check(await supabase.from("goal_milestones").update({ done_at: done ? new Date().toISOString() : null }).eq("id", id));
  });
}

export async function deleteMilestone(id: string) {
  return runAction(async ({ supabase }) => {
    check(await supabase.from("goal_milestones").delete().eq("id", id));
  });
}

// ---------------------------------------------------------------------------
// Projetos
// ---------------------------------------------------------------------------
const projectSchema = z.object({
  id: f.optId(),
  title: f.text("Nome", 200),
  description: f.optText(),
  goal_id: f.optId(),
  area_id: f.optId(),
  context_id: f.optId(),
  due_date: f.optDate(),
});

export async function saveProject(_: Prev, fd: FormData) {
  return runAction(async ({ supabase }) => {
    const { id, ...row } = parseForm(projectSchema, fd);
    if (id) {
      check(await supabase.from("projects").update(row).eq("id", id));
      return { ok: true, message: "Projeto atualizado" };
    }
    const created = check(await supabase.from("projects").insert(row).select("id").single()) as { id: string };
    return { ok: true, message: "Projeto criado", id: created.id };
  });
}

/** Salva a ordem dos grupos (projetos). */
export async function reorderProjects(ids: string[]) {
  return runAction(async ({ supabase }) => {
    const parsed = z.array(z.string().uuid()).max(500).safeParse(ids);
    if (!parsed.success) throw new UserError("Ordem inválida.");
    check(await supabase.rpc("reorder_projects", { p_ids: parsed.data }));
  });
}

/** Renomeia um grupo (projeto). */
export async function renameProject(id: string, title: string) {
  return runAction(async ({ supabase }) => {
    const t = title.trim();
    if (!z.string().uuid().safeParse(id).success) throw new UserError("Grupo inválido.");
    if (!t || t.length > 200) throw new UserError("Informe um nome com até 200 caracteres.");
    check(await supabase.from("projects").update({ title: t }).eq("id", id));
    return { ok: true, message: "Grupo renomeado" };
  });
}

/**
 * Exclui um grupo. Com withTasks, apaga também as tarefas dele;
 * sem, as tarefas vão para "Sem grupo" (FK on delete set null).
 */
export async function deleteProject(id: string, withTasks: boolean) {
  return runAction(async ({ supabase }) => {
    if (!z.string().uuid().safeParse(id).success) throw new UserError("Grupo inválido.");
    if (withTasks) check(await supabase.from("tasks").delete().eq("project_id", id));
    check(await supabase.from("projects").delete().eq("id", id));
    return { ok: true, message: withTasks ? "Grupo e tarefas excluídos" : "Grupo excluído" };
  });
}

export async function setProjectStatus(id: string, status: "active" | "paused" | "done" | "dropped") {
  return runAction(async ({ supabase }) => {
    check(await supabase.from("projects").update({ status }).eq("id", id));
  });
}

// ---------------------------------------------------------------------------
// Calendário
// ---------------------------------------------------------------------------
const eventSchema = z.object({
  id: f.optId(),
  title: f.text("Título"),
  kind: z.enum(["event", "appointment", "trip", "holiday", "party", "exam", "deadline", "milestone"]),
  start_date: f.date("Data"),
  end_date: f.optDate(),
  start_time: f.optTime(),
  end_time: f.optTime(),
  location: f.optText(200),
  notes: f.optText(),
  goal_id: f.optId(),
});

export async function saveEvent(_: Prev, fd: FormData) {
  return runAction(async ({ supabase }) => {
    const { id, ...d } = parseForm(eventSchema, fd);
    if (d.end_date && d.end_date < d.start_date) throw new UserError("A data final deve ser depois da inicial.");
    const row = { ...d, all_day: !d.start_time };
    if (id) check(await supabase.from("calendar_events").update(row).eq("id", id));
    else check(await supabase.from("calendar_events").insert(row));
    return { ok: true, message: id ? "Evento atualizado" : "Evento criado" };
  });
}

export async function deleteEvent(id: string) {
  return runAction(async ({ supabase }) => {
    check(await supabase.from("calendar_events").delete().eq("id", id));
    return { ok: true, message: "Evento removido" };
  });
}

// ---------------------------------------------------------------------------
// Caixa de entrada e notas
// ---------------------------------------------------------------------------
export async function captureInbox(_: Prev, fd: FormData) {
  return runAction(async ({ supabase }) => {
    const d = parseForm(z.object({ content: f.text("Texto", 2000) }), fd);
    check(await supabase.from("inbox_items").insert(d));
    return { ok: true, message: "Guardado na caixa de entrada" };
  });
}

export async function convertInbox(id: string, to: "task" | "goal" | "project" | "event" | "purchase" | "note" | "discarded") {
  return runAction(async ({ supabase, today }) => {
    const item = check(await supabase.from("inbox_items").select("content").eq("id", id).single()) as { content: string };
    const text = item.content.trim();
    const title = text.length > 190 ? text.slice(0, 187) + "…" : text;
    let createdId: string | null = null;
    const ins = async (table: string, row: Record<string, unknown>) =>
      ((check(await supabase.from(table).insert(row).select("id").single()) as { id: string }).id);
    if (to === "task") createdId = await ins("tasks", { title, notes: text !== title ? text : null });
    if (to === "goal") createdId = await ins("goals", { title, description: text !== title ? text : null, start_date: today });
    if (to === "project") createdId = await ins("projects", { title, description: text !== title ? text : null });
    if (to === "event") createdId = await ins("calendar_events", { title, start_date: today, kind: "event", notes: text !== title ? text : null });
    if (to === "purchase") createdId = await ins("planned_purchases", { name: title.slice(0, 150), notes: text !== title ? text : null });
    if (to === "note") createdId = await ins("notes", { title: null, body: text });
    check(
      await supabase
        .from("inbox_items")
        .update({ processed_at: new Date().toISOString(), converted_to: to, converted_id: createdId })
        .eq("id", id),
    );
    const labels = { task: "tarefa", goal: "objetivo", project: "projeto", event: "evento (hoje — ajuste a data)", purchase: "compra planejada", note: "nota", discarded: "" };
    return { ok: true, message: to === "discarded" ? "Descartado" : `Convertido em ${labels[to]}`, id: createdId ?? undefined };
  });
}

export async function saveNote(_: Prev, fd: FormData) {
  return runAction(async ({ supabase }) => {
    const d = parseForm(z.object({ id: f.optId(), title: f.optText(200), body: z.string().max(20000) }), fd);
    const { id, ...row } = d;
    if (id) check(await supabase.from("notes").update(row).eq("id", id));
    else check(await supabase.from("notes").insert(row));
    return { ok: true, message: "Nota salva" };
  });
}

export async function archiveNote(id: string) {
  return runAction(async ({ supabase }) => {
    check(await supabase.from("notes").update({ archived_at: new Date().toISOString() }).eq("id", id));
  });
}

// ---------------------------------------------------------------------------
// Compras e experiências planejadas
// ---------------------------------------------------------------------------
const purchaseSchema = z.object({
  id: f.optId(),
  name: f.text("Nome", 150),
  category: f.optText(60),
  estimated_cents: f.optMoney(),
  priority: f.priority(),
  desired_date: f.optDate(),
  occasion: f.optText(120),
  status: z.enum(["idea", "planned", "saving", "done", "canceled"]).default("idea"),
  financial_goal_id: f.optId(),
  notes: f.optText(),
});

export async function savePurchase(_: Prev, fd: FormData) {
  return runAction(async ({ supabase }) => {
    const { id, ...row } = parseForm(purchaseSchema, fd);
    if (id) check(await supabase.from("planned_purchases").update(row).eq("id", id));
    else check(await supabase.from("planned_purchases").insert(row));
    return { ok: true, message: id ? "Atualizado" : "Adicionado" };
  });
}

export async function setPurchaseStatus(id: string, status: "idea" | "planned" | "saving" | "done" | "canceled") {
  return runAction(async ({ supabase }) => {
    check(await supabase.from("planned_purchases").update({ status }).eq("id", id));
  });
}
