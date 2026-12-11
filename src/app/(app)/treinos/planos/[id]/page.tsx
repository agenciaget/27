import { ArrowDown, ArrowUp } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ActionButton } from "@/components/ui/action-form";
import { Dialog } from "@/components/ui/dialog";
import { Button, Empty, List, ListItem, Muted, PageHeader, Section } from "@/components/ui/primitives";
import { archivePlan, movePlanExercise, removePlanExercise, startSession } from "@/features/training/actions";
import { PlanExerciseForm, PlanForm } from "@/features/training/forms";
import { getContext, one, rows } from "@/lib/session";
import type { Exercise, WorkoutPlan, WorkoutPlanExercise } from "@/lib/types";

export const metadata: Metadata = { title: "Treino" };

export default async function PlanoPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { supabase } = await getContext();
  const plan = await supabase.from("workout_plans").select("*").eq("id", id).maybeSingle().then((r) => one<WorkoutPlan>(r));
  if (!plan) notFound();
  const [items, exercises, active] = await Promise.all([
    supabase.from("workout_plan_exercises").select("*").eq("plan_id", id).order("position").order("created_at").then((r) => rows<WorkoutPlanExercise>(r)),
    supabase.from("exercises").select("id,name,default_sets,default_reps,default_rest_sec,archived_at").order("name").then((r) => rows<Exercise>(r)),
    supabase.from("workout_sessions").select("id").eq("status", "active").maybeSingle().then((r) => r.data),
  ]);
  const exMap = new Map(exercises.map((e) => [e.id, e]));
  const available = exercises.filter((e) => !e.archived_at);

  return (
    <>
      <PageHeader
        title={plan.name}
        subtitle={plan.description ?? undefined}
        actions={
          <>
            <Dialog title="Editar treino" trigger={<Button variant="outline">Editar</Button>}>
              <PlanForm plan={plan} />
            </Dialog>
            {!active && items.length ? <ActionButton action={startSession.bind(null, plan.id)} variant="primary" size="md">Iniciar</ActionButton> : null}
          </>
        }
      />
      <Section
        title="Exercícios"
        action={
          available.length ? (
            <Dialog title="Adicionar exercício" trigger={<Button size="sm" variant="outline">Adicionar</Button>}>
              <PlanExerciseForm planId={plan.id} exercises={available} />
            </Dialog>
          ) : null
        }
      >
        {available.length === 0 ? (
          <Empty title="Cadastre exercícios primeiro" action={<Link href="/treinos/exercicios" className="text-sm text-accent">Ir para exercícios</Link>}>
            O treino é montado a partir da sua biblioteca de exercícios.
          </Empty>
        ) : items.length ? (
          <List>
            {items.map((it, i) => (
              <ListItem key={it.id}>
                <span className="w-6 shrink-0 text-sm text-faint tabular">{i + 1}</span>
                <div className="min-w-0 flex-1">
                  <div className="truncate">{exMap.get(it.exercise_id)?.name ?? "Exercício removido"}</div>
                  <Muted className="text-xs">
                    {it.sets} × {it.reps_target} · descanso {it.rest_sec}s{it.start_load_kg ? ` · ${Number(it.start_load_kg)} kg` : ""}
                    {it.intensity ? ` · ${it.intensity}` : ""}
                  </Muted>
                </div>
                <ActionButton action={movePlanExercise.bind(null, it.id, -1)} size="icon" title="Mover para cima">
                  <ArrowUp size={14} />
                </ActionButton>
                <ActionButton action={movePlanExercise.bind(null, it.id, 1)} size="icon" title="Mover para baixo">
                  <ArrowDown size={14} />
                </ActionButton>
                <Dialog title="Editar exercício do treino" trigger={<Button variant="ghost" size="sm">Editar</Button>}>
                  <PlanExerciseForm planId={plan.id} exercises={available} item={it} />
                </Dialog>
                <ActionButton action={removePlanExercise.bind(null, it.id)} confirm="Remover do treino?">
                  Remover
                </ActionButton>
              </ListItem>
            ))}
          </List>
        ) : (
          <Muted className="text-sm">Nenhum exercício neste treino ainda.</Muted>
        )}
      </Section>
      <ActionButton action={archivePlan.bind(null, plan.id)} confirm="Arquivar este treino? As sessões já feitas são mantidas.">
        Arquivar treino
      </ActionButton>
    </>
  );
}
