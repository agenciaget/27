import type { Metadata } from "next";
import Link from "next/link";
import { Dialog } from "@/components/ui/dialog";
import { Badge, Bar, Button, Empty, List, ListItem, Muted, PageHeader } from "@/components/ui/primitives";
import { relativeLabel } from "@/domain/dates";
import { ProjectForm } from "@/features/planning/forms";
import { STATUS_LABEL } from "@/features/planning/goal-utils";
import { getContext, rows } from "@/lib/session";
import type { Context, Goal, LifeArea, Project, Task } from "@/lib/types";

export const metadata: Metadata = { title: "Projetos" };

export default async function ProjetosPage({ searchParams }: { searchParams: Promise<{ todos?: string }> }) {
  const { todos } = await searchParams;
  const { supabase, today } = await getContext();
  let q = supabase.from("projects").select("*").is("archived_at", null).order("status").order("due_date", { nullsFirst: false });
  if (!todos) q = q.in("status", ["active", "paused"]);
  const [projects, tasks, goals, areas, contexts] = await Promise.all([
    q.then((r) => rows<Project>(r)),
    supabase.from("tasks").select("project_id,status").not("project_id", "is", null).is("archived_at", null).neq("status", "canceled").then((r) => rows<Pick<Task, "project_id" | "status">>(r)),
    supabase.from("goals").select("id,title").is("archived_at", null).then((r) => rows<Goal>(r)),
    supabase.from("life_areas").select("id,name").is("archived_at", null).order("position").then((r) => rows<LifeArea>(r)),
    supabase.from("contexts").select("id,name").is("archived_at", null).order("position").then((r) => rows<Context>(r)),
  ]);
  const goalName = new Map(goals.map((g) => [g.id, g.title]));
  const stats = (id: string) => {
    const list = tasks.filter((t) => t.project_id === id);
    return { total: list.length, done: list.filter((t) => t.status === "done").length };
  };

  return (
    <>
      <PageHeader
        title="Projetos"
        actions={
          <Dialog title="Novo projeto" trigger={<Button>Novo projeto</Button>}>
            <ProjectForm goals={goals} areas={areas} contexts={contexts} />
          </Dialog>
        }
      />
      <div className="mb-6 text-sm">
        <Link href={todos ? "/planejar/projetos" : "/planejar/projetos?todos=1"} className="text-muted hover:text-fg">
          {todos ? "Mostrar só ativos" : "Mostrar concluídos"}
        </Link>
      </div>
      {projects.length ? (
        <List>
          {projects.map((p) => {
            const s = stats(p.id);
            return (
              <ListItem key={p.id}>
                <Link href={`/planejar/projetos/${p.id}`} className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span className="truncate font-medium">{p.title}</span>
                    {p.status !== "active" ? <Badge>{STATUS_LABEL[p.status]}</Badge> : null}
                  </div>
                  <div className="text-xs text-muted">
                    {[p.goal_id ? goalName.get(p.goal_id) : null, p.due_date ? `prazo ${relativeLabel(p.due_date, today)}` : null].filter(Boolean).join(" · ")}
                  </div>
                  {s.total ? (
                    <div className="mt-2 flex items-center gap-3">
                      <Bar value={s.done} max={s.total} className="flex-1" />
                      <Muted className="tabular text-xs">
                        {s.done}/{s.total}
                      </Muted>
                    </div>
                  ) : null}
                </Link>
              </ListItem>
            );
          })}
        </List>
      ) : (
        <Empty title="Nenhum projeto">Projetos agrupam tarefas e podem estar ligados a um objetivo.</Empty>
      )}
    </>
  );
}
