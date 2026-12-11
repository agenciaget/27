import type { Metadata } from "next";
import { ActionButton } from "@/components/ui/action-form";
import { Dialog } from "@/components/ui/dialog";
import { Badge, Bar, Button, Empty, List, ListItem, Muted, PageHeader, Section } from "@/components/ui/primitives";
import { diffDays, formatShort } from "@/domain/dates";
import { formatCents, percent } from "@/domain/money";
import { setFinancialGoalStatus } from "@/features/finance/actions";
import { ContributionForm, FinancialGoalForm } from "@/features/finance/more-forms";
import { loadFormData } from "@/lib/finance-data";
import { getContext, rows } from "@/lib/session";
import type { FinancialGoal, FinancialGoalContribution } from "@/lib/types";

export const metadata: Metadata = { title: "Metas financeiras" };

export default async function MetasFinanceirasPage() {
  const { supabase, today } = await getContext();
  const [form, goals, contribs] = await Promise.all([
    loadFormData(supabase),
    supabase.from("financial_goals").select("*").order("created_at").then((r) => rows<FinancialGoal>(r)),
    supabase.from("financial_goal_contributions").select("*").order("contributed_on", { ascending: false }).then((r) => rows<FinancialGoalContribution>(r)),
  ]);
  const saved = (id: string) => contribs.filter((c) => c.goal_id === id).reduce((a, c) => a + Number(c.amount_cents), 0);
  const active = goals.filter((g) => g.status === "active");
  const other = goals.filter((g) => g.status !== "active");

  return (
    <>
      <PageHeader
        title="Metas financeiras"
        subtitle="Reserva de emergência, viagens, compras planejadas."
        actions={
          <Dialog title="Nova meta" trigger={<Button size="sm">Nova meta</Button>}>
            <FinancialGoalForm accounts={form.accounts} />
          </Dialog>
        }
      />
      {active.length ? (
        <Section>
          <div className="flex flex-col gap-4">
            {active.map((g) => {
              const s = saved(g.id);
              const target = Number(g.target_cents);
              const remaining = Math.max(0, target - s);
              const daysLeft = g.due_date ? diffDays(today, g.due_date) : null;
              const monthsLeft = daysLeft != null && daysLeft > 0 ? Math.max(1, Math.ceil(daysLeft / 30)) : null;
              const recent = contribs.filter((c) => c.goal_id === g.id).slice(0, 3);
              return (
                <div key={g.id} className="rounded-2xl border border-line bg-surface p-5">
                  <div className="mb-2 flex items-start justify-between gap-3">
                    <div>
                      <div className="font-medium">{g.name}</div>
                      <Muted className="text-xs">
                        {formatCents(s)} de {formatCents(target)}
                        {g.due_date ? ` · até ${formatShort(g.due_date, true)}` : ""}
                      </Muted>
                    </div>
                    <span className="tabular text-lg font-semibold">{percent(s, target) ?? 0}%</span>
                  </div>
                  <Bar value={s} max={target} />
                  <p className="mt-2 text-xs text-muted">
                    {remaining === 0
                      ? "Meta atingida! Marque como concluída quando quiser."
                      : monthsLeft
                        ? `Faltam ${formatCents(remaining)} · cerca de ${formatCents(Math.ceil(remaining / monthsLeft))} por mês até o prazo.`
                        : daysLeft != null && daysLeft <= 0
                          ? `Prazo encerrado · faltam ${formatCents(remaining)}.`
                          : `Faltam ${formatCents(remaining)}.`}
                  </p>
                  {recent.length ? (
                    <Muted className="mt-1 block text-[11px]">
                      Últimos: {recent.map((c) => `${formatShort(c.contributed_on)} ${Number(c.amount_cents) < 0 ? "−" : "+"}${formatCents(Math.abs(Number(c.amount_cents)))}`).join(" · ")}
                    </Muted>
                  ) : null}
                  <div className="mt-3 flex flex-wrap gap-2">
                    <Dialog title={`Aporte · ${g.name}`} trigger={<Button size="sm">Aportar</Button>}>
                      <ContributionForm goalId={g.id} today={today} />
                    </Dialog>
                    <Dialog title="Editar meta" trigger={<Button size="sm" variant="ghost">Editar</Button>}>
                      <FinancialGoalForm goal={g} accounts={form.accounts} />
                    </Dialog>
                    <ActionButton action={setFinancialGoalStatus.bind(null, g.id, "done")} success="Meta concluída">
                      Concluir
                    </ActionButton>
                    <ActionButton action={setFinancialGoalStatus.bind(null, g.id, "dropped")} confirm="Abandonar esta meta?">
                      Abandonar
                    </ActionButton>
                  </div>
                </div>
              );
            })}
          </div>
        </Section>
      ) : (
        <Empty title="Nenhuma meta ativa">Defina um valor-alvo e, se quiser, um prazo. O app calcula quanto guardar por mês.</Empty>
      )}
      {other.length ? (
        <Section title="Concluídas e abandonadas">
          <List>
            {other.map((g) => (
              <ListItem key={g.id}>
                <span className="min-w-0 flex-1 truncate">{g.name}</span>
                <Badge tone={g.status === "done" ? "ok" : "neutral"}>{g.status === "done" ? "Concluída" : "Abandonada"}</Badge>
                <span className="tabular text-muted">{formatCents(saved(g.id))}</span>
                <ActionButton action={setFinancialGoalStatus.bind(null, g.id, "active")}>Reativar</ActionButton>
              </ListItem>
            ))}
          </List>
        </Section>
      ) : null}
    </>
  );
}
