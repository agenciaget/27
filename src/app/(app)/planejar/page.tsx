import type { Metadata } from "next";
import Link from "next/link";
import { Dialog } from "@/components/ui/dialog";
import { Button, Empty, List, PageHeader, Section } from "@/components/ui/primitives";
import { addDays, formatShort, startOfWeek, weekdayName } from "@/domain/dates";
import { TaskForm } from "@/features/planning/forms";
import { GroupedTasks } from "@/features/planning/grouped-tasks";
import { TaskRow } from "@/features/planning/task-row";
import { getContext, rows } from "@/lib/session";
import type { Context, Goal, Project, Task } from "@/lib/types";

export const metadata: Metadata = { title: "Planejar" };

export default async function PlanejarPage({ searchParams }: { searchParams: Promise<{ ver?: string; contexto?: string }> }) {
  const { ver, contexto } = await searchParams;
  const { supabase, today } = await getContext();
  let q = supabase.from("tasks").select("*").is("archived_at", null).order("due_date", { nullsFirst: false }).order("priority").order("created_at");
  q = ver === "concluidas" ? q.eq("status", "done").order("completed_at", { ascending: false }).limit(60) : q.in("status", ["todo", "doing"]);
  if (contexto) q = q.eq("context_id", contexto);
  const [tasks, projects, goals, contexts] = await Promise.all([
    q.then((r) => rows<Task>(r)),
    supabase.from("projects").select("*").eq("status", "active").is("archived_at", null).order("title").then((r) =>
      // ordem manual (position) quando existir; senão, alfabética
      rows<Pick<Project, "id" | "title"> & { position?: number }>(r).sort((x, y) => (x.position ?? 0) - (y.position ?? 0)),
    ),
    supabase.from("goals").select("id,title").eq("status", "active").is("archived_at", null).order("title").then((r) => rows<Pick<Goal, "id" | "title">>(r)),
    supabase.from("contexts").select("id,name").is("archived_at", null).order("position").then((r) => rows<Pick<Context, "id" | "name">>(r)),
  ]);
  const projectName = new Map(projects.map((p) => [p.id, p.title]));
  const opts = { projects, goals, contexts };
  // Visualização padrão: lista simples agrupada por projeto (cliente, faculdade...).
  const byGroup = !ver && !contexto;
  const ordered = byGroup ? [...tasks].sort((a, b) => (a.position ?? 0) - (b.position ?? 0)) : tasks;
  const taskGroups = byGroup
    ? [
        ...projects.map((p) => ({ id: p.id, title: p.title, tasks: ordered.filter((t) => t.project_id === p.id) })),
        ...(tasks.some((t) => !t.project_id || !projectName.has(t.project_id))
          ? [{ id: null, title: "Sem grupo", tasks: ordered.filter((t) => !t.project_id || !projectName.has(t.project_id)) }]
          : []),
      ]
    : [];

  const groups: { title: string; items: Task[] }[] = [];
  if (ver === "concluidas") {
    groups.push({ title: "Concluídas recentemente", items: tasks });
  } else {
    const weekEnd = addDays(startOfWeek(today), 6);
    groups.push({ title: "Atrasadas", items: tasks.filter((t) => t.due_date && t.due_date < today) });
    groups.push({ title: "Hoje", items: tasks.filter((t) => t.due_date === today) });
    // próximos dias desta semana, um grupo por dia
    for (let d = addDays(today, 1); d <= weekEnd; d = addDays(d, 1)) {
      groups.push({ title: `${weekdayName(d)} · ${formatShort(d)}`, items: tasks.filter((t) => t.due_date === d) });
    }
    groups.push({ title: "Próxima semana", items: tasks.filter((t) => t.due_date && t.due_date > weekEnd && t.due_date <= addDays(weekEnd, 7)) });
    groups.push({ title: "Mais adiante", items: tasks.filter((t) => t.due_date && t.due_date > addDays(weekEnd, 7)) });
    groups.push({ title: "Sem data", items: tasks.filter((t) => !t.due_date) });
  }

  return (
    <>
      <PageHeader
        title="Tarefas"
        subtitle={`${tasks.length} ${ver === "concluidas" ? "concluídas" : "em aberto"}`}
        actions={
          <Dialog title="Nova tarefa" trigger={<Button>Nova tarefa</Button>}>
            <TaskForm today={today} {...opts} />
          </Dialog>
        }
      />
      <div className="mb-6 flex flex-wrap gap-2 text-sm">
        <Link href="/planejar" className={byGroup ? "font-medium" : "text-muted"}>Por grupo</Link>
        <span className="text-faint">·</span>
        <Link href="/planejar?ver=data" className={ver === "data" ? "font-medium" : "text-muted"}>Por data</Link>
        <span className="text-faint">·</span>
        <Link href="/planejar?ver=concluidas" className={ver === "concluidas" ? "font-medium" : "text-muted"}>Concluídas</Link>
        {contexts.map((c) => (
          <span key={c.id} className="contents">
            <span className="text-faint">·</span>
            <Link href={`/planejar?contexto=${c.id}`} className={contexto === c.id ? "font-medium" : "text-muted"}>{c.name}</Link>
          </span>
        ))}
      </div>
      {byGroup ? (
        <GroupedTasks groups={taskGroups} today={today} {...opts} />
      ) : tasks.length === 0 ? (
        <Empty title="Nada por aqui" action={
          <Dialog title="Nova tarefa" trigger={<Button variant="outline">Criar tarefa</Button>}>
            <TaskForm today={today} {...opts} />
          </Dialog>
        }>
          Tarefas com data aparecem agrupadas por dia. Use a caixa de entrada para capturar ideias sem organizar.
        </Empty>
      ) : (
        groups
          .filter((g) => g.items.length)
          .map((g) => (
            <Section key={g.title} title={g.title}>
              <List>
                {g.items.map((t) => (
                  <TaskRow key={t.id} task={t} today={today} projectName={t.project_id ? projectName.get(t.project_id) : null} {...opts} />
                ))}
              </List>
            </Section>
          ))
      )}
    </>
  );
}
