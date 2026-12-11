"use client";

import { useRouter } from "next/navigation";
import { ActionForm, SubmitButton } from "@/components/ui/action-form";
import { Field, Input, Row, Select, Textarea } from "@/components/ui/primitives";
import type { Exercise, SportsActivity, WorkoutPlan, WorkoutPlanExercise } from "@/lib/types";
import { addExerciseToSession, saveActivity, saveExercise, savePlan, savePlanExercise } from "./actions";

export const MUSCLE_GROUPS = ["Peito", "Costas", "Ombros", "Bíceps", "Tríceps", "Antebraço", "Quadríceps", "Posterior", "Glúteos", "Panturrilha", "Abdômen", "Corpo inteiro", "Cardio"];

export function ExerciseForm({ exercise, restDefault = 90 }: { exercise?: Exercise; restDefault?: number }) {
  return (
    <ActionForm action={saveExercise} reset={!exercise}>
      {exercise ? <input type="hidden" name="id" value={exercise.id} /> : null}
      <Field label="Nome">
        <Input name="name" defaultValue={exercise?.name} required placeholder="Ex.: Supino inclinado com halteres" />
      </Field>
      <Row>
        <Field label="Grupo muscular">
          <Input name="muscle_group" defaultValue={exercise?.muscle_group ?? ""} list="muscle-groups" />
          <datalist id="muscle-groups">
            {MUSCLE_GROUPS.map((m) => (
              <option key={m} value={m} />
            ))}
          </datalist>
        </Field>
        <Field label="Equipamento">
          <Input name="equipment" defaultValue={exercise?.equipment ?? ""} placeholder="Halteres, máquina…" />
        </Field>
      </Row>
      <div className="grid grid-cols-3 gap-3">
        <Field label="Séries">
          <Input name="default_sets" inputMode="numeric" defaultValue={exercise?.default_sets ?? 3} required />
        </Field>
        <Field label="Repetições">
          <Input name="default_reps" defaultValue={exercise?.default_reps ?? "8-12"} required />
        </Field>
        <Field label="Descanso (s)">
          <Input name="default_rest_sec" inputMode="numeric" defaultValue={exercise?.default_rest_sec ?? restDefault} required />
        </Field>
      </div>
      <Field label="Instruções">
        <Textarea name="instructions" defaultValue={exercise?.instructions ?? ""} />
      </Field>
      <Field label="Observações">
        <Textarea name="notes" defaultValue={exercise?.notes ?? ""} />
      </Field>
      <Field label="Link de referência">
        <Input name="reference_url" type="url" defaultValue={exercise?.reference_url ?? ""} placeholder="https://" />
      </Field>
      <SubmitButton>{exercise ? "Salvar" : "Criar exercício"}</SubmitButton>
    </ActionForm>
  );
}

export function PlanForm({ plan, onCreatedHref }: { plan?: WorkoutPlan; onCreatedHref?: boolean }) {
  const router = useRouter();
  return (
    <ActionForm
      action={savePlan}
      reset={!plan}
      onSuccess={(r) => {
        if (onCreatedHref && r.id) router.push(`/treinos/planos/${r.id}`);
      }}
    >
      {plan ? <input type="hidden" name="id" value={plan.id} /> : null}
      <Field label="Nome">
        <Input name="name" defaultValue={plan?.name} required placeholder="Treino A — Peito e tríceps" />
      </Field>
      <Field label="Descrição">
        <Textarea name="description" defaultValue={plan?.description ?? ""} />
      </Field>
      <SubmitButton>{plan ? "Salvar" : "Criar treino"}</SubmitButton>
    </ActionForm>
  );
}

export function PlanExerciseForm({
  planId,
  exercises,
  item,
}: {
  planId: string;
  exercises: Pick<Exercise, "id" | "name" | "default_sets" | "default_reps" | "default_rest_sec">[];
  item?: WorkoutPlanExercise;
}) {
  return (
    <ActionForm action={savePlanExercise} reset={!item}>
      {item ? <input type="hidden" name="id" value={item.id} /> : null}
      <input type="hidden" name="plan_id" value={planId} />
      <Field label="Exercício">
        <Select name="exercise_id" defaultValue={item?.exercise_id ?? exercises[0]?.id} required>
          {exercises.map((e) => (
            <option key={e.id} value={e.id}>
              {e.name}
            </option>
          ))}
        </Select>
      </Field>
      <div className="grid grid-cols-3 gap-3">
        <Field label="Séries">
          <Input name="sets" inputMode="numeric" defaultValue={item?.sets ?? 3} required />
        </Field>
        <Field label="Repetições">
          <Input name="reps_target" defaultValue={item?.reps_target ?? "8-12"} required />
        </Field>
        <Field label="Descanso (s)">
          <Input name="rest_sec" inputMode="numeric" defaultValue={item?.rest_sec ?? 90} required />
        </Field>
      </div>
      <Row>
        <Field label="Carga inicial (kg)">
          <Input name="start_load_kg" inputMode="decimal" defaultValue={item?.start_load_kg ?? ""} />
        </Field>
        <Field label="Intensidade" hint="Ex.: até a falha, RIR 1">
          <Input name="intensity" defaultValue={item?.intensity ?? ""} />
        </Field>
      </Row>
      <Field label="Observações">
        <Input name="notes" defaultValue={item?.notes ?? ""} />
      </Field>
      <SubmitButton>{item ? "Salvar" : "Adicionar ao treino"}</SubmitButton>
    </ActionForm>
  );
}

export function SessionExerciseForm({ sessionId, exercises }: { sessionId: string; exercises: Pick<Exercise, "id" | "name">[] }) {
  return (
    <ActionForm action={addExerciseToSession}>
      <input type="hidden" name="session_id" value={sessionId} />
      <Field label="Exercício">
        <Select name="exercise_id" required>
          {exercises.map((e) => (
            <option key={e.id} value={e.id}>
              {e.name}
            </option>
          ))}
        </Select>
      </Field>
      <Field label="Séries">
        <Input name="sets" inputMode="numeric" defaultValue={3} required />
      </Field>
      <SubmitButton>Adicionar</SubmitButton>
    </ActionForm>
  );
}

export const MODALITIES = ["Tênis", "Muay thai", "Jiu-jitsu", "Corrida", "Caminhada", "Bicicleta", "Natação", "Futebol", "Yoga", "Outro"];

export function ActivityForm({ activity, today }: { activity?: SportsActivity; today: string }) {
  return (
    <ActionForm action={saveActivity} reset={!activity}>
      {activity ? <input type="hidden" name="id" value={activity.id} /> : null}
      <Field label="Modalidade">
        <Input name="modality" defaultValue={activity?.modality} required list="modalities" />
        <datalist id="modalities">
          {MODALITIES.map((m) => (
            <option key={m} value={m} />
          ))}
        </datalist>
      </Field>
      <Row>
        <Field label="Data">
          <Input name="activity_date" type="date" defaultValue={activity?.activity_date ?? today} />
        </Field>
        <Field label="Horário">
          <Input name="start_time" type="time" defaultValue={activity?.start_time?.slice(0, 5) ?? ""} />
        </Field>
      </Row>
      <Row>
        <Field label="Duração (min)">
          <Input name="duration_min" inputMode="numeric" defaultValue={activity?.duration_min ?? 60} required />
        </Field>
        <Field label="Intensidade">
          <Select name="intensity" defaultValue={activity?.intensity ?? ""}>
            <option value="">—</option>
            <option value="1">1 · muito leve</option>
            <option value="2">2 · leve</option>
            <option value="3">3 · moderada</option>
            <option value="4">4 · intensa</option>
            <option value="5">5 · máxima</option>
          </Select>
        </Field>
      </Row>
      <Field label="Local">
        <Input name="location" defaultValue={activity?.location ?? ""} />
      </Field>
      <Field label="Observações">
        <Textarea name="notes" defaultValue={activity?.notes ?? ""} />
      </Field>
      <SubmitButton>{activity ? "Salvar" : "Registrar atividade"}</SubmitButton>
    </ActionForm>
  );
}
