"use server";

import { z } from "zod";
import { addDays } from "@/domain/dates";
import { buildInstallments, invoiceMonthFor, recurringDates } from "@/domain/finance";
import { check, f, parseForm, runAction, UserError, type ActionCtx, type ActionResult } from "@/lib/actions";
import type { FinancialAccount, RecurringRule, Transaction } from "@/lib/types";

type Prev = ActionResult | null;
type Supa = ActionCtx["supabase"];

// ---------------------------------------------------------------------------
// Contas e cartões
// ---------------------------------------------------------------------------
const accountSchema = z.object({
  id: f.optId(),
  name: f.text("Nome", 80),
  kind: z.enum(["checking", "digital", "cash", "savings", "investment", "credit_card", "other"]),
  institution: f.optText(80),
  opening_balance: f.optMoney(),
  credit_limit: f.optMoney(),
  closing_day: f.optInt(1, 31),
  due_day: f.optInt(1, 31),
  payment_account_id: f.optId(),
});

export async function saveAccount(_: Prev, fd: FormData) {
  return runAction(async ({ supabase }) => {
    const d = parseForm(accountSchema, fd);
    const isCard = d.kind === "credit_card";
    if (isCard && (!d.closing_day || !d.due_day)) throw new UserError("Cartão precisa de dia de fechamento e de vencimento.");
    const row = {
      name: d.name,
      kind: d.kind,
      institution: d.institution,
      opening_balance_cents: isCard ? 0 : d.opening_balance ?? 0,
      credit_limit_cents: isCard ? d.credit_limit : null,
      closing_day: isCard ? d.closing_day : null,
      due_day: isCard ? d.due_day : null,
      payment_account_id: isCard ? d.payment_account_id : null,
    };
    if (d.id) {
      const old = check(await supabase.from("financial_accounts").select("closing_day,due_day,kind").eq("id", d.id).single()) as FinancialAccount;
      check(await supabase.from("financial_accounts").update(row).eq("id", d.id));
      if (isCard && (old.closing_day !== d.closing_day || old.due_day !== d.due_day)) {
        await rebuildCardInstallments(supabase, d.id);
      }
      return { ok: true, message: "Conta atualizada" };
    }
    check(await supabase.from("financial_accounts").insert(row));
    return { ok: true, message: isCard ? "Cartão cadastrado" : "Conta cadastrada" };
  });
}

export async function archiveAccount(id: string) {
  return runAction(async ({ supabase }) => {
    check(await supabase.from("financial_accounts").update({ archived_at: new Date().toISOString() }).eq("id", id));
    return { ok: true, message: "Conta arquivada (lançamentos preservados)" };
  });
}

// ---------------------------------------------------------------------------
// Categorias
// ---------------------------------------------------------------------------
export async function saveCategory(_: Prev, fd: FormData) {
  return runAction(async ({ supabase }) => {
    const d = parseForm(
      z.object({
        id: f.optId(),
        name: f.text("Nome", 60),
        kind: z.enum(["expense", "income"]),
        parent_id: f.optId(),
        essential: z.preprocess((v) => (v === "" || v === undefined ? null : v === "true"), z.boolean().nullable()),
        monthly_budget: f.optMoney(),
      }),
      fd,
    );
    const row = { name: d.name, kind: d.kind, parent_id: d.parent_id, essential: d.essential, monthly_budget_cents: d.monthly_budget };
    if (d.id) check(await supabase.from("categories").update(row).eq("id", d.id));
    else check(await supabase.from("categories").insert(row));
    return { ok: true, message: d.id ? "Categoria atualizada" : "Categoria criada" };
  });
}

export async function archiveCategory(id: string) {
  return runAction(async ({ supabase }) => {
    check(await supabase.from("categories").update({ archived_at: new Date().toISOString() }).eq("id", id));
    return { ok: true, message: "Categoria arquivada" };
  });
}

// ---------------------------------------------------------------------------
// Lançamentos
// ---------------------------------------------------------------------------
async function getAccount(supabase: Supa, id: string) {
  return check(await supabase.from("financial_accounts").select("*").eq("id", id).single()) as FinancialAccount;
}

/** (Re)gera as parcelas de uma compra no cartão. Compras previstas/canceladas não geram parcelas. */
async function syncInstallments(supabase: Supa, tx: Pick<Transaction, "id" | "kind" | "amount_cents" | "account_id" | "occurred_on" | "status" | "installments_count">) {
  check(await supabase.from("installments").delete().eq("transaction_id", tx.id));
  if (tx.kind !== "expense" || tx.status === "planned" || tx.status === "canceled") return;
  const acc = await getAccount(supabase, tx.account_id);
  if (acc.kind !== "credit_card" || !acc.closing_day || !acc.due_day) return;
  const parts = buildInstallments(tx.amount_cents, tx.installments_count || 1, tx.occurred_on, {
    closing_day: acc.closing_day,
    due_day: acc.due_day,
  });
  check(
    await supabase.from("installments").insert(
      parts.map((p) => ({ ...p, transaction_id: tx.id, account_id: acc.id })),
    ),
  );
}

async function rebuildCardInstallments(supabase: Supa, cardId: string) {
  const txs = check(
    await supabase.from("transactions").select("*").eq("account_id", cardId).eq("kind", "expense"),
  ) as Transaction[];
  for (const tx of txs) await syncInstallments(supabase, tx);
}

const txSchema = z.object({
  id: f.optId(),
  kind: z.enum(["expense", "income", "refund"]),
  description: f.text("Descrição", 200),
  amount: f.money(),
  account_id: f.id(),
  category_id: f.optId(),
  occurred_on: f.date("Data"),
  status: z.enum(["planned", "pending", "settled"]).default("settled"),
  payment_method: f.optText(40),
  merchant: f.optText(120),
  notes: f.optText(),
  installments_count: z.preprocess((v) => (v === "" || v === undefined ? 1 : v), z.coerce.number().int().min(1).max(72)),
  refund_of_id: f.optId(),
});

export async function saveTransaction(_: Prev, fd: FormData) {
  return runAction(async ({ supabase, today }) => {
    const d = parseForm(txSchema, fd);
    const acc = await getAccount(supabase, d.account_id);
    const isCard = acc.kind === "credit_card";
    if (d.kind === "income" && isCard) throw new UserError("Receitas não podem ser lançadas em cartão de crédito. Use estorno.");
    if (d.installments_count > 1 && !(isCard && d.kind === "expense")) {
      throw new UserError("Parcelamento só se aplica a compras no cartão de crédito.");
    }
    const row = {
      kind: d.kind,
      description: d.description,
      amount_cents: d.amount,
      account_id: d.account_id,
      to_account_id: null,
      category_id: d.category_id,
      occurred_on: d.occurred_on,
      status: d.status,
      // compras no cartão são liquidadas na fatura; em contas, a liquidação é a própria data
      settled_on: d.status === "settled" && !isCard ? d.occurred_on : null,
      payment_method: d.payment_method ?? (isCard ? "Cartão de crédito" : null),
      merchant: d.merchant,
      notes: d.notes,
      installments_count: d.kind === "expense" && isCard ? d.installments_count : 1,
      refund_of_id: d.kind === "refund" ? d.refund_of_id : null,
      invoice_month: d.kind === "refund" && isCard && acc.closing_day ? invoiceMonthFor(d.occurred_on, acc.closing_day) : null,
    };
    let id = d.id;
    if (id) {
      check(await supabase.from("transactions").update(row).eq("id", id));
    } else {
      id = (check(await supabase.from("transactions").insert(row).select("id").single()) as { id: string }).id;
    }
    await syncInstallments(supabase, { id: id!, ...row });
    const future = d.occurred_on > today ? " (data futura)" : "";
    const label = d.kind === "expense" ? "Despesa" : d.kind === "income" ? "Receita" : "Estorno";
    const parc = row.installments_count > 1 ? ` em ${row.installments_count}x` : "";
    return { ok: true, message: `${label} ${d.id ? "atualizada" : "registrada"}${parc}${future}` };
  });
}

const transferSchema = z.object({
  id: f.optId(),
  account_id: f.id(),
  to_account_id: f.id(),
  amount: f.money(),
  occurred_on: f.date("Data"),
  description: f.optText(200),
  invoice_month: f.optDate(),
  notes: f.optText(),
});

/**
 * Transferência entre contas próprias. Quando o destino é um cartão, é PAGAMENTO DE FATURA:
 * liquida a dívida do cartão e não gera despesa (a compra já foi contabilizada).
 */
export async function saveTransfer(_: Prev, fd: FormData) {
  return runAction(async ({ supabase }) => {
    const d = parseForm(transferSchema, fd);
    if (d.account_id === d.to_account_id) throw new UserError("Escolha contas diferentes.");
    const [from, to] = await Promise.all([getAccount(supabase, d.account_id), getAccount(supabase, d.to_account_id)]);
    if (from.kind === "credit_card") throw new UserError("Transferências não podem sair de um cartão de crédito.");
    const isInvoice = to.kind === "credit_card";
    if (isInvoice && !d.invoice_month) throw new UserError("Escolha qual fatura está sendo paga.");
    const row = {
      kind: "transfer",
      description: d.description ?? (isInvoice ? `Pagamento de fatura · ${to.name}` : `Transferência para ${to.name}`),
      amount_cents: d.amount,
      account_id: d.account_id,
      to_account_id: d.to_account_id,
      occurred_on: d.occurred_on,
      settled_on: d.occurred_on,
      status: "settled",
      invoice_month: isInvoice ? d.invoice_month : null,
      payment_method: isInvoice ? "Pagamento de fatura" : "Transferência",
      notes: d.notes,
    };
    if (d.id) check(await supabase.from("transactions").update(row).eq("id", d.id));
    else check(await supabase.from("transactions").insert(row));
    return { ok: true, message: isInvoice ? "Pagamento de fatura registrado" : "Transferência registrada" };
  });
}

export async function setTransactionStatus(id: string, status: "planned" | "pending" | "settled" | "canceled") {
  return runAction(async ({ supabase, today }) => {
    const tx = check(await supabase.from("transactions").select("*").eq("id", id).single()) as Transaction;
    const acc = await getAccount(supabase, tx.account_id);
    const patch: Record<string, unknown> = { status };
    if (status === "settled" && acc.kind !== "credit_card") patch.settled_on = tx.settled_on ?? (tx.occurred_on > today ? today : tx.occurred_on);
    if (status !== "settled") patch.settled_on = null;
    check(await supabase.from("transactions").update(patch).eq("id", id));
    await syncInstallments(supabase, { ...tx, status });
    return { ok: true, message: status === "canceled" ? "Lançamento cancelado" : status === "settled" ? "Marcado como pago" : "Atualizado" };
  });
}

export async function deleteTransaction(id: string) {
  return runAction(async ({ supabase }) => {
    check(await supabase.from("transactions").delete().eq("id", id));
    return { ok: true, message: "Lançamento excluído" };
  });
}

// ---------------------------------------------------------------------------
// Recorrências
// ---------------------------------------------------------------------------
const ruleSchema = z.object({
  id: f.optId(),
  kind: z.enum(["expense", "income"]),
  description: f.text("Descrição", 200),
  amount: f.money(),
  account_id: f.id(),
  category_id: f.optId(),
  frequency: z.enum(["weekly", "monthly", "yearly"]),
  start_date: f.date("Início"),
  end_date: f.optDate(),
});

export async function saveRecurringRule(_: Prev, fd: FormData) {
  return runAction(async ({ supabase, today }) => {
    const d = parseForm(ruleSchema, fd);
    const { id, amount, ...rest } = d;
    const row = { ...rest, amount_cents: amount };
    let ruleId = id;
    if (id) {
      check(await supabase.from("recurring_rules").update(row).eq("id", id));
      // previstos futuros ainda não confirmados são refeitos com os novos valores
      check(await supabase.from("transactions").delete().eq("recurring_rule_id", id).eq("status", "planned").gte("occurred_on", today));
    } else {
      ruleId = (check(await supabase.from("recurring_rules").insert(row).select("id").single()) as { id: string }).id;
    }
    const n = await generateForRules(supabase, today, ruleId!);
    return { ok: true, message: `Recorrência salva · ${n} lançamento(s) previsto(s) gerado(s)` };
  });
}

export async function setRuleActive(id: string, active: boolean) {
  return runAction(async ({ supabase, today }) => {
    check(await supabase.from("recurring_rules").update({ active }).eq("id", id));
    if (!active) {
      check(await supabase.from("transactions").delete().eq("recurring_rule_id", id).eq("status", "planned").gte("occurred_on", today));
    } else {
      await generateForRules(supabase, today, id);
    }
  });
}

/** Gera lançamentos "previstos" das recorrências para os próximos 90 dias (idempotente). */
async function generateForRules(supabase: Supa, today: string, onlyId?: string) {
  let q = supabase.from("recurring_rules").select("*").eq("active", true);
  if (onlyId) q = q.eq("id", onlyId);
  const rules = check(await q) as RecurringRule[];
  let created = 0;
  for (const rule of rules) {
    const dates = recurringDates(rule, today, addDays(today, 90));
    if (!dates.length) continue;
    const res = check(
      await supabase
        .from("transactions")
        .upsert(
          dates.map((d) => ({
            kind: rule.kind,
            description: rule.description,
            amount_cents: rule.amount_cents,
            account_id: rule.account_id,
            category_id: rule.category_id,
            occurred_on: d,
            status: "planned",
            recurring_rule_id: rule.id,
            payment_method: "Recorrente",
          })),
          { onConflict: "recurring_rule_id,occurred_on", ignoreDuplicates: true },
        )
        .select("id"),
    ) as { id: string }[] | null;
    created += res?.length ?? 0;
  }
  return created;
}

export async function generateRecurring() {
  return runAction(async ({ supabase, today }) => {
    const n = await generateForRules(supabase, today);
    return { ok: true, message: n ? `${n} lançamento(s) previsto(s) gerado(s)` : "Previstos já estão em dia" };
  });
}

// ---------------------------------------------------------------------------
// Patrimônio
// ---------------------------------------------------------------------------
export async function saveNetWorthItem(_: Prev, fd: FormData) {
  return runAction(async ({ supabase, today }) => {
    const d = parseForm(
      z.object({
        id: f.optId(),
        kind: z.enum(["asset", "liability"]),
        type: z.enum(["cash", "investment", "property", "vehicle", "receivable", "loan", "financing", "card", "other"]),
        name: f.text("Nome", 100),
        institution: f.optText(100),
        notes: f.optText(),
        value: f.optMoney(),
        valued_on: f.optDate(),
      }),
      fd,
    );
    const { id, value, valued_on, ...row } = d;
    let itemId = id;
    if (id) check(await supabase.from("net_worth_items").update(row).eq("id", id));
    else itemId = (check(await supabase.from("net_worth_items").insert(row).select("id").single()) as { id: string }).id;
    if (value !== null) {
      check(
        await supabase
          .from("net_worth_valuations")
          .upsert({ item_id: itemId, valued_on: valued_on ?? today, value_cents: Math.abs(value) }, { onConflict: "item_id,valued_on" }),
      );
    }
    return { ok: true, message: "Item salvo" };
  });
}

export async function addValuation(_: Prev, fd: FormData) {
  return runAction(async ({ supabase, today }) => {
    const d = parseForm(z.object({ item_id: f.id(), value: f.optMoney(), valued_on: f.optDate() }), fd);
    if (d.value === null) throw new UserError("Informe o valor atual.");
    check(
      await supabase
        .from("net_worth_valuations")
        .upsert({ item_id: d.item_id, valued_on: d.valued_on ?? today, value_cents: Math.abs(d.value) }, { onConflict: "item_id,valued_on" }),
    );
    return { ok: true, message: "Valor atualizado" };
  });
}

export async function archiveNetWorthItem(id: string) {
  return runAction(async ({ supabase }) => {
    check(await supabase.from("net_worth_items").update({ archived_at: new Date().toISOString() }).eq("id", id));
  });
}

// ---------------------------------------------------------------------------
// Metas financeiras
// ---------------------------------------------------------------------------
export async function saveFinancialGoal(_: Prev, fd: FormData) {
  return runAction(async ({ supabase }) => {
    const d = parseForm(
      z.object({
        id: f.optId(),
        name: f.text("Nome", 100),
        target: f.money("Valor-alvo"),
        due_date: f.optDate(),
        account_id: f.optId(),
        notes: f.optText(),
      }),
      fd,
    );
    const { id, target, ...rest } = d;
    const row = { ...rest, target_cents: target };
    if (id) check(await supabase.from("financial_goals").update(row).eq("id", id));
    else check(await supabase.from("financial_goals").insert(row));
    return { ok: true, message: "Meta salva" };
  });
}

export async function addContribution(_: Prev, fd: FormData) {
  return runAction(async ({ supabase, today }) => {
    const d = parseForm(
      z.object({
        goal_id: f.id(),
        amount: f.money(),
        direction: z.enum(["in", "out"]).default("in"),
        contributed_on: f.optDate(),
        note: f.optText(300),
      }),
      fd,
    );
    check(
      await supabase.from("financial_goal_contributions").insert({
        goal_id: d.goal_id,
        amount_cents: d.direction === "out" ? -d.amount : d.amount,
        contributed_on: d.contributed_on ?? today,
        note: d.note,
      }),
    );
    return { ok: true, message: d.direction === "out" ? "Retirada registrada" : "Aporte registrado" };
  });
}

export async function setFinancialGoalStatus(id: string, status: "active" | "done" | "dropped") {
  return runAction(async ({ supabase }) => {
    check(await supabase.from("financial_goals").update({ status }).eq("id", id));
  });
}
