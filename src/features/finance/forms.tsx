"use client";

import { useMemo, useState } from "react";
import { ActionForm, SubmitButton } from "@/components/ui/action-form";
import { Field, Input, Row, Select, Textarea } from "@/components/ui/primitives";
import { addMonths, formatMonth, startOfMonth } from "@/domain/dates";
import { invoiceMonthFor } from "@/domain/finance";
import { centsToInput, formatCents, parseMoneyToCents, splitInstallments } from "@/domain/money";
import type { Category, FinancialAccount, Transaction } from "@/lib/types";
import { saveTransaction, saveTransfer } from "./actions";

export type AccountLite = Pick<FinancialAccount, "id" | "name" | "kind" | "closing_day" | "due_day">;
export type CategoryLite = Pick<Category, "id" | "name" | "kind" | "parent_id">;
export type Suggestion = { d: string; c: string };

function categoryOptions(categories: CategoryLite[], kind: "expense" | "income") {
  const list = categories.filter((c) => c.kind === kind);
  const parents = list.filter((c) => !c.parent_id);
  const out: { id: string; label: string }[] = [];
  for (const p of parents) {
    out.push({ id: p.id, label: p.name });
    for (const child of list.filter((c) => c.parent_id === p.id)) out.push({ id: child.id, label: `${p.name} › ${child.name}` });
  }
  return out;
}

/** Sugere categoria pela descrição, com base no histórico (o usuário pode trocar antes de salvar). */
function suggestCategory(description: string, history: Suggestion[]): string | null {
  const q = description.trim().toLowerCase();
  if (q.length < 3) return null;
  const counts = new Map<string, number>();
  for (const h of history) {
    if (h.d === q || h.d.startsWith(q) || q.startsWith(h.d) || (q.length >= 4 && h.d.includes(q))) {
      counts.set(h.c, (counts.get(h.c) ?? 0) + (h.d === q ? 3 : 1));
    }
  }
  let best: string | null = null;
  let max = 0;
  for (const [c, n] of counts) if (n > max) [best, max] = [c, n];
  return best;
}

export function TransactionForm({
  kind: initialKind = "expense",
  accounts,
  categories,
  history = [],
  today,
  tx,
  refundOf,
}: {
  kind?: "expense" | "income" | "refund";
  accounts: AccountLite[];
  categories: CategoryLite[];
  history?: Suggestion[];
  today: string;
  tx?: Transaction;
  refundOf?: Transaction;
}) {
  const [kind, setKind] = useState<"expense" | "income" | "refund">(tx?.kind === "transfer" ? "expense" : (tx?.kind ?? (refundOf ? "refund" : initialKind)));
  const usable = accounts.filter((a) => (kind === "income" ? a.kind !== "credit_card" : true));
  const [accountId, setAccountId] = useState(tx?.account_id ?? refundOf?.account_id ?? usable[0]?.id ?? "");
  const [description, setDescription] = useState(tx?.description ?? (refundOf ? `Estorno: ${refundOf.description}` : ""));
  const [categoryId, setCategoryId] = useState<string>(tx?.category_id ?? refundOf?.category_id ?? "");
  const [touchedCategory, setTouchedCategory] = useState(Boolean(tx?.category_id));
  const [amount, setAmount] = useState(tx ? centsToInput(tx.amount_cents) : "");
  const [date, setDate] = useState(tx?.occurred_on ?? today);
  const [installments, setInstallments] = useState(String(tx?.installments_count ?? 1));
  const account = accounts.find((a) => a.id === accountId);
  const isCard = account?.kind === "credit_card";
  const catKind = kind === "income" ? "income" : "expense";
  const options = useMemo(() => categoryOptions(categories, catKind), [categories, catKind]);
  const suggested = !touchedCategory ? suggestCategory(description, history) : null;
  const effectiveCategory = touchedCategory ? categoryId : suggested ?? categoryId;

  const cents = parseMoneyToCents(amount);
  const n = Number(installments) || 1;
  const preview =
    isCard && kind === "expense" && cents && cents > 0 && account?.closing_day
      ? { first: invoiceMonthFor(date, account.closing_day), parts: splitInstallments(cents, n) }
      : null;

  if (!accounts.length) {
    return <p className="text-sm text-muted">Cadastre uma conta ou cartão em Finanças › Contas primeiro.</p>;
  }

  return (
    <ActionForm action={saveTransaction} success={undefined} reset={!tx}>
      {tx ? <input type="hidden" name="id" value={tx.id} /> : null}
      {refundOf ?? tx?.refund_of_id ? <input type="hidden" name="refund_of_id" value={refundOf?.id ?? tx?.refund_of_id ?? ""} /> : null}
      <input type="hidden" name="kind" value={kind} />
      {!tx && !refundOf ? (
        <div className="grid grid-cols-3 gap-1 rounded-xl bg-surface-2 p-1 text-sm">
          {(["expense", "income", "refund"] as const).map((k) => (
            <button
              key={k}
              type="button"
              onClick={() => setKind(k)}
              className={`rounded-lg py-1.5 ${kind === k ? "bg-surface font-medium shadow-sm" : "text-muted"}`}
            >
              {k === "expense" ? "Despesa" : k === "income" ? "Receita" : "Estorno"}
            </button>
          ))}
        </div>
      ) : null}
      <Field label="Valor (R$)">
        <Input
          name="amount"
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
          inputMode="decimal"
          placeholder="0,00"
          autoFocus={!tx}
          required
          className="tabular h-14 text-2xl font-semibold"
        />
      </Field>
      <Field label="Descrição">
        <Input name="description" value={description} onChange={(e) => setDescription(e.target.value)} required maxLength={200} placeholder={kind === "income" ? "Ex.: Pagamento cliente" : "Ex.: iFood"} />
      </Field>
      <Row>
        <Field label={kind === "income" ? "Conta" : "Conta ou cartão"}>
          <Select name="account_id" value={accountId} onChange={(e) => setAccountId(e.target.value)} required>
            {usable.map((a) => (
              <option key={a.id} value={a.id}>
                {a.name}
                {a.kind === "credit_card" ? " (cartão)" : ""}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Data" hint={kind === "expense" ? "Data da compra (competência)" : undefined}>
          <Input name="occurred_on" type="date" value={date} onChange={(e) => setDate(e.target.value)} required />
        </Field>
      </Row>
      <Field label="Categoria" hint={suggested && !touchedCategory ? "Sugerida pelo histórico — pode trocar" : undefined}>
        <Select
          name="category_id"
          value={effectiveCategory}
          onChange={(e) => {
            setCategoryId(e.target.value);
            setTouchedCategory(true);
          }}
        >
          <option value="">Sem categoria</option>
          {options.map((o) => (
            <option key={o.id} value={o.id}>
              {o.label}
            </option>
          ))}
        </Select>
      </Field>
      {isCard && kind === "expense" ? (
        <Field label="Parcelas">
          <Select name="installments_count" value={installments} onChange={(e) => setInstallments(e.target.value)}>
            {Array.from({ length: 24 }, (_, i) => i + 1).map((i) => (
              <option key={i} value={i}>
                {i === 1 ? "À vista" : `${i}x`}
              </option>
            ))}
          </Select>
        </Field>
      ) : (
        <input type="hidden" name="installments_count" value="1" />
      )}
      {preview ? (
        <p className="rounded-xl bg-surface-2 px-3 py-2 text-xs text-muted">
          {n > 1
            ? `${n}x de ${formatCents(preview.parts[1] ?? preview.parts[0])}${preview.parts[0] !== preview.parts[1] ? ` (1ª: ${formatCents(preview.parts[0])})` : ""} · `
            : ""}
          1ª parcela na fatura de {formatMonth(preview.first)}
          {n > 1 ? ` até ${formatMonth(addMonths(startOfMonth(preview.first), n - 1))}` : ""}. A despesa entra uma única vez, na data da compra.
        </p>
      ) : null}
      <details className="text-sm">
        <summary className="cursor-pointer text-muted">Mais detalhes</summary>
        <div className="mt-3 flex flex-col gap-3">
          <Row>
            <Field label="Situação">
              <Select name="status" defaultValue={tx?.status === "canceled" ? "settled" : (tx?.status ?? "settled")}>
                <option value="settled">{kind === "income" ? "Recebido" : "Pago / realizado"}</option>
                <option value="pending">Pendente</option>
                <option value="planned">Previsto</option>
              </Select>
            </Field>
            <Field label="Forma de pagamento">
              <Input name="payment_method" defaultValue={tx?.payment_method ?? ""} placeholder="Pix, débito…" />
            </Field>
          </Row>
          <Field label="Estabelecimento">
            <Input name="merchant" defaultValue={tx?.merchant ?? ""} />
          </Field>
          <Field label="Observação">
            <Textarea name="notes" defaultValue={tx?.notes ?? ""} />
          </Field>
        </div>
      </details>
      <SubmitButton>{tx ? "Salvar alterações" : "Registrar"}</SubmitButton>
    </ActionForm>
  );
}

export function TransferForm({
  accounts,
  today,
  defaultTo,
  defaultInvoice,
  defaultAmount,
}: {
  accounts: AccountLite[];
  today: string;
  defaultTo?: string;
  defaultInvoice?: string;
  defaultAmount?: number;
}) {
  const sources = accounts.filter((a) => a.kind !== "credit_card");
  const [to, setTo] = useState(defaultTo ?? accounts.find((a) => a.id !== sources[0]?.id)?.id ?? "");
  const [date, setDate] = useState(today);
  const target = accounts.find((a) => a.id === to);
  const isCard = target?.kind === "credit_card";
  const invoiceOptions = useMemo(() => {
    if (!isCard || !target?.closing_day) return [];
    const current = invoiceMonthFor(date, target.closing_day);
    return [-2, -1, 0, 1].map((i) => addMonths(current, i));
  }, [isCard, target, date]);

  if (sources.length < 1 || accounts.length < 2) {
    return <p className="text-sm text-muted">Cadastre pelo menos duas contas para transferir.</p>;
  }
  return (
    <ActionForm action={saveTransfer}>
      <Field label="Valor (R$)">
        <Input name="amount" inputMode="decimal" placeholder="0,00" defaultValue={defaultAmount ? centsToInput(defaultAmount) : ""} required className="tabular h-14 text-2xl font-semibold" />
      </Field>
      <Row>
        <Field label="De">
          <Select name="account_id" defaultValue={sources.find((s) => s.id !== to)?.id}>
            {sources.map((a) => (
              <option key={a.id} value={a.id}>
                {a.name}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Para">
          <Select name="to_account_id" value={to} onChange={(e) => setTo(e.target.value)}>
            {accounts.map((a) => (
              <option key={a.id} value={a.id}>
                {a.name}
                {a.kind === "credit_card" ? " (fatura)" : ""}
              </option>
            ))}
          </Select>
        </Field>
      </Row>
      <Row>
        <Field label="Data">
          <Input name="occurred_on" type="date" value={date} onChange={(e) => setDate(e.target.value)} required />
        </Field>
        {isCard ? (
          <Field label="Fatura paga">
            <Select name="invoice_month" defaultValue={defaultInvoice ?? invoiceOptions[1]}>
              {invoiceOptions.map((m) => (
                <option key={m} value={m}>
                  {formatMonth(m)}
                </option>
              ))}
            </Select>
          </Field>
        ) : (
          <Field label="Descrição">
            <Input name="description" placeholder="Opcional" />
          </Field>
        )}
      </Row>
      {isCard ? (
        <p className="rounded-xl bg-surface-2 px-3 py-2 text-xs text-muted">
          Pagamento de fatura não é uma nova despesa: as compras já foram contabilizadas quando foram feitas.
        </p>
      ) : (
        <p className="rounded-xl bg-surface-2 px-3 py-2 text-xs text-muted">Transferências entre suas contas não contam como receita nem despesa.</p>
      )}
      <SubmitButton>{isCard ? "Registrar pagamento" : "Transferir"}</SubmitButton>
    </ActionForm>
  );
}
