import type { Metadata } from "next";
import Link from "next/link";
import { BarList } from "@/components/ui/charts";
import { Dialog } from "@/components/ui/dialog";
import { Badge, Button, Empty, List, ListItem, Muted, PageHeader, Section, Stat } from "@/components/ui/primitives";
import { addDays, addMonths, endOfMonth, formatMonth, formatShort, startOfMonth } from "@/domain/dates";
import { dailyAverage, futureCommitments, invoiceClosingDate, invoiceDueDate, invoiceMonthFor, invoiceSummary, summarize } from "@/domain/finance";
import { formatCents, percent } from "@/domain/money";
import { TransactionForm, TransferForm } from "@/features/finance/forms";
import { monthParam } from "@/features/finance/labels";
import { loadAccountsWithBalances, loadFormData, loadInstallments, toTx } from "@/lib/finance-data";
import { getContext, rows } from "@/lib/session";
import type { Category, Transaction } from "@/lib/types";
import { MonthNav } from "./month-nav";

export const metadata: Metadata = { title: "Finanças" };

export default async function FinancasPage({ searchParams }: { searchParams: Promise<{ mes?: string }> }) {
  const { mes } = await searchParams;
  const { supabase, today } = await getContext();
  const month = monthParam(mes) ?? startOfMonth(today);
  const monthEnd = endOfMonth(month);
  const from3 = addMonths(month, -3);

  const [{ accounts }, form, txsRaw, invoiceTxs, installments, categories] = await Promise.all([
    loadAccountsWithBalances(supabase),
    loadFormData(supabase),
    supabase.from("transactions").select("*").gte("occurred_on", from3).lte("occurred_on", addDays(monthEnd, 45)).then((r) => rows<Transaction>(r)),
    supabase.from("transactions").select("*").not("invoice_month", "is", null).gte("invoice_month", addMonths(month, -3)).then((r) => rows<Transaction>(r)),
    loadInstallments(supabase, addMonths(startOfMonth(today), -2)),
    supabase.from("categories").select("*").is("archived_at", null).then((r) => rows<Category>(r)),
  ]);
  const txs = txsRaw.map(toTx);
  const sum = summarize(txs, month, monthEnd);
  const planned = txsRaw.filter((t) => t.status === "planned" && t.occurred_on >= month && t.occurred_on <= monthEnd);
  const plannedExpense = planned.filter((t) => t.kind === "expense").reduce((s, t) => s + Number(t.amount_cents), 0);
  const plannedIncome = planned.filter((t) => t.kind === "income").reduce((s, t) => s + Number(t.amount_cents), 0);
  const avg = dailyAverage(sum.netExpenseCents, month, monthEnd, today);

  const active = accounts.filter((a) => !a.archived_at);
  const cash = active.filter((a) => a.kind !== "credit_card" && a.kind !== "investment").reduce((s, a) => s + a.balance_cents, 0);
  const invested = active.filter((a) => a.kind === "investment").reduce((s, a) => s + a.balance_cents, 0);
  const cards = active.filter((a) => a.kind === "credit_card" && a.closing_day && a.due_day);
  const invTx = invoiceTxs.map(toTx);
  const invoices = cards.flatMap((c) => {
    const current = invoiceMonthFor(today, c.closing_day!);
    return [addMonths(current, -1), current].map((m) => ({
      card: c,
      due: invoiceDueDate(m, { closing_day: c.closing_day!, due_day: c.due_day! }),
      s: invoiceSummary(c.id, m, installments, invTx, invoiceClosingDate(m, c.closing_day!), today),
    }));
  }).filter((i) => i.s.totalCents > 0 && i.s.status !== "paid");

  // Compromissos: parcelas de faturas futuras (após a fatura aberta de cada cartão).
  const latestOpen = cards.length ? cards.map((c) => invoiceMonthFor(today, c.closing_day!)).sort()[0] : startOfMonth(today);
  const commitments = futureCommitments(installments, latestOpen);
  const nextCommit = [...commitments.values()][0] ?? 0;
  const incomes3 = [1, 2, 3].map((i) => summarize(txs, addMonths(startOfMonth(today), -i), endOfMonth(addMonths(startOfMonth(today), -i))).incomeCents);
  const avgIncome = incomes3.filter((v) => v > 0).length ? Math.round(incomes3.reduce((a, b) => a + b, 0) / incomes3.filter((v) => v > 0).length) : 0;
  const committedPct = avgIncome ? percent(nextCommit, avgIncome) : null;

  const catMap = new Map(categories.map((c) => [c.id, c]));
  const topCats = [...sum.byCategory.entries()].filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]).slice(0, 6);
  const upcoming = txsRaw
    .filter((t) => (t.status === "planned" || t.status === "pending") && t.occurred_on >= today && t.occurred_on <= addDays(today, 15))
    .sort((a, b) => a.occurred_on.localeCompare(b.occurred_on));

  const isCurrent = month === startOfMonth(today);

  return (
    <>
      <PageHeader
        title="Finanças"
        actions={
          <>
            <Dialog title="Transferência / pagar fatura" trigger={<Button variant="outline" size="sm">Transferir</Button>}>
              <TransferForm accounts={form.accounts} today={today} />
            </Dialog>
            <Dialog title="Nova despesa" trigger={<Button size="sm">Despesa</Button>}>
              <TransactionForm accounts={form.accounts} categories={form.categories} history={form.history} today={today} />
            </Dialog>
          </>
        }
      />
      <MonthNav month={month} path="/financas" />

      <div className="mb-8 grid grid-cols-2 gap-4 rounded-2xl border border-line bg-surface p-5 sm:grid-cols-4">
        <Stat label="Receitas" value={formatCents(sum.incomeCents)} hint={plannedIncome ? `+ ${formatCents(plannedIncome)} previstas` : undefined} />
        <Stat label="Despesas" value={formatCents(sum.netExpenseCents)} hint={plannedExpense ? `+ ${formatCents(plannedExpense)} previstas` : sum.refundCents ? `estornos: ${formatCents(sum.refundCents)}` : undefined} />
        <Stat
          label="Resultado"
          value={<span className={sum.balanceCents < 0 ? "text-danger" : undefined}>{formatCents(sum.balanceCents)}</span>}
          hint={plannedExpense || plannedIncome ? `projeção: ${formatCents(sum.balanceCents + plannedIncome - plannedExpense)}` : undefined}
        />
        <Stat label="Média diária" value={formatCents(avg.cents)} hint={avg.days ? `${avg.days} dia(s)` : undefined} />
      </div>

      <div className="mb-8 grid gap-4 sm:grid-cols-3">
        <Link href="/financas/contas" className="rounded-2xl border border-line bg-surface p-5 hover:border-line-strong">
          <Stat label="Disponível em contas" value={formatCents(cash)} hint={invested ? `investido: ${formatCents(invested)}` : undefined} />
        </Link>
        <div className="rounded-2xl border border-line bg-surface p-5">
          <Stat label="Parcelas na próxima fatura" value={formatCents(nextCommit)} hint={committedPct != null ? `${committedPct}% da renda média` : "renda média indisponível"} />
        </div>
        <div className="rounded-2xl border border-line bg-surface p-5">
          <Stat label="Parcelas futuras (total)" value={formatCents([...commitments.values()].reduce((a, b) => a + b, 0))} hint={`${commitments.size} mês(es) com compromissos`} />
        </div>
      </div>

      {invoices.length ? (
        <Section title="Faturas">
          <List>
            {invoices.map(({ card, due, s }) => (
              <ListItem key={card.id + s.invoiceMonth}>
                <Link href={`/financas/contas/${card.id}?fatura=${s.invoiceMonth.slice(0, 7)}`} className="min-w-0 flex-1">
                  <div className="truncate">
                    {card.name} · <span className="capitalize">{formatMonth(s.invoiceMonth)}</span>
                  </div>
                  <Muted className="text-xs">
                    vence {formatShort(due)} · {s.status === "open" ? "aberta" : s.status === "closed" ? "fechada" : "paga parcialmente"}
                  </Muted>
                </Link>
                <span className="tabular font-medium">{formatCents(s.openCents)}</span>
                {s.status !== "open" ? (
                  <Dialog title={`Pagar fatura · ${card.name}`} trigger={<Button size="sm" variant="outline">Pagar</Button>}>
                    <TransferForm accounts={form.accounts} today={today} defaultTo={card.id} defaultInvoice={s.invoiceMonth} defaultAmount={s.openCents} />
                  </Dialog>
                ) : null}
                {s.status === "closed" && due < today ? <Badge tone="danger">Vencida</Badge> : null}
              </ListItem>
            ))}
          </List>
        </Section>
      ) : null}

      <Section title="Para onde foi o dinheiro" action={<Link href={`/financas/relatorios?mes=${month.slice(0, 7)}`} className="text-sm text-accent">Relatórios</Link>}>
        {topCats.length ? (
          <BarList
            items={topCats.map(([id, v]) => {
              const c = id ? catMap.get(id) : undefined;
              const budget = c?.monthly_budget_cents ? Number(c.monthly_budget_cents) : null;
              return {
                label: c?.name ?? "Sem categoria",
                value: v,
                hint: budget ? `de ${formatCents(budget)}` : undefined,
                tone: budget ? (v > budget ? "danger" : v > budget * 0.85 ? "warn" : "ok") : ("neutral" as const),
              };
            })}
            format={formatCents}
          />
        ) : (
          <Empty title="Nenhuma despesa neste mês">Registre gastos pelo botão + (atalho: tecla N).</Empty>
        )}
      </Section>

      {isCurrent && upcoming.length ? (
        <Section title="Próximos 15 dias">
          <List>
            {upcoming.slice(0, 10).map((t) => (
              <ListItem key={t.id}>
                <span className="w-14 shrink-0 text-sm text-muted">{formatShort(t.occurred_on)}</span>
                <span className="min-w-0 flex-1 truncate">{t.description}</span>
                <span className={t.kind === "income" ? "tabular text-accent" : "tabular"}>
                  {t.kind === "income" ? "+" : "−"}
                  {formatCents(Number(t.amount_cents))}
                </span>
              </ListItem>
            ))}
          </List>
        </Section>
      ) : null}

      {commitments.size ? (
        <Section title="Compromissos futuros (parcelas)">
          <BarList items={[...commitments.entries()].slice(0, 8).map(([m, v]) => ({ label: formatMonth(m), value: v, tone: "neutral" as const }))} format={formatCents} />
        </Section>
      ) : null}
    </>
  );
}
