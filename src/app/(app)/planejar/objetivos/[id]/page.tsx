import { Check, Circle, Trash2 } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ActionButton, ActionForm, SubmitButton } from "@/components/ui/action-form";
import { LineChart } from "@/components/ui/charts";
import { Dialog } from "@/components/ui/dialog";
import { Badge, Bar, Button, Field, Input, List, ListItem, Muted, PageHeader, Row, Section, Stat } from "@/components/ui/primitives";
import { formatShort, relativeLabel } from "@/domain/dates";
import { addMilestone, archiveGoal, deleteMilestone, logGoalProgress, setGoalStatus, toggleMilestone } from "@/features/planning/actions";
import { GoalForm, ProjectForm, TaskForm } from "@/features/planning/forms";
import { goalProgress, STATUS_LABEL } from "@/features/planning/goal-utils";
import { TaskRow } from "@/features/planning/task-row";
import { getContext, one, rows } from "@/lib/session";
import type { Context, Goal, GoalMilestone, GoalProgressLog, LifeArea, Project, Task } from "@/lib/types";

export const metadata: Metadata = { title: "Objetivo" };

export default async function GoalPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { supabase, today } = await getContext();
  const goal = one<Goal>(await supabase.from("goals").select("*").eq("id", id).maybeSingle());
  if (!goal) notFound();
  const [logs, milestones, projects, tasks, areas, contexts, allGoals] = await Promise.all([
    supabase.from("goal_progress_logs").select("*").eq("goal_id", id).order("logged_on").order("created_at").then((r) => rows<GoalProgressLog>(r)),
    supabase.from("goal_milestones").select("*").eq("goal_id", id).order("due_date", { nullsFirst: false }).order("position").then((r) => rows<GoalMilestone>(r)),
    supabase.from("projects").select("*").eq("goal_id", id).is("archived_at", null).order("created_at").then((r) => rows<Project>(r)),
    supabase.from("tasks").select("*").eq("goal_id", id).in("status", ["todo", "doing"]).is("archived_at", null).order("due_date", { nullsFirst: false }).then((r) => rows<Task>(r)),
    supabase.from("life_areas").select("id,name").is("archived_at", null).order("position").then((r) => rows<LifeArea>(r)),
    supabase.from("contexts").select("id,name").is("archived_at", null).order("position").then((r) => rows<Context>(r)),
    supabase.from("goals").select("id,title").is("archived_at", null).then((r) => rows<Goal>(r)),
  ]);
  const p = goalProgress(goal);
  const area = areas.find((a) => a.id === goal.area_id);
  const series = [
    ...(goal.start_value !== null && goal.start_date ? [{ x: goal.start_date, y: Number(goal.start_value), label: formatShort(goal.start_date) }] : []),
    ...logs.map((l) => ({ x: l.logged_on, y: Number(l.value), label: formatShort(l.logged_on) })),
  ];

  return (
    <>
      <PageHeader
        title={goal.title}
        subtitle={[area?.name, goal.due_date ? `prazo ${relativeLabel(goal.due_date, today)}` : null].filter(Boolean).join(" · ")}
        actions={
          <Dialog title="Editar objetivo" trigger={<Button variant="outline" size="sm">Editar</Button>}>
            <GoalForm goal={goal} areas={areas} today={today} />
          </Dialog>
        }
      />
      <div className="mb-6 flex flex-wrap items-center gap-2">
        <Badge tone={goal.status === "active" ? "ok" : "neutral"}>{STATUS_LABEL[goal.status]}</Badge>
        {goal.status !== "active" ? <ActionButton action={setGoalStatus.bind(null, id, "active")}>Reativar</ActionButton> : null}
        {goal.status === "active" ? <ActionButton action={setGoalStatus.bind(null, id, "paused")}>Pausar</ActionButton> : null}
        {goal.status !== "done" ? <ActionButton action={setGoalStatus.bind(null, id, "done")} success="Objetivo concluído!">Concluir</ActionButton> : null}
        {goal.status !== "dropped" ? <ActionButton action={setGoalStatus.bind(null, id, "dropped")} confirm="Marcar como abandonado? O histórico é mantido.">Abandonar</ActionButton> : null}
      </div>

      {goal.why ? (
        <Section title="Por que importa">
          <p className="whitespace-pre-line text-[15px] leading-relaxed">{goal.why}</p>
        </Section>
      ) : null}

      {goal.target_value !== null ? (
        <Section title="Progresso">
          <div className="rounded-2xl border border-line bg-surface p-5">
            <div className="mb-4 grid grid-cols-3 gap-4">
              <Stat label="Início" value={`${goal.start_value ?? "—"} ${goal.unit ?? ""}`} />
              <Stat label="Atual" value={`${goal.current_value ?? "—"} ${goal.unit ?? ""}`} />
              <Stat label="Meta" value={`${goal.target_value} ${goal.unit ?? ""}`} />
            </div>
            {p !== null ? <Bar value={p} max={100} /> : null}
            {series.length >= 2 ? <LineChart className="mt-4" points={series} label={`Evolução de ${goal.metric ?? goal.title}`} /> : null}
            <ActionForm action={logGoalProgress} className="mt-4">
              <input type="hidden" name="goal_id" value={goal.id} />
              <Row>
                <Field label={`Valor atual${goal.unit ? ` (${goal.unit})` : ""}`}>
                  <Input name="value" inputMode="decimal" required />
                </Field>
                <Field label="Data">
                  <Input name="logged_on" type="date" defaultValue={today} />
                </Field>
              </Row>
              <Field label="Nota">
                <Input name="note" placeholder="Opcional" />
              </Field>
              <SubmitButton size="md" variant="secondary">Registrar progresso</SubmitButton>
            </ActionForm>
          </div>
        </Section>
      ) : null}

      <Section title="Marcos">
        <List className="mb-3">
          {milestones.map((m) => (
            <ListItem key={m.id}>
              <ActionButton action={toggleMilestone.bind(null, m.id, !m.done_at)} size="icon" title={m.done_at ? "Reabrir" : "Concluir"}>
                {m.done_at ? <Check size={18} className="text-accent" /> : <Circle size={18} />}
              </ActionButton>
              <div className="min-w-0 flex-1">
                <div className={m.done_at ? "text-muted line-through" : ""}>{m.title}</div>
                {m.due_date ? <Muted className="text-xs">{relativeLabel(m.due_date, today)}</Muted> : null}
              </div>
              <ActionButton action={deleteMilestone.bind(null, m.id)} size="icon" confirm="Remover marco?" title="Remover">
                <Trash2 size={16} />
              </ActionButton>
            </ListItem>
          ))}
          {!milestones.length ? (
            <ListItem>
              <Muted>Divida o objetivo em marcos intermediários (por exemplo, mensais).</Muted>
            </ListItem>
          ) : null}
        </List>
        <ActionForm action={addMilestone} className="flex-row items-end gap-2">
          <input type="hidden" name="goal_id" value={goal.id} />
          <Field label="Novo marco" className="flex-1">
            <Input name="title" required />
          </Field>
          <Field label="Data" className="w-40">
            <Input name="due_date" type="date" />
          </Field>
          <SubmitButton size="md" variant="secondary">Adicionar</SubmitButton>
        </ActionForm>
      </Section>

      <Section
        title="Projetos"
        action={
          <Dialog title="Novo projeto" trigger={<button className="text-sm text-accent">+ Projeto</button>}>
            <ProjectForm goals={allGoals} areas={areas} contexts={contexts} defaultGoal={goal.id} />
          </Dialog>
        }
      >
        {projects.length ? (
          <List>
            {projects.map((pr) => (
              <ListItem key={pr.id}>
                <Link href={`/planejar/projetos/${pr.id}`} className="flex-1">
                  {pr.title}
                </Link>
                <Badge>{STATUS_LABEL[pr.status]}</Badge>
              </ListItem>
            ))}
          </List>
        ) : (
          <Muted>Nenhum projeto ligado.</Muted>
        )}
      </Section>

      <Section
        title="Tarefas"
        action={
          <Dialog title="Nova tarefa" trigger={<button className="text-sm text-accent">+ Tarefa</button>}>
            <TaskForm today={today} compact defaultGoal={goal.id} defaultDue={null} />
          </Dialog>
        }
      >
        {tasks.length ? (
          <List>
            {tasks.map((t) => (
              <TaskRow key={t.id} task={t} today={today} />
            ))}
          </List>
        ) : (
          <Muted>Nenhuma tarefa em aberto.</Muted>
        )}
      </Section>

      {goal.description ? (
        <Section title="Descrição">
          <p className="whitespace-pre-line text-sm text-muted">{goal.description}</p>
        </Section>
      ) : null}

      <div className="mt-10 border-t border-line pt-6">
        <ActionButton action={archiveGoal.bind(null, goal.id)} confirm="Arquivar este objetivo? Ele deixa de aparecer nas listas, mas o histórico é mantido." variant="danger">
          Arquivar objetivo
        </ActionButton>
      </div>
    </>
  );
}
