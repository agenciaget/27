"use client";

import { useRouter } from "next/navigation";
import { ActionForm, SubmitButton } from "@/components/ui/action-form";
import { Field, Input, Row } from "@/components/ui/primitives";
import type { FoodItem } from "@/lib/types";
import { editFood } from "./actions";

export function FoodEditForm({ food }: { food: FoodItem }) {
  const router = useRouter();
  const v = (n: number | null) => (n === null ? "" : String(Number(n)));
  return (
    <ActionForm
      action={editFood}
      reset={false}
      onSuccess={(r) => {
        if (r.id && r.id !== food.id) router.push(`/saude/alimentos/${r.id}`);
      }}
    >
      <input type="hidden" name="id" value={food.id} />
      {food.user_id === null ? (
        <p className="rounded-xl bg-surface-2 px-3 py-2 text-xs text-muted">
          A base de referência não é alterada. Será criada uma cópia sua, marcada como editada e ligada ao original.
        </p>
      ) : null}
      <Field label="Nome">
        <Input name="name" defaultValue={food.name} required />
      </Field>
      <p className="text-xs text-muted">Valores por 100 {food.base_unit}. Deixe vazio quando não souber.</p>
      <Row>
        <Field label="kcal">
          <Input name="kcal" inputMode="decimal" defaultValue={v(food.kcal)} />
        </Field>
        <Field label="Proteínas (g)">
          <Input name="protein_g" inputMode="decimal" defaultValue={v(food.protein_g)} />
        </Field>
      </Row>
      <Row>
        <Field label="Carboidratos (g)">
          <Input name="carb_g" inputMode="decimal" defaultValue={v(food.carb_g)} />
        </Field>
        <Field label="Gorduras (g)">
          <Input name="fat_g" inputMode="decimal" defaultValue={v(food.fat_g)} />
        </Field>
      </Row>
      <Row>
        <Field label="Fibras (g)">
          <Input name="fiber_g" inputMode="decimal" defaultValue={v(food.fiber_g)} />
        </Field>
        <Field label="Sódio (mg)">
          <Input name="sodium_mg" inputMode="decimal" defaultValue={v(food.sodium_mg)} />
        </Field>
      </Row>
      <Field label="Motivo da correção">
        <Input name="reason" placeholder="Ex.: conforme rótulo da marca X" />
      </Field>
      <SubmitButton>Salvar</SubmitButton>
    </ActionForm>
  );
}
