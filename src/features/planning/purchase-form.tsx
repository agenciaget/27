"use client";

import { ActionForm, SubmitButton } from "@/components/ui/action-form";
import { Field, Input, Row, Select, Textarea } from "@/components/ui/primitives";
import { centsToInput } from "@/domain/money";
import type { FinancialGoal, PlannedPurchase } from "@/lib/types";
import { savePurchase } from "./actions";

export function PurchaseForm({ item, goals }: { item?: PlannedPurchase; goals: Pick<FinancialGoal, "id" | "name">[] }) {
  return (
    <ActionForm action={savePurchase} reset={!item}>
      {item ? <input type="hidden" name="id" value={item.id} /> : null}
      <Field label="Nome">
        <Input name="name" defaultValue={item?.name} required maxLength={150} />
      </Field>
      <Row>
        <Field label="Categoria">
          <Input name="category" defaultValue={item?.category ?? ""} placeholder="Viagem, eletrônico…" />
        </Field>
        <Field label="Valor estimado (R$)">
          <Input name="estimated_cents" inputMode="decimal" defaultValue={centsToInput(item?.estimated_cents)} />
        </Field>
      </Row>
      <Row>
        <Field label="Data desejada">
          <Input name="desired_date" type="date" defaultValue={item?.desired_date ?? ""} />
        </Field>
        <Field label="Ocasião">
          <Input name="occasion" defaultValue={item?.occasion ?? ""} placeholder="Aniversário, férias…" />
        </Field>
      </Row>
      <Row>
        <Field label="Prioridade">
          <Select name="priority" defaultValue={String(item?.priority ?? 2)}>
            <option value="1">Alta</option>
            <option value="2">Normal</option>
            <option value="3">Baixa</option>
          </Select>
        </Field>
        <Field label="Situação">
          <Select name="status" defaultValue={item?.status ?? "idea"}>
            <option value="idea">Ideia</option>
            <option value="planned">Planejado</option>
            <option value="saving">Economizando</option>
            <option value="done">Comprado / realizado</option>
            <option value="canceled">Cancelado</option>
          </Select>
        </Field>
      </Row>
      {goals.length ? (
        <Field label="Meta financeira">
          <Select name="financial_goal_id" defaultValue={item?.financial_goal_id ?? ""}>
            <option value="">—</option>
            {goals.map((g) => (
              <option key={g.id} value={g.id}>
                {g.name}
              </option>
            ))}
          </Select>
        </Field>
      ) : null}
      <Field label="Notas">
        <Textarea name="notes" defaultValue={item?.notes ?? ""} />
      </Field>
      <SubmitButton>{item ? "Salvar" : "Adicionar"}</SubmitButton>
    </ActionForm>
  );
}
