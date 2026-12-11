import type { Metadata } from "next";
import { ActionButton } from "@/components/ui/action-form";
import { Dialog } from "@/components/ui/dialog";
import { Badge, Button, Empty, List, ListItem, Muted, PageHeader, Section } from "@/components/ui/primitives";
import { relativeLabel } from "@/domain/dates";
import { formatCents } from "@/domain/money";
import { setPurchaseStatus } from "@/features/planning/actions";
import { PurchaseForm } from "@/features/planning/purchase-form";
import { getContext, rows } from "@/lib/session";
import type { FinancialGoal, PlannedPurchase } from "@/lib/types";

export const metadata: Metadata = { title: "Compras e experiências" };

const STATUS: Record<PlannedPurchase["status"], string> = {
  idea: "Ideias",
  planned: "Planejado",
  saving: "Economizando",
  done: "Comprado / realizado",
  canceled: "Cancelado",
};
const NEXT: Partial<Record<PlannedPurchase["status"], PlannedPurchase["status"]>> = { idea: "planned", planned: "saving", saving: "done" };

export default async function ComprasPage() {
  const { supabase, today } = await getContext();
  const [items, goals] = await Promise.all([
    supabase.from("planned_purchases").select("*").order("priority").order("desired_date", { nullsFirst: false }).then((r) => rows<PlannedPurchase>(r)),
    supabase.from("financial_goals").select("id,name").eq("status", "active").then((r) => rows<FinancialGoal>(r)),
  ]);
  const order: PlannedPurchase["status"][] = ["saving", "planned", "idea", "done", "canceled"];
  const total = items.filter((i) => ["planned", "saving"].includes(i.status)).reduce((s, i) => s + Number(i.estimated_cents ?? 0), 0);

  return (
    <>
      <PageHeader
        title="Compras e experiências"
        subtitle={total ? `${formatCents(total)} em itens planejados` : "Eletrônicos, viagens, shows, cursos…"}
        actions={
          <Dialog title="Novo item" trigger={<Button>Adicionar</Button>}>
            <PurchaseForm goals={goals} />
          </Dialog>
        }
      />
      {items.length === 0 ? (
        <Empty title="Nada planejado ainda">Registre compras e experiências futuras com valor estimado e ocasião.</Empty>
      ) : (
        order
          .filter((s) => items.some((i) => i.status === s))
          .map((s) => (
            <Section key={s} title={STATUS[s]}>
              <List>
                {items
                  .filter((i) => i.status === s)
                  .map((i) => (
                    <ListItem key={i.id}>
                      <Dialog
                        title="Editar"
                        trigger={
                          <button className="min-w-0 flex-1 text-left">
                            <div className="flex items-center gap-2">
                              <span className="truncate">{i.name}</span>
                              {i.priority === 1 ? <Badge tone="warn">prioridade</Badge> : null}
                            </div>
                            <Muted className="text-xs">
                              {[i.category, i.occasion, i.desired_date ? relativeLabel(i.desired_date, today) : null].filter(Boolean).join(" · ")}
                            </Muted>
                          </button>
                        }
                      >
                        <PurchaseForm item={i} goals={goals} />
                      </Dialog>
                      <span className="tabular shrink-0 text-sm">{i.estimated_cents ? formatCents(Number(i.estimated_cents)) : ""}</span>
                      {NEXT[i.status] ? (
                        <ActionButton action={setPurchaseStatus.bind(null, i.id, NEXT[i.status]!)} variant="outline">
                          {STATUS[NEXT[i.status]!].split(" ")[0]}
                        </ActionButton>
                      ) : null}
                    </ListItem>
                  ))}
              </List>
            </Section>
          ))
      )}
    </>
  );
}
