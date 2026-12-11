import type { Metadata } from "next";
import { ActionButton } from "@/components/ui/action-form";
import { Dialog } from "@/components/ui/dialog";
import { Badge, Button, Empty, List, ListItem, Muted, PageHeader, Section } from "@/components/ui/primitives";
import { formatShort } from "@/domain/dates";
import { formatCents } from "@/domain/money";
import { generateRecurring, setRuleActive } from "@/features/finance/actions";
import { FREQ_LABEL } from "@/features/finance/labels";
import { RecurringRuleForm } from "@/features/finance/more-forms";
import { loadFormData } from "@/lib/finance-data";
import { getContext, rows } from "@/lib/session";
import type { RecurringRule, Transaction } from "@/lib/types";

export const metadata: Metadata = { title: "Recorrências" };

export default async function RecorrenciasPage() {
  const { supabase, today } = await getContext();
  const [form, rules, upcoming] = await Promise.all([
    loadFormData(supabase),
    supabase.from("recurring_rules").select("*").order("active", { ascending: false }).order("description").then((r) => rows<RecurringRule>(r)),
    supabase.from("transactions").select("recurring_rule_id,occurred_on").eq("status", "planned").not("recurring_rule_id", "is", null).gte("occurred_on", today).order("occurred_on").then((r) => rows<Pick<Transaction, "recurring_rule_id" | "occurred_on">>(r)),
  ]);
  const accMap = new Map(form.accounts.map((a) => [a.id, a.name]));
  const catMap = new Map(form.categories.map((c) => [c.id, c.name]));
  const monthlyOut = rules
    .filter((r) => r.active && r.kind === "expense")
    .reduce((a, r) => a + (r.frequency === "monthly" ? Number(r.amount_cents) : r.frequency === "weekly" ? Math.round((Number(r.amount_cents) * 52) / 12) : Math.round(Number(r.amount_cents) / 12)), 0);

  return (
    <>
      <PageHeader
        title="Recorrências"
        subtitle={monthlyOut ? `Despesas fixas ≈ ${formatCents(monthlyOut)} por mês` : "Contas fixas, assinaturas e receitas recorrentes."}
        actions={
          <>
            <ActionButton action={generateRecurring} variant="outline" size="sm">
              Gerar previstos
            </ActionButton>
            <Dialog title="Nova recorrência" trigger={<Button size="sm">Nova</Button>}>
              <RecurringRuleForm accounts={form.accounts} categories={form.categories} today={today} />
            </Dialog>
          </>
        }
      />
      {rules.length ? (
        <Section>
          <List>
            {rules.map((r) => {
              const next = upcoming.find((u) => u.recurring_rule_id === r.id);
              return (
                <ListItem key={r.id} className={r.active ? undefined : "opacity-60"}>
                  <div className="min-w-0 flex-1">
                    <div className="truncate">{r.description}</div>
                    <Muted className="text-xs">
                      {FREQ_LABEL[r.frequency]} · {accMap.get(r.account_id) ?? "conta arquivada"}
                      {r.category_id ? ` · ${catMap.get(r.category_id) ?? ""}` : ""}
                      {r.active && next ? ` · próximo ${formatShort(next.occurred_on)}` : ""}
                      {r.end_date ? ` · até ${formatShort(r.end_date, true)}` : ""}
                    </Muted>
                  </div>
                  {!r.active ? <Badge>Pausada</Badge> : null}
                  <span className={`tabular ${r.kind === "income" ? "text-accent" : ""}`}>
                    {r.kind === "income" ? "+" : "−"}
                    {formatCents(Number(r.amount_cents))}
                  </span>
                  <Dialog title="Editar recorrência" trigger={<Button variant="ghost" size="sm">Editar</Button>}>
                    <RecurringRuleForm rule={r} accounts={form.accounts} categories={form.categories} today={today} />
                  </Dialog>
                  <ActionButton action={setRuleActive.bind(null, r.id, !r.active)} success={r.active ? "Recorrência pausada" : "Recorrência retomada"}>
                    {r.active ? "Pausar" : "Retomar"}
                  </ActionButton>
                </ListItem>
              );
            })}
          </List>
          <p className="mt-3 text-xs text-faint">
            Lançamentos previstos não entram nos totais até serem confirmados em Lançamentos. Pausar remove os previstos futuros.
          </p>
        </Section>
      ) : (
        <Empty title="Nenhuma recorrência">Cadastre aluguel, academia, assinaturas e salário para ver o mês com antecedência.</Empty>
      )}
    </>
  );
}
