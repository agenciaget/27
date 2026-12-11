import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ActionButton } from "@/components/ui/action-form";
import { Dialog } from "@/components/ui/dialog";
import { Badge, Button, cn, Empty, List, ListItem, Muted, PageHeader, Section, Stat } from "@/components/ui/primitives";
import { addMonths, endOfMonth, formatMonth, formatShort, startOfMonth } from "@/domain/dates";
import { invoiceClosingDate, invoiceDueDate, invoiceMonthFor, invoiceSummary } from "@/domain/finance";
import { formatCents } from "@/domain/money";
import { archiveAccount } from "@/features/finance/actions";
import { TransferForm } from "@/features/finance/forms";
import { ACCOUNT_KIND_LABEL, monthParam } from "@/features/finance/labels";
import { AccountForm } from "@/features/finance/more-forms";
import { loadAccountsWithBalances, loadFormData, loadInstallments, toTx } from "@/lib/finance-data";
import { getContext, rows } from "@/lib/session";
import type { Transaction } from "@/lib/types";
import { MonthNav } from "../../month-nav";

export const metadata: Metadata = { title: "Conta" };

export default async function ContaPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ fatura?: string; mes?: string }> }) {
  const { id } = await params;
  const { fatura, mes } = await searchParams;
  const { supabase, today } = await getContext();
  const [{ accounts }, form] = await Promise.all([loadAccountsWithBalances(supabase), loadFormData(supabase)]);
  const account = accounts.find((a) => a.id === id);
  if (!account) notFound();
  const isCard = account.kind === "credit_card" && account.closing_day && account.due_day;

  const header = (
    <PageHeader
      title={account.name}
      subtitle={`${ACCOUNT_KIND_LABEL[account.kind]}${account.institution ? ` · ${account.institution}` : ""}${account.archived_at ? " · arquivada" : ""}`}
      actions={
        <>
          <Dialog title="Editar conta" trigger={<Button variant="outline" size="sm">Editar</Button>}>
            <AccountForm account={account} accounts={form.accounts} />
          </Dialog>
          {!account.archived_at ? (
            <ActionButton action={archiveAccount.bind(null, account.id)} confirm="Arquivar esta conta? Os lançamentos são preservados.">
              Arquivar
            </ActionButton>
          ) : null}
        </>
      }
    />
  );

  if (isCard) {
    const card = { closing_day: account.closing_day!, due_day: account.due_day! };
    const current = invoiceMonthFor(today, card.closing_day);
    const selected = monthParam(fatura) ?? current;
    const [installments, invTxs] = await Promise.all([
      loadInstallments(supabase, addMonths(current, -12)),
      supabase.from("transactions").select("*").not("invoice_month", "is", null).or(`account_id.eq.${id},to_account_id.eq.${id}`).then((r) => rows<Transaction>(r)),
    ]);
    const mine = installments.filter((i) => i.account_id === id);
    const txs = invTxs.map(toTx);
    const s = invoiceSummary(id, selected, mine, txs, invoiceClosingDate(selected, card.closing_day), today);
    const due = invoiceDueDate(selected, card);
    const months = Array.from({ length: 8 }, (_, i) => addMonths(current, i - 3));
    const items = mine.filter((i) => i.invoice_month === selected && i.transaction_status !== "canceled");
    const refunds = invTxs.filter((t) => t.kind === "refund" && t.account_id === id && t.invoice_month === selected && t.status !== "canceled");
    const payments = invTxs.filter((t) => t.kind === "transfer" && t.to_account_id === id && t.invoice_month === selected);
    const used = Math.max(0, -account.balance_cents);
    const limit = account.credit_limit_cents ? Number(account.credit_limit_cents) : null;

    return (
      <>
        {header}
        <div className="mb-6 -mx-4 overflow-x-auto px-4">
          <div className="flex w-max gap-1">
            {months.map((m) => {
              const total = mine.filter((i) => i.invoice_month === m && i.transaction_status !== "canceled").reduce((a, i) => a + Number(i.amount_cents), 0);
              return (
                <Link
                  key={m}
                  href={`/financas/contas/${id}?fatura=${m.slice(0, 7)}`}
                  className={cn("rounded-xl border px-3 py-2 text-center text-xs", m === selected ? "border-accent bg-accent-soft" : "border-line bg-surface")}
                >
                  <div className="capitalize">{formatMonth(m).replace(" de ", "/").slice(0, 8)}</div>
                  <div className="tabular text-muted">{total ? formatCents(total) : "—"}</div>
                </Link>
              );
            })}
          </div>
        </div>
        <div className="mb-8 grid grid-cols-2 gap-4 rounded-2xl border border-line bg-surface p-5 sm:grid-cols-4">
          <Stat label="Total da fatura" value={formatCents(s.totalCents)} hint={s.refundsCents ? `estornos: ${formatCents(s.refundsCents)}` : undefined} />
          <Stat label="Pago" value={formatCents(s.paidCents)} />
          <Stat label="Em aberto" value={formatCents(s.openCents)} hint={`vence ${formatShort(due)}`} />
          <Stat label="Limite usado" value={limit ? `${Math.round((used / limit) * 100)}%` : formatCents(used)} hint={limit ? `de ${formatCents(limit)}` : undefined} />
        </div>
        <div className="mb-8 flex flex-wrap items-center gap-3">
          <Badge tone={s.status === "paid" ? "ok" : s.status === "closed" ? (due < today ? "danger" : "warn") : s.status === "partial" ? "warn" : "info"}>
            {s.status === "paid" ? "Paga" : s.status === "closed" ? (due < today ? "Vencida" : "Fechada") : s.status === "partial" ? "Paga parcialmente" : "Aberta"}
          </Badge>
          <Muted className="text-sm">fecha em {formatShort(invoiceClosingDate(selected, card.closing_day))}</Muted>
          {s.openCents > 0 ? (
            <Dialog title={`Pagar fatura · ${formatMonth(selected)}`} trigger={<Button size="sm">Pagar fatura</Button>}>
              <TransferForm accounts={form.accounts} today={today} defaultTo={id} defaultInvoice={selected} defaultAmount={s.openCents} />
            </Dialog>
          ) : null}
        </div>
        <Section title="Compras nesta fatura">
          {items.length ? (
            <List>
              {items.map((i) => (
                <ListItem key={i.id}>
                  <span className="w-14 shrink-0 text-sm text-muted">{formatShort(i.transactions.occurred_on)}</span>
                  <span className="min-w-0 flex-1 truncate">
                    {i.transactions.description}
                    {i.total > 1 ? <Muted className="ml-2 text-xs">{i.number}/{i.total}</Muted> : null}
                  </span>
                  <span className="tabular">{formatCents(Number(i.amount_cents))}</span>
                </ListItem>
              ))}
            </List>
          ) : (
            <Empty title="Nenhuma compra nesta fatura" />
          )}
        </Section>
        {refunds.length ? (
          <Section title="Estornos">
            <List>
              {refunds.map((t) => (
                <ListItem key={t.id}>
                  <span className="w-14 shrink-0 text-sm text-muted">{formatShort(t.occurred_on)}</span>
                  <span className="min-w-0 flex-1 truncate">{t.description}</span>
                  <span className="tabular text-accent">−{formatCents(Number(t.amount_cents))}</span>
                </ListItem>
              ))}
            </List>
          </Section>
        ) : null}
        {payments.length ? (
          <Section title="Pagamentos">
            <List>
              {payments.map((t) => (
                <ListItem key={t.id}>
                  <span className="w-14 shrink-0 text-sm text-muted">{formatShort(t.occurred_on)}</span>
                  <span className="min-w-0 flex-1 truncate">{t.description}</span>
                  <span className="tabular">{formatCents(Number(t.amount_cents))}</span>
                </ListItem>
              ))}
            </List>
          </Section>
        ) : null}
      </>
    );
  }

  const month = monthParam(mes) ?? startOfMonth(today);
  const txs = await supabase
    .from("transactions")
    .select("*")
    .or(`account_id.eq.${id},to_account_id.eq.${id}`)
    .gte("occurred_on", month)
    .lte("occurred_on", endOfMonth(month))
    .neq("status", "canceled")
    .order("occurred_on", { ascending: false })
    .then((r) => rows<Transaction>(r));
  const signed = (t: Transaction) => {
    const v = Number(t.amount_cents);
    if (t.kind === "transfer") return t.to_account_id === id ? v : -v;
    return t.kind === "expense" ? -v : v;
  };
  const settled = txs.filter((t) => t.status === "settled");
  const inflow = settled.filter((t) => signed(t) > 0).reduce((a, t) => a + signed(t), 0);
  const outflow = settled.filter((t) => signed(t) < 0).reduce((a, t) => a - signed(t), 0);

  return (
    <>
      {header}
      <div className="mb-6 grid grid-cols-3 gap-4 rounded-2xl border border-line bg-surface p-5">
        <Stat label="Saldo atual" value={formatCents(account.balance_cents)} />
        <Stat label="Entradas no mês" value={formatCents(inflow)} />
        <Stat label="Saídas no mês" value={formatCents(outflow)} />
      </div>
      <MonthNav month={month} path={`/financas/contas/${id}`} />
      {txs.length ? (
        <List>
          {txs.map((t) => (
            <ListItem key={t.id}>
              <span className="w-14 shrink-0 text-sm text-muted">{formatShort(t.occurred_on)}</span>
              <span className="min-w-0 flex-1 truncate">{t.description}</span>
              {t.status !== "settled" ? <Badge tone="info">{t.status === "planned" ? "Previsto" : "Pendente"}</Badge> : null}
              <span className={`tabular ${signed(t) > 0 ? "text-accent" : ""}`}>
                {signed(t) > 0 ? "+" : "−"}
                {formatCents(Math.abs(signed(t)))}
              </span>
            </ListItem>
          ))}
        </List>
      ) : (
        <Empty title="Sem movimentações neste mês" />
      )}
    </>
  );
}
