"use client";

import { useState } from "react";
import { ActionForm, SubmitButton } from "@/components/ui/action-form";
import { Field, Input, Row, Select, Textarea } from "@/components/ui/primitives";
import { centsToInput } from "@/domain/money";
import type { Category, FinancialAccount, FinancialGoal, NetWorthItem, RecurringRule } from "@/lib/types";
import {
  addContribution,
  addValuation,
  saveAccount,
  saveCategory,
  saveFinancialGoal,
  saveNetWorthItem,
  saveRecurringRule,
} from "./actions";
import type { AccountLite, CategoryLite } from "./forms";

const KINDS: [FinancialAccount["kind"], string][] = [
  ["checking", "Conta corrente"],
  ["digital", "Conta digital"],
  ["cash", "Dinheiro"],
  ["savings", "Poupança / reserva"],
  ["investment", "Investimento"],
  ["credit_card", "Cartão de crédito"],
  ["other", "Outra"],
];

export function AccountForm({ account, accounts }: { account?: FinancialAccount; accounts: AccountLite[] }) {
  const [kind, setKind] = useState<FinancialAccount["kind"]>(account?.kind ?? "checking");
  const isCard = kind === "credit_card";
  return (
    <ActionForm action={saveAccount} reset={!account}>
      {account ? <input type="hidden" name="id" value={account.id} /> : null}
      <Row>
        <Field label="Nome">
          <Input name="name" defaultValue={account?.name} required placeholder="Nubank, Itaú…" />
        </Field>
        <Field label="Tipo">
          <Select name="kind" value={kind} onChange={(e) => setKind(e.target.value as FinancialAccount["kind"])} disabled={!!account}>
            {KINDS.map(([v, l]) => (
              <option key={v} value={v}>
                {l}
              </option>
            ))}
          </Select>
          {account ? <input type="hidden" name="kind" value={kind} /> : null}
        </Field>
      </Row>
      <Field label="Instituição">
        <Input name="institution" defaultValue={account?.institution ?? ""} />
      </Field>
      {isCard ? (
        <>
          <Row>
            <Field label="Dia de fechamento">
              <Input name="closing_day" inputMode="numeric" defaultValue={account?.closing_day ?? ""} required />
            </Field>
            <Field label="Dia de vencimento">
              <Input name="due_day" inputMode="numeric" defaultValue={account?.due_day ?? ""} required />
            </Field>
          </Row>
          <Row>
            <Field label="Limite (R$)">
              <Input name="credit_limit" inputMode="decimal" defaultValue={centsToInput(account?.credit_limit_cents)} />
            </Field>
            <Field label="Conta que paga a fatura">
              <Select name="payment_account_id" defaultValue={account?.payment_account_id ?? ""}>
                <option value="">—</option>
                {accounts
                  .filter((a) => a.kind !== "credit_card")
                  .map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name}
                    </option>
                  ))}
              </Select>
            </Field>
          </Row>
          <p className="text-xs text-muted">Compras feitas no dia do fechamento ou depois entram na fatura seguinte.</p>
        </>
      ) : (
        <Field label="Saldo inicial (R$)" hint="Saldo na data em que você começou a registrar. Use negativo se estiver devedor.">
          <Input name="opening_balance" inputMode="decimal" defaultValue={centsToInput(account?.opening_balance_cents)} />
        </Field>
      )}
      <SubmitButton>{account ? "Salvar" : "Cadastrar"}</SubmitButton>
    </ActionForm>
  );
}

export function CategoryForm({ category, categories, kind = "expense" }: { category?: Category; categories: CategoryLite[]; kind?: "expense" | "income" }) {
  const [k, setK] = useState(category?.kind ?? kind);
  return (
    <ActionForm action={saveCategory} reset={!category}>
      {category ? <input type="hidden" name="id" value={category.id} /> : null}
      <Row>
        <Field label="Nome">
          <Input name="name" defaultValue={category?.name} required />
        </Field>
        <Field label="Tipo">
          <Select name="kind" value={k} onChange={(e) => setK(e.target.value as "expense" | "income")}>
            <option value="expense">Despesa</option>
            <option value="income">Receita</option>
          </Select>
        </Field>
      </Row>
      <Field label="Categoria-mãe" hint="Opcional: crie subcategorias (ex.: Transporte › Uber)">
        <Select name="parent_id" defaultValue={category?.parent_id ?? ""}>
          <option value="">Nenhuma</option>
          {categories
            .filter((c) => c.kind === k && !c.parent_id && c.id !== category?.id)
            .map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
        </Select>
      </Field>
      {k === "expense" ? (
        <Row>
          <Field label="Essencial?">
            <Select name="essential" defaultValue={category?.essential == null ? "" : String(category.essential)}>
              <option value="">Não classificado</option>
              <option value="true">Essencial</option>
              <option value="false">Não essencial</option>
            </Select>
          </Field>
          <Field label="Orçamento mensal (R$)">
            <Input name="monthly_budget" inputMode="decimal" defaultValue={centsToInput(category?.monthly_budget_cents)} />
          </Field>
        </Row>
      ) : null}
      <SubmitButton>{category ? "Salvar" : "Criar categoria"}</SubmitButton>
    </ActionForm>
  );
}

export function RecurringRuleForm({
  rule,
  accounts,
  categories,
  today,
}: {
  rule?: RecurringRule;
  accounts: AccountLite[];
  categories: CategoryLite[];
  today: string;
}) {
  const [kind, setKind] = useState<"expense" | "income">(rule?.kind ?? "expense");
  return (
    <ActionForm action={saveRecurringRule} reset={!rule}>
      {rule ? <input type="hidden" name="id" value={rule.id} /> : null}
      <Row>
        <Field label="Tipo">
          <Select name="kind" value={kind} onChange={(e) => setKind(e.target.value as "expense" | "income")}>
            <option value="expense">Despesa</option>
            <option value="income">Receita</option>
          </Select>
        </Field>
        <Field label="Valor (R$)">
          <Input name="amount" inputMode="decimal" defaultValue={centsToInput(rule?.amount_cents)} required />
        </Field>
      </Row>
      <Field label="Descrição">
        <Input name="description" defaultValue={rule?.description} required placeholder="Aluguel, academia, salário…" />
      </Field>
      <Row>
        <Field label="Conta">
          <Select name="account_id" defaultValue={rule?.account_id}>
            {accounts
              .filter((a) => kind === "expense" || a.kind !== "credit_card")
              .map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name}
                </option>
              ))}
          </Select>
        </Field>
        <Field label="Categoria">
          <Select name="category_id" defaultValue={rule?.category_id ?? ""}>
            <option value="">—</option>
            {categories
              .filter((c) => c.kind === kind)
              .map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
          </Select>
        </Field>
      </Row>
      <div className="grid grid-cols-3 gap-3">
        <Field label="Frequência">
          <Select name="frequency" defaultValue={rule?.frequency ?? "monthly"}>
            <option value="monthly">Mensal</option>
            <option value="weekly">Semanal</option>
            <option value="yearly">Anual</option>
          </Select>
        </Field>
        <Field label="Primeira data">
          <Input name="start_date" type="date" defaultValue={rule?.start_date ?? today} required />
        </Field>
        <Field label="Até (opcional)">
          <Input name="end_date" type="date" defaultValue={rule?.end_date ?? ""} />
        </Field>
      </div>
      <p className="text-xs text-muted">Os próximos 90 dias viram lançamentos “previstos”. Confirme cada um quando acontecer.</p>
      <SubmitButton>{rule ? "Salvar" : "Criar recorrência"}</SubmitButton>
    </ActionForm>
  );
}

export function NetWorthItemForm({ item, today }: { item?: NetWorthItem; today: string }) {
  const [kind, setKind] = useState<"asset" | "liability">(item?.kind ?? "asset");
  const types = kind === "asset" ? ["cash", "investment", "property", "vehicle", "receivable", "other"] : ["loan", "financing", "card", "other"];
  const label: Record<string, string> = {
    cash: "Dinheiro / reserva",
    investment: "Investimento",
    property: "Imóvel",
    vehicle: "Veículo",
    receivable: "Valor a receber",
    loan: "Empréstimo",
    financing: "Financiamento",
    card: "Cartão",
    other: "Outro",
  };
  return (
    <ActionForm action={saveNetWorthItem} reset={!item}>
      {item ? <input type="hidden" name="id" value={item.id} /> : null}
      <Row>
        <Field label="Natureza">
          <Select name="kind" value={kind} onChange={(e) => setKind(e.target.value as "asset" | "liability")}>
            <option value="asset">Bem / ativo</option>
            <option value="liability">Dívida / passivo</option>
          </Select>
        </Field>
        <Field label="Tipo">
          <Select name="type" defaultValue={item?.type ?? types[0]} key={kind}>
            {types.map((t) => (
              <option key={t} value={t}>
                {label[t]}
              </option>
            ))}
          </Select>
        </Field>
      </Row>
      <Field label="Nome">
        <Input name="name" defaultValue={item?.name} required placeholder="Tesouro Selic, Carro, Financiamento…" />
      </Field>
      <Field label="Instituição">
        <Input name="institution" defaultValue={item?.institution ?? ""} />
      </Field>
      {!item ? (
        <Row>
          <Field label="Valor atual (R$)">
            <Input name="value" inputMode="decimal" />
          </Field>
          <Field label="Data do valor">
            <Input name="valued_on" type="date" defaultValue={today} />
          </Field>
        </Row>
      ) : null}
      <Field label="Observações">
        <Textarea name="notes" defaultValue={item?.notes ?? ""} />
      </Field>
      <SubmitButton>{item ? "Salvar" : "Adicionar"}</SubmitButton>
    </ActionForm>
  );
}

export function ValuationForm({ itemId, today }: { itemId: string; today: string }) {
  return (
    <ActionForm action={addValuation}>
      <input type="hidden" name="item_id" value={itemId} />
      <Row>
        <Field label="Valor (R$)">
          <Input name="value" inputMode="decimal" required />
        </Field>
        <Field label="Data">
          <Input name="valued_on" type="date" defaultValue={today} />
        </Field>
      </Row>
      <SubmitButton>Atualizar valor</SubmitButton>
    </ActionForm>
  );
}

export function FinancialGoalForm({ goal, accounts }: { goal?: FinancialGoal; accounts: AccountLite[] }) {
  return (
    <ActionForm action={saveFinancialGoal} reset={!goal}>
      {goal ? <input type="hidden" name="id" value={goal.id} /> : null}
      <Field label="Nome">
        <Input name="name" defaultValue={goal?.name} required placeholder="Reserva de emergência, viagem…" />
      </Field>
      <Row>
        <Field label="Valor-alvo (R$)">
          <Input name="target" inputMode="decimal" defaultValue={centsToInput(goal?.target_cents)} required />
        </Field>
        <Field label="Prazo">
          <Input name="due_date" type="date" defaultValue={goal?.due_date ?? ""} />
        </Field>
      </Row>
      <Field label="Conta vinculada" hint="Opcional: onde o dinheiro fica guardado">
        <Select name="account_id" defaultValue={goal?.account_id ?? ""}>
          <option value="">—</option>
          {accounts
            .filter((a) => a.kind !== "credit_card")
            .map((a) => (
              <option key={a.id} value={a.id}>
                {a.name}
              </option>
            ))}
        </Select>
      </Field>
      <Field label="Observações">
        <Textarea name="notes" defaultValue={goal?.notes ?? ""} />
      </Field>
      <SubmitButton>{goal ? "Salvar" : "Criar meta"}</SubmitButton>
    </ActionForm>
  );
}

export function ContributionForm({ goalId, today }: { goalId: string; today: string }) {
  return (
    <ActionForm action={addContribution}>
      <input type="hidden" name="goal_id" value={goalId} />
      <Row>
        <Field label="Movimento">
          <Select name="direction" defaultValue="in">
            <option value="in">Aporte</option>
            <option value="out">Retirada</option>
          </Select>
        </Field>
        <Field label="Valor (R$)">
          <Input name="amount" inputMode="decimal" required />
        </Field>
      </Row>
      <Row>
        <Field label="Data">
          <Input name="contributed_on" type="date" defaultValue={today} />
        </Field>
        <Field label="Nota">
          <Input name="note" />
        </Field>
      </Row>
      <SubmitButton>Registrar</SubmitButton>
    </ActionForm>
  );
}
