import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ActionButton } from "@/components/ui/action-form";
import { LineChart } from "@/components/ui/charts";
import { Dialog } from "@/components/ui/dialog";
import { Button, List, ListItem, Muted, PageHeader, Section, Stat } from "@/components/ui/primitives";
import { formatShort } from "@/domain/dates";
import { bestSet, estimated1RM } from "@/domain/training";
import { archiveExercise } from "@/features/training/actions";
import { ExerciseForm } from "@/features/training/forms";
import { getContext, one, rows } from "@/lib/session";
import type { Exercise, WorkoutSet } from "@/lib/types";

export const metadata: Metadata = { title: "Exercício" };

type SetWithSession = WorkoutSet & { workout_sessions: { session_date: string } };

export default async function ExercicioPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { supabase } = await getContext();
  const exercise = await supabase.from("exercises").select("*").eq("id", id).maybeSingle().then((r) => one<Exercise>(r));
  if (!exercise) notFound();
  const sets = await supabase
    .from("workout_sets")
    .select("*, workout_sessions!inner(session_date)")
    .eq("exercise_id", id)
    .eq("status", "done")
    .order("completed_at", { ascending: true })
    .limit(1000)
    .then((r) => rows<SetWithSession>(r));

  const byDay = new Map<string, SetWithSession[]>();
  for (const s of sets) byDay.set(s.workout_sessions.session_date, [...(byDay.get(s.workout_sessions.session_date) ?? []), s]);
  const days = [...byDay.entries()].sort(([a], [b]) => a.localeCompare(b));
  const loadPoints = days
    .map(([d, ss]) => ({ x: d, label: formatShort(d), y: Math.max(0, ...ss.map((s) => Number(s.load_kg ?? 0))) }))
    .filter((p) => p.y > 0);
  const rmPoints = days
    .map(([d, ss]) => {
      const b = bestSet(ss);
      const rm = b && b.load_kg && b.reps ? estimated1RM(Number(b.load_kg), b.reps) : null;
      return rm ? { x: d, label: formatShort(d), y: rm } : null;
    })
    .filter((p): p is { x: string; label: string; y: number } => p !== null);
  const best = bestSet(sets);

  return (
    <>
      <PageHeader
        title={exercise.name}
        subtitle={[exercise.muscle_group, exercise.equipment].filter(Boolean).join(" · ") || undefined}
        actions={
          <>
            <Dialog title="Editar exercício" trigger={<Button variant="outline">Editar</Button>}>
              <ExerciseForm exercise={exercise} />
            </Dialog>
            <ActionButton action={archiveExercise.bind(null, exercise.id)} confirm="Arquivar este exercício? O histórico é mantido.">
              Arquivar
            </ActionButton>
          </>
        }
      />
      <div className="mb-8 grid grid-cols-3 gap-4 rounded-2xl border border-line bg-surface p-5">
        <Stat label="Sessões" value={days.length} />
        <Stat label="Melhor série" value={best?.load_kg ? `${Number(best.load_kg)} kg × ${best.reps}` : "—"} />
        <Stat label="1RM estimado" value={rmPoints.length ? `${Math.max(...rmPoints.map((p) => p.y))} kg` : "—"} hint="fórmula de Epley" />
      </div>
      {exercise.instructions || exercise.notes || exercise.reference_url ? (
        <Section title="Execução">
          {exercise.instructions ? <p className="whitespace-pre-wrap text-sm">{exercise.instructions}</p> : null}
          {exercise.notes ? <p className="mt-2 whitespace-pre-wrap text-sm text-muted">{exercise.notes}</p> : null}
          {exercise.reference_url ? (
            <a href={exercise.reference_url} target="_blank" rel="noreferrer" className="mt-2 inline-block text-sm text-accent">
              Ver referência
            </a>
          ) : null}
        </Section>
      ) : null}
      <Section title="Carga máxima por sessão">
        <LineChart points={loadPoints} label="Carga máxima por sessão" format={(v) => `${v} kg`} />
      </Section>
      <Section title="1RM estimado">
        <LineChart points={rmPoints} label="1RM estimado por sessão" format={(v) => `${v} kg`} />
        <Muted className="mt-1 block text-xs">Estimativa calculada a partir da melhor série; não substitui um teste real.</Muted>
      </Section>
      <Section title="Histórico">
        {days.length ? (
          <List>
            {[...days].reverse().slice(0, 20).map(([d, ss]) => (
              <ListItem key={d}>
                <span className="w-20 shrink-0 text-sm text-muted">{formatShort(d)}</span>
                <span className="min-w-0 flex-1 text-sm tabular">
                  {ss.map((s) => `${s.load_kg != null ? Number(s.load_kg) : "—"}×${s.reps ?? "—"}`).join("  ·  ")}
                </span>
              </ListItem>
            ))}
          </List>
        ) : (
          <Muted className="text-sm">Ainda não há séries concluídas para este exercício.</Muted>
        )}
      </Section>
    </>
  );
}
