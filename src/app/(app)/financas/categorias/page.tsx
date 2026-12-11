import type { Metadata } from "next";
import Link from "next/link";
import { ActionButton } from "@/components/ui/action-form";
import { Dialog } from "@/components/ui/dialog";
import { Bar, Badge, Button, List, ListItem, Muted, PageHeader, Section, Stat } from "@/components/ui/primitives";
import { endOfMonth, startOfMonth } from "@/domain/dates";
import { summarize } from "@/domain/finance";
import { formatCents } from "@/domain/money";
import { archiveCategory } from "@/features/finance/actions";
import { monthParam } from "@/features/finance/labels";
import { CategoryForm } from "@/features/finance/more-forms";
import { toTx } from "@/lib/finance-data";
import { getContext, rows } from "@/lib/session";
import type { Category, Transaction } from "@/lib/types";
import { MonthNav } from "../month-nav";

export const metadata: Metadata = { title: "Orçamento e categorias" };

export default async function CategoriasPage({ searchParams }: { searchParams: Promise<{ mes?: string }> }) {
  const { mes } = await searchParams;
  const { supabase, today } = await getContext();
  const month = monthParam(mes) ?? startOfMonth(today);
  const [categories, txs] = await Promise.all([
    supabase.from("categories").select("*").is("archived_at", null).order("position").order("name").then((r) => rows<Category>(r)),
    supabase.from("transactions").select("*").gte("occurred_on", month).lte("occurred_on", endOfMonth(month)).then((r) => rows<Transaction>(r)),
  ]);
  const sum = summarize(txs.map(toTx), month, endOfMonth(month));
  const plannedByCat = new Map<string | null, number>();
  for (const t of txs) if (t.status === "planned" && t.kind === "expense") plannedByCat.set(t.category_id, (plannedByCat.get(t.category_id) ?? 0) + Number(t.amount_cents));

  const lite = categories.map((c) => ({ id: c.id, name: c.name, kind: c.kind, parent_id: c.parent_id }));
  const expense = categories.filter((c) => c.kind === "expense");
  const income = categories.filter((c) => c.kind === "income");
  // gasto da categoria-mãe inclui o das filhas
  const spentOf = (c: Category) => (sum.byCategory.get(c.id) ?? 0) + expense.filter((x) => x.parent_id === c.id).reduce((a, x) => a + (sum.byCategory.get(x.id) ?? 0), 0);
  const budgeted = expense.filter((c) => c.monthly_budget_cents);
  const totalBudget = budgeted.reduce((a, c) => a + Number(c.monthly_budget_cents), 0);
  const totalSpentBudgeted = budgeted.reduce((a, c) => a + spentOf(c), 0);

  const row = (c: Category, child = false) => {
    const spent = c.kind === "expense" ? spentOf(c) : 0;
    const budget = c.monthly_budget_cents ? Number(c.monthly_budget_cents) : null;
    const planned = plannedByCat.get(c.id) ?? 0;
    return (
      <ListItem key={c.id} className="flex-wrap">
        <div className={`min-w-0 flex-1 ${child ? "pl-5" : ""}`}>
          <div className="flex items-center gap-2">
            <Link href={`/financas/lancamentos?mes=${month.slice(0, 7)}&cat=${c.id}`} className="truncate">
              {child ? "› " : ""}
              {c.name}
            </Link>
            {c.essential === true ? <Badge tone="neutral">essencial</Badge> : null}
          </div>
          {budget ? (
            <div className="mt-1.5 max-w-xs">
              <Bar value={spent} max={budget} tone={spent > budget ? "danger" : spent > budget * 0.85 ? "warn" : "ok"} />
            </div>
          ) : null}
        </div>
        {c.kind === "expense" ? (
          <div className="text-right text-sm">
            <div className="tabular">
              {formatCents(spent)}
              {budget ? <span className="text-muted"> / {formatCents(budget)}</span> : null}
            </div>
            {planned ? <Muted className="text-[11px]">+ {formatCents(planned)} previsto</Muted> : null}
          </div>
        ) : null}
        <Dialog title="Editar categoria" trigger={<Button variant="ghost" size="sm">Editar</Button>}>
          <CategoryForm category={c} categories={lite} />
        </Dialog>
        <ActionButton action={archiveCategory.bind(null, c.id)} confirm="Arquivar categoria? Lançamentos existentes são mantidos.">
          Arquivar
        </ActionButton>
      </ListItem>
    );
  };
  const tree = (list: Category[]) => list.filter((c) => !c.parent_id).flatMap((p) => [row(p), ...list.filter((c) => c.parent_id === p.id).map((c) => row(c, true))]);

  return (
    <>
      <PageHeader
        title="Orçamento"
        subtitle="Limites mensais por categoria (opcionais)."
        actions={
          <Dialog title="Nova categoria" trigger={<Button size="sm">Nova categoria</Button>}>
            <CategoryForm categories={lite} />
          </Dialog>
        }
      />
      <MonthNav month={month} path="/financas/categorias" />
      {totalBudget ? (
        <div className="mb-8 grid grid-cols-2 gap-4 rounded-2xl border border-line bg-surface p-5">
          <Stat label="Orçado" value={formatCents(totalBudget)} hint={`${budgeted.length} categoria(s) com limite`} />
          <Stat label="Gasto nessas categorias" value={formatCents(totalSpentBudgeted)} hint={totalSpentBudgeted > totalBudget ? "acima do orçamento" : `restam ${formatCents(totalBudget - totalSpentBudgeted)}`} />
        </div>
      ) : null}
      <Section title="Despesas">
        <List>{tree(expense)}</List>
      </Section>
      <Section title="Receitas">
        <List>{tree(income)}</List>
      </Section>
    </>
  );
}
