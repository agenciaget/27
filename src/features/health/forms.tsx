"use client";

import { ActionForm, SubmitButton } from "@/components/ui/action-form";
import { Field, Input, Row, Select, Textarea } from "@/components/ui/primitives";
import type { EnergyEstimate } from "@/domain/nutrition";
import type { NutritionTarget, Profile } from "@/lib/types";
import { addPortion, createLabelFood, saveBodyMetric, saveBodyProfile, saveNutritionTarget } from "./actions";

export function BodyProfileForm({ profile }: { profile: Profile }) {
  return (
    <ActionForm action={saveBodyProfile} reset={false}>
      <Row>
        <Field label="Data de nascimento">
          <Input name="birth_date" type="date" defaultValue={profile.birth_date ?? ""} />
        </Field>
        <Field label="Sexo (para estimativa)">
          <Select name="sex" defaultValue={profile.sex ?? ""}>
            <option value="">Não informar</option>
            <option value="male">Masculino</option>
            <option value="female">Feminino</option>
          </Select>
        </Field>
      </Row>
      <Row>
        <Field label="Altura (cm)">
          <Input name="height_cm" inputMode="decimal" defaultValue={profile.height_cm ?? ""} />
        </Field>
        <Field label="Objetivo corporal">
          <Select name="body_goal" defaultValue={profile.body_goal}>
            <option value="gain">Ganhar peso / massa</option>
            <option value="maintain">Manter</option>
            <option value="lose">Reduzir peso</option>
          </Select>
        </Field>
      </Row>
      <Field label="Nível de atividade">
        <Select name="activity_level" defaultValue={profile.activity_level}>
          <option value="sedentary">Sedentário</option>
          <option value="light">Leve (1–3×/semana)</option>
          <option value="moderate">Moderado (3–5×/semana)</option>
          <option value="active">Alto (6–7×/semana)</option>
          <option value="very_active">Muito alto (2×/dia ou trabalho físico)</option>
        </Select>
      </Field>
      <SubmitButton size="md" variant="secondary">Salvar perfil</SubmitButton>
    </ActionForm>
  );
}

export function WeightForm({ today }: { today: string }) {
  return (
    <ActionForm action={saveBodyMetric}>
      <Row>
        <Field label="Peso (kg)">
          <Input name="weight_kg" inputMode="decimal" required />
        </Field>
        <Field label="Data">
          <Input name="measured_on" type="date" defaultValue={today} />
        </Field>
      </Row>
      <Row>
        <Field label="% gordura (opcional)">
          <Input name="body_fat_pct" inputMode="decimal" />
        </Field>
        <Field label="Cintura cm (opcional)">
          <Input name="waist_cm" inputMode="decimal" />
        </Field>
      </Row>
      <SubmitButton>Registrar</SubmitButton>
    </ActionForm>
  );
}

export function TargetForm({ current, estimate }: { current?: NutritionTarget; estimate?: EnergyEstimate | null }) {
  const base = estimate
    ? { kcal: estimate.targetKcal, protein_g: estimate.protein_g, carb_g: estimate.carb_g, fat_g: estimate.fat_g, source: "estimate" as const }
    : current
      ? { kcal: current.kcal, protein_g: current.protein_g, carb_g: current.carb_g, fat_g: current.fat_g, source: current.source }
      : { kcal: "", protein_g: "", carb_g: "", fat_g: "", source: "manual" as const };
  return (
    <ActionForm action={saveNutritionTarget} reset={false}>
      {estimate ? (
        <p className="rounded-xl bg-warn-soft px-3 py-2 text-xs text-warn">
          Valores sugeridos por {estimate.method.toLowerCase()} (TMB {estimate.bmr} kcal, gasto estimado {estimate.tdee} kcal). São uma
          estimativa, não uma prescrição — ajuste livremente ou use a orientação de um nutricionista.
        </p>
      ) : null}
      <Row>
        <Field label="Calorias (kcal/dia)">
          <Input name="kcal" inputMode="numeric" defaultValue={base.kcal ?? ""} required />
        </Field>
        <Field label="Proteína (g)">
          <Input name="protein_g" inputMode="decimal" defaultValue={base.protein_g ?? ""} />
        </Field>
      </Row>
      <Row>
        <Field label="Carboidratos (g)">
          <Input name="carb_g" inputMode="decimal" defaultValue={base.carb_g ?? ""} />
        </Field>
        <Field label="Gorduras (g)">
          <Input name="fat_g" inputMode="decimal" defaultValue={base.fat_g ?? ""} />
        </Field>
      </Row>
      <Field label="Origem da meta">
        <Select name="source" defaultValue={base.source}>
          <option value="estimate">Estimativa do sistema</option>
          <option value="professional">Orientação profissional</option>
          <option value="manual">Definição manual</option>
        </Select>
      </Field>
      <Field label="Observação">
        <Textarea name="notes" defaultValue={current?.notes ?? ""} />
      </Field>
      <SubmitButton>Salvar meta a partir de hoje</SubmitButton>
    </ActionForm>
  );
}

export function LabelFoodForm() {
  return (
    <ActionForm action={createLabelFood}>
      <p className="text-xs text-muted">Copie os valores da tabela nutricional da embalagem, exatamente como aparecem para a porção indicada.</p>
      <Field label="Nome do produto">
        <Input name="name" required />
      </Field>
      <Row>
        <Field label="Marca">
          <Input name="brand" />
        </Field>
        <Field label="Medida">
          <Select name="base_unit" defaultValue="g">
            <option value="g">gramas</option>
            <option value="ml">mililitros</option>
          </Select>
        </Field>
      </Row>
      <Row>
        <Field label="Porção do rótulo (g ou ml)">
          <Input name="serving_amount" inputMode="decimal" required placeholder="30" />
        </Field>
        <Field label="Nome da porção" hint="Ex.: 2 fatias, 1 copo">
          <Input name="serving_label" />
        </Field>
      </Row>
      <Row>
        <Field label="Calorias (kcal)">
          <Input name="kcal" inputMode="decimal" required />
        </Field>
        <Field label="Proteínas (g)">
          <Input name="protein_g" inputMode="decimal" />
        </Field>
      </Row>
      <Row>
        <Field label="Carboidratos (g)">
          <Input name="carb_g" inputMode="decimal" />
        </Field>
        <Field label="Gorduras totais (g)">
          <Input name="fat_g" inputMode="decimal" />
        </Field>
      </Row>
      <Row>
        <Field label="Fibras (g)">
          <Input name="fiber_g" inputMode="decimal" />
        </Field>
        <Field label="Sódio (mg)">
          <Input name="sodium_mg" inputMode="decimal" />
        </Field>
      </Row>
      <input type="hidden" name="preparation" value="industrialized" />
      <SubmitButton>Cadastrar alimento</SubmitButton>
    </ActionForm>
  );
}

export function PortionForm({ foodId, unit }: { foodId: string; unit: string }) {
  return (
    <ActionForm action={addPortion} className="sm:flex-row sm:items-end">
      <input type="hidden" name="food_id" value={foodId} />
      <Field label="Medida" className="flex-1">
        <Input name="label" required placeholder="1 fatia, 1 unidade média, 1 colher de sopa…" />
      </Field>
      <Field label={`Peso (${unit})`} className="sm:w-28">
        <Input name="amount" inputMode="decimal" required />
      </Field>
      <Field label="Origem" className="sm:w-36">
        <Select name="source" defaultValue="user">
          <option value="user">Pesei / medi</option>
          <option value="label">Rótulo</option>
        </Select>
      </Field>
      <SubmitButton size="md" variant="secondary">Adicionar</SubmitButton>
    </ActionForm>
  );
}
