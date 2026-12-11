import { accountBalance, type Tx } from "@/domain/finance";
import type { AppContext } from "@/lib/session";
import { rows } from "@/lib/session";
import type { FinancialAccount, Installment, Transaction } from "@/lib/types";

/** Carrega contas e todos os lançamentos necessários para saldos. */
export async function loadAccountsWithBalances(supabase: AppContext["supabase"]) {
  const [accounts, txs] = await Promise.all([
    supabase.from("financial_accounts").select("*").order("created_at").then((r) => rows<FinancialAccount>(r)),
    supabase
      .from("transactions")
      .select("id,kind,amount_cents,account_id,to_account_id,category_id,occurred_on,status,invoice_month,refund_of_id")
      .eq("status", "settled")
      .then((r) => rows<Tx>(r)),
  ]);
  const withBalance = accounts.map((a) => ({ ...a, balance_cents: accountBalance(a.id, Number(a.opening_balance_cents), txs) }));
  return { accounts: withBalance, settledTxs: txs };
}

export async function loadInstallments(supabase: AppContext["supabase"], fromMonth?: string) {
  let q = supabase
    .from("installments")
    .select("*, transactions!inner(status,description,category_id,occurred_on)")
    .order("invoice_month");
  if (fromMonth) q = q.gte("invoice_month", fromMonth);
  const list = rows<Installment & { transactions: Pick<Transaction, "status" | "description" | "category_id" | "occurred_on"> }>(await q);
  return list.map((i) => ({ ...i, transaction_status: i.transactions.status }));
}

export function toTx(t: Transaction): Tx {
  return {
    id: t.id,
    kind: t.kind,
    amount_cents: Number(t.amount_cents),
    account_id: t.account_id,
    to_account_id: t.to_account_id,
    category_id: t.category_id,
    occurred_on: t.occurred_on,
    status: t.status,
    invoice_month: t.invoice_month,
    refund_of_id: t.refund_of_id,
  };
}

/** Dados para os formulários de lançamento (contas ativas, categorias e histórico p/ sugestão). */
export async function loadFormData(supabase: AppContext["supabase"]) {
  const [accounts, categories, history] = await Promise.all([
    supabase.from("financial_accounts").select("id,name,kind,closing_day,due_day").is("archived_at", null).order("created_at").then((r) => rows<Pick<FinancialAccount, "id" | "name" | "kind" | "closing_day" | "due_day">>(r)),
    supabase.from("categories").select("id,name,kind,parent_id").is("archived_at", null).order("position").then((r) => rows<{ id: string; name: string; kind: "expense" | "income"; parent_id: string | null }>(r)),
    supabase
      .from("transactions")
      .select("description,category_id")
      .not("category_id", "is", null)
      .in("kind", ["expense", "income"])
      .order("created_at", { ascending: false })
      .limit(300)
      .then((r) => rows<{ description: string; category_id: string }>(r)),
  ]);
  return { accounts, categories, history: history.map((h) => ({ d: h.description.trim().toLowerCase(), c: h.category_id })) };
}
