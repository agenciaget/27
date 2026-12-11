/**
 * Regras financeiras. Princípios (PARTE 15.1 da especificação):
 *  - compra no cartão é despesa UMA vez (na data da compra, regime de competência);
 *  - pagamento de fatura é transferência (conta → cartão), nunca despesa;
 *  - transferência entre contas próprias não é receita nem despesa;
 *  - estorno abate a despesa original;
 *  - parcelas futuras aparecem como compromissos, sem duplicar a compra.
 */
import { addMonths, daysInMonth, startOfMonth, type YMD } from "./dates";
import { splitInstallments } from "./money";

export type TxKind = "expense" | "income" | "transfer" | "refund";
export type TxStatus = "planned" | "pending" | "settled" | "canceled";

export interface Tx {
  id: string;
  kind: TxKind;
  amount_cents: number;
  account_id: string;
  to_account_id: string | null;
  category_id: string | null;
  occurred_on: YMD;
  status: TxStatus;
  invoice_month?: YMD | null;
  refund_of_id?: string | null;
}

export interface CardConfig {
  closing_day: number;
  due_day: number;
}

function clampDay(year: number, month1: number, day: number): number {
  return Math.min(day, daysInMonth(year, month1));
}

/**
 * Fatura (identificada pelo 1º dia do mês de FECHAMENTO) em que cai uma compra.
 * Compras no dia do fechamento ou depois vão para a fatura seguinte.
 */
export function invoiceMonthFor(purchaseDate: YMD, closingDay: number): YMD {
  const [y, m, d] = purchaseDate.split("-").map(Number);
  const closing = clampDay(y, m, closingDay);
  const month = startOfMonth(purchaseDate);
  return d >= closing ? addMonths(month, 1) : month;
}

/** Data de fechamento de uma fatura. */
export function invoiceClosingDate(invoiceMonth: YMD, closingDay: number): YMD {
  const [y, m] = invoiceMonth.split("-").map(Number);
  return `${invoiceMonth.slice(0, 7)}-${String(clampDay(y, m, closingDay)).padStart(2, "0")}`;
}

/** Vencimento: no mesmo mês do fechamento se due_day > closing_day; senão, no mês seguinte. */
export function invoiceDueDate(invoiceMonth: YMD, card: CardConfig): YMD {
  const dueMonth = card.due_day > card.closing_day ? invoiceMonth : addMonths(invoiceMonth, 1);
  const [y, m] = dueMonth.split("-").map(Number);
  return `${dueMonth.slice(0, 7)}-${String(clampDay(y, m, card.due_day)).padStart(2, "0")}`;
}

export interface PlannedInstallment {
  number: number;
  total: number;
  amount_cents: number;
  invoice_month: YMD;
  due_date: YMD;
}

/** Gera as parcelas de uma compra no cartão (à vista = 1 parcela). */
export function buildInstallments(
  totalCents: number,
  count: number,
  purchaseDate: YMD,
  card: CardConfig,
): PlannedInstallment[] {
  const amounts = splitInstallments(totalCents, count);
  const first = invoiceMonthFor(purchaseDate, card.closing_day);
  return amounts.map((amount, i) => {
    const invoice_month = addMonths(first, i);
    return {
      number: i + 1,
      total: count,
      amount_cents: amount,
      invoice_month,
      due_date: invoiceDueDate(invoice_month, card),
    };
  });
}

/** Lançamentos que contam como realizados (não cancelados e não apenas previstos). */
export function isRealized(tx: Pick<Tx, "status">): boolean {
  return tx.status === "settled" || tx.status === "pending";
}

/**
 * Saldo de uma conta: abertura + entradas − saídas, considerando apenas lançamentos liquidados.
 * Para cartão de crédito o resultado é negativo quando há dívida.
 */
export function accountBalance(accountId: string, openingCents: number, txs: Tx[]): number {
  let balance = openingCents;
  for (const tx of txs) {
    if (tx.status !== "settled") continue;
    if (tx.kind === "transfer") {
      if (tx.account_id === accountId) balance -= tx.amount_cents;
      if (tx.to_account_id === accountId) balance += tx.amount_cents;
      continue;
    }
    if (tx.account_id !== accountId) continue;
    if (tx.kind === "expense") balance -= tx.amount_cents;
    else balance += tx.amount_cents; // income | refund
  }
  return balance;
}

export interface SpendingSummary {
  expenseCents: number;
  refundCents: number;
  netExpenseCents: number;
  incomeCents: number;
  balanceCents: number;
  byCategory: Map<string | null, number>;
}

/**
 * Resumo do período por competência. Transferências (inclusive pagamento de fatura)
 * NUNCA entram. Estornos abatem a categoria da despesa original quando informada.
 */
export function summarize(txs: Tx[], from: YMD, to: YMD, opts: { includePlanned?: boolean } = {}): SpendingSummary {
  const byId = new Map(txs.map((t) => [t.id, t]));
  const byCategory = new Map<string | null, number>();
  let expense = 0;
  let refund = 0;
  let income = 0;
  for (const tx of txs) {
    if (tx.occurred_on < from || tx.occurred_on > to) continue;
    if (tx.status === "canceled") continue;
    if (tx.status === "planned" && !opts.includePlanned) continue;
    if (tx.kind === "transfer") continue;
    if (tx.kind === "expense") {
      expense += tx.amount_cents;
      byCategory.set(tx.category_id, (byCategory.get(tx.category_id) ?? 0) + tx.amount_cents);
    } else if (tx.kind === "refund") {
      refund += tx.amount_cents;
      const original = tx.refund_of_id ? byId.get(tx.refund_of_id) : undefined;
      const cat = tx.category_id ?? original?.category_id ?? null;
      byCategory.set(cat, (byCategory.get(cat) ?? 0) - tx.amount_cents);
    } else if (tx.kind === "income") {
      income += tx.amount_cents;
    }
  }
  return {
    expenseCents: expense,
    refundCents: refund,
    netExpenseCents: expense - refund,
    incomeCents: income,
    balanceCents: income - (expense - refund),
    byCategory,
  };
}

export interface InstallmentRow {
  account_id: string;
  invoice_month: YMD;
  amount_cents: number;
  transaction_status?: TxStatus;
}

export interface InvoiceSummary {
  invoiceMonth: YMD;
  chargesCents: number;
  refundsCents: number;
  totalCents: number;
  paidCents: number;
  openCents: number;
  status: "open" | "closed" | "paid" | "partial";
}

/** Fatura de um cartão: parcelas − estornos no cartão; pago = transferências para o cartão com essa fatura. */
export function invoiceSummary(
  cardId: string,
  invoiceMonth: YMD,
  installments: InstallmentRow[],
  txs: Tx[],
  closingDate: YMD,
  today: YMD,
): InvoiceSummary {
  const charges = installments
    .filter((i) => i.account_id === cardId && i.invoice_month === invoiceMonth && i.transaction_status !== "canceled")
    .reduce((s, i) => s + i.amount_cents, 0);
  const refunds = txs
    .filter((t) => t.kind === "refund" && t.account_id === cardId && t.invoice_month === invoiceMonth && t.status !== "canceled")
    .reduce((s, t) => s + t.amount_cents, 0);
  const paid = txs
    .filter((t) => t.kind === "transfer" && t.to_account_id === cardId && t.invoice_month === invoiceMonth && t.status === "settled")
    .reduce((s, t) => s + t.amount_cents, 0);
  const total = charges - refunds;
  const open = Math.max(0, total - paid);
  let status: InvoiceSummary["status"];
  if (total > 0 && paid >= total) status = "paid";
  else if (paid > 0) status = "partial";
  else status = today >= closingDate ? "closed" : "open";
  return { invoiceMonth, chargesCents: charges, refundsCents: refunds, totalCents: total, paidCents: paid, openCents: open, status };
}

/** Parcelas que vencem depois de `afterMonth` (compromissos futuros), agrupadas por mês da fatura. */
export function futureCommitments(installments: InstallmentRow[], afterMonth: YMD): Map<YMD, number> {
  const out = new Map<YMD, number>();
  for (const i of installments) {
    if (i.transaction_status === "canceled") continue;
    if (i.invoice_month <= afterMonth) continue;
    out.set(i.invoice_month, (out.get(i.invoice_month) ?? 0) + i.amount_cents);
  }
  return new Map([...out.entries()].sort(([a], [b]) => a.localeCompare(b)));
}

/** Gastos líquidos por dia da semana (0 = domingo). */
export function spendingByWeekday(txs: Tx[], from: YMD, to: YMD): number[] {
  const out = [0, 0, 0, 0, 0, 0, 0];
  for (const tx of txs) {
    if (tx.occurred_on < from || tx.occurred_on > to || !isRealized(tx)) continue;
    const [y, m, d] = tx.occurred_on.split("-").map(Number);
    const wd = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
    if (tx.kind === "expense") out[wd] += tx.amount_cents;
    if (tx.kind === "refund") out[wd] -= tx.amount_cents;
  }
  return out;
}

/** Próximas datas de uma regra recorrente dentro de [from, to]. */
export function recurringDates(
  rule: { frequency: "weekly" | "monthly" | "yearly"; start_date: YMD; end_date: YMD | null },
  from: YMD,
  to: YMD,
): YMD[] {
  const out: YMD[] = [];
  const startDay = Number(rule.start_date.slice(8, 10));
  let i = 0;
  for (;;) {
    let d: YMD;
    if (rule.frequency === "weekly") {
      const base = new Date(rule.start_date + "T00:00:00Z");
      base.setUTCDate(base.getUTCDate() + 7 * i);
      d = base.toISOString().slice(0, 10);
    } else {
      d = addMonths(rule.start_date, rule.frequency === "monthly" ? i : 12 * i, startDay);
    }
    i++;
    if (d > to || (rule.end_date && d > rule.end_date)) break;
    if (d >= from) out.push(d);
    if (i > 2000) break;
  }
  return out;
}

/** Média diária do período, usando apenas os dias decorridos quando o período inclui hoje. */
export function dailyAverage(totalCents: number, from: YMD, to: YMD, today: YMD): { cents: number; days: number } {
  const end = to < today ? to : today;
  if (end < from) return { cents: 0, days: 0 };
  const days =
    Math.round((Date.parse(end + "T00:00:00Z") - Date.parse(from + "T00:00:00Z")) / 86_400_000) + 1;
  return { cents: Math.round(totalCents / days), days };
}
