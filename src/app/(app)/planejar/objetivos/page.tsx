import type { Metadata } from "next";
import Link from "next/link";
import { Dialog } from "@/components/ui/dialog";
import { Badge, Bar, Button, Empty, List, ListItem, Muted, PageHeader, Section } from "@/components/ui/primitives";
import { relativeLabel } from "@/domain/dates";
import { GoalForm } from "@/features/planning/forms";
import { goalProgress, STATUS_LABEL } from "@/features/planning/goal-utils";
import { getContext, rows } from "@/lib/session";
import type { Goal, LifeArea } from "@/lib/types";

export const metadata: Metadata = { title: "Objetivos" };

export default async function ObjetivosPage({ searchParams }: { searchParams: Promise<{ todos?: string }> }) {
  const { todos } = await searchParams;
  const { supabase, today } = await getContext();
  let q = supabase.from("goals").select("*").is("archived_at", null).order("priority").order("due_date", { nullsFirst: false });
  if (!todos) q = q.in("status", ["active", "paused"]);
  const [goals, areas] = await Promise.all([
    q.then((r) => rows<Goal>(r)),
    supabase.from("life_areas").select("id,name").is("archived_at", null).order("position").then((r) => rows<LifeArea>(r)),
  ]);
  const byArea = new Map<string | null, Goal[]>();
  for (const g of goals) byArea.set(g.area_id, [...(byArea.get(g.area_id) ?? []), g]);
  const ordered: [string, Goal[]][] = [
    ...areas.filter((a) => byArea.has(a.id)).map((a) => [a.name, byArea.get(a.id)!] as [string, Goal[]]),
    ...(byArea.has(null) ? [["Sem área", byArea.get(null)!] as [string, Goal[]]] : []),
  ];

  return (
    <>
      <PageHeader
        title="Objetivos"
        subtitle="Metas anuais conectadas a marcos, projetos e tarefas."
        actions={
          <Dialog title="Novo objetivo" trigger={<Button>Novo objetivo</Button>}>
            <GoalForm areas={areas} today={today} />
          </Dialog>
        }
      />
      <div className="mb-6 text-sm">
        <Link href={todos ? "/planejar/objetivos" : "/planejar/objetivos?todos=1"} className="text-muted hover:text-fg">
          {todos ? "Mostrar só ativos" : "Mostrar concluídos e abandonados"}
        </Link>
      </div>
      {goals.length === 0 ? (
        <Empty title="Nenhum objetivo ainda">
          Comece com poucos objetivos para 2027. Cada um pode ter um indicador, marcos e projetos ligados.
        </Empty>
      ) : (
        ordered.map(([area, list]) => (
          <Section key={area} title={area}>
            <List>
              {list.map((g) => {
                const p = goalProgress(g);
                return (
                  <ListItem key={g.id}>
                    <Link href={`/planejar/objetivos/${g.id}`} className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span className="truncate font-medium">{g.title}</span>
                        {g.status !== "active" ? <Badge>{STATUS_LABEL[g.status]}</Badge> : null}
                        {g.priority === 1 ? <Badge tone="warn">prioridade</Badge> : null}
                      </div>
                      {p !== null ? (
                        <div className="mt-2 flex items-center gap-3">
                          <Bar value={p} max={100} className="flex-1" />
                          <span className="tabular text-xs text-muted">{p}%</span>
                        </div>
                      ) : null}
                      {g.due_date ? <Muted className="text-xs">prazo: {relativeLabel(g.due_date, today)}</Muted> : null}
                    </Link>
                  </ListItem>
                );
              })}
            </List>
          </Section>
        ))
      )}
    </>
  );
}
