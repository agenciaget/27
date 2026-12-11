import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ActionButton } from "@/components/ui/action-form";
import { Dialog } from "@/components/ui/dialog";
import { Badge, Button, Empty, List, PageHeader, Section } from "@/components/ui/primitives";
import { relativeLabel } from "@/domain/dates";
import { setProjectStatus } from "@/features/planning/actions";
import { ProjectForm, TaskForm } from "@/features/planning/forms";
import { STATUS_LABEL } from "@/features/planning/goal-utils";
import { TaskRow } from "@/features/planning/task-row";
import { getContext, one, rows } from "@/lib/session";
import type { Context, Goal, LifeArea, Project, Task } from "@/lib/types";

export const metadata: Metadata = { title: "Projeto" };

export default async function ProjectPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { supabase, today } = await getContext();
  const project = one<Project>(await supabase.from("projects").select("*").eq("id", id).maybeSingle());
  if (!project) notFound();
  const [tasks, goals, areas, contexts] = await Promise.all([
    supabase.from("tasks").select("*").eq("project_id", id).is("archived_at", null).neq("status", "canceled").order("status", { ascending: false }).order("due_date", { nullsFirst: false }).then((r) => rows<Task>(r)),
    supabase.from("goals").select("id,title").is("archived_at", null).then((r) => rows<Goal>(r)),
    supabase.from("life_areas").select("id,name").is("archived_at", null).order("position").then((r) => rows<LifeArea>(r)),
    supabase.from("contexts").select("id,name").is("archived_at", null).order("position").then((r) => rows<Context>(r)),
  ]);
  const goal = goals.find((g) => g.id === project.goal_id);
  const open = tasks.filter((t) => t.status !== "done");
  const done = tasks.filter((t) => t.status === "done");

  return (
    <>
      <PageHeader
        title={project.title}
        subtitle={
          <>
            {goal ? <Link href={`/planejar/objetivos/${goal.id}`} className="hover:text-fg">{goal.title}</Link> : null}
            {goal && project.due_date ? " · " : null}
            {project.due_date ? `prazo ${relativeLabel(project.due_date, today)}` : null}
          </>
        }
        actions={
          <Dialog title="Editar projeto" trigger={<Button variant="outline" size="sm">Editar</Button>}>
            <ProjectForm project={project} goals={goals} areas={areas} contexts={contexts} />
          </Dialog>
        }
      />
      <div className="mb-6 flex flex-wrap items-center gap-2">
        <Badge tone={project.status === "active" ? "ok" : "neutral"}>{STATUS_LABEL[project.status]}</Badge>
        {project.status !== "active" ? <ActionButton action={setProjectStatus.bind(null, id, "active")}>Reativar</ActionButton> : null}
        {project.status === "active" ? <ActionButton action={setProjectStatus.bind(null, id, "paused")}>Pausar</ActionButton> : null}
        {project.status !== "done" ? <ActionButton action={setProjectStatus.bind(null, id, "done")} success="Projeto concluído!">Concluir</ActionButton> : null}
      </div>
      {project.description ? <p className="mb-8 whitespace-pre-line text-sm text-muted">{project.description}</p> : null}
      <Section
        title={`Tarefas em aberto (${open.length})`}
        action={
          <Dialog title="Nova tarefa" trigger={<button className="text-sm text-accent">+ Tarefa</button>}>
            <TaskForm today={today} compact defaultProject={project.id} defaultDue={null} />
          </Dialog>
        }
      >
        {open.length ? (
          <List>
            {open.map((t) => (
              <TaskRow key={t.id} task={t} today={today} />
            ))}
          </List>
        ) : (
          <Empty title="Nenhuma tarefa em aberto" />
        )}
      </Section>
      {done.length ? (
        <Section title={`Concluídas (${done.length})`}>
          <List>
            {done.map((t) => (
              <TaskRow key={t.id} task={t} today={today} showFocus={false} />
            ))}
          </List>
        </Section>
      ) : null}
    </>
  );
}
