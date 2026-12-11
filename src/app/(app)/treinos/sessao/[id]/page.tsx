import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Badge, List, ListItem, Muted, PageHeader, Section, Stat } from "@/components/ui/primitives";
import { formatLong } from "@/domain/dates";
import { bestSet, durationMin, volumeKg } from "@/domain/training";
import { SessionRunner } from "@/features/training/session-runner";
import { getContext, one, rows } from "@/lib/session";
import type { Exercise, WorkoutSession, WorkoutSet } from "@/lib/types";

export const metadata: Metadata = { title: "Sessão de treino" };

export default async function SessaoPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { supabase, profile } = await getContext();
  const session = await supabase.from("workout_sessions").select("*").eq("id", id).maybeSingle().then((r) => one<WorkoutSession>(r));
  if (!session) notFound();
  const [sets, exercises] = await Promise.all([
    supabase.from("workout_sets").select("*").eq("session_id", id).order("exercise_position").order("set_number").then((r) => rows<WorkoutSet>(r)),
    supabase.from("exercises").select("id,name,muscle_group,notes,archived_at").order("name").then((r) => rows<Exercise>(r)),
  ]);
  const usedIds = [...new Set(sets.map((s) => s.exercise_id))];
  const used = exercises.filter((e) => usedIds.includes(e.id));

  if (session.status === "active") {
    // Referência da última vez para cada exercício (fora desta sessão).
    const previous: Record<string, string> = {};
    if (usedIds.length) {
      const last = await supabase
        .from("workout_sets")
        .select("exercise_id,session_id,reps,load_kg,completed_at")
        .in("exercise_id", usedIds)
        .neq("session_id", id)
        .eq("status", "done")
        .order("completed_at", { ascending: false })
        .limit(300)
        .then((r) => rows<WorkoutSet>(r));
      for (const exId of usedIds) {
        const mine = last.filter((s) => s.exercise_id === exId);
        if (!mine.length) continue;
        const sid = mine[0].session_id;
        const ss = mine.filter((s) => s.session_id === sid).reverse();
        previous[exId] = ss.map((s) => `${s.load_kg != null ? Number(s.load_kg) : "—"}×${s.reps ?? "—"}`).join(", ");
      }
    }
    return (
      <>
        <PageHeader title={session.name} subtitle="Treino em andamento" />
        <SessionRunner
          session={session}
          sets={sets}
          exercises={used}
          allExercises={exercises.filter((e) => !e.archived_at)}
          previous={previous}
          trackRir={profile.track_rir}
        />
      </>
    );
  }

  const done = sets.filter((s) => s.status === "done");
  const skipped = sets.filter((s) => s.status === "skipped").length;
  const vol = volumeKg(sets);
  let prevVol: number | null = null;
  if (session.plan_id) {
    const prev = await supabase
      .from("workout_sessions")
      .select("id")
      .eq("plan_id", session.plan_id)
      .eq("status", "finished")
      .lt("started_at", session.started_at)
      .order("started_at", { ascending: false })
      .limit(1)
      .maybeSingle()
      .then((r) => r.data as { id: string } | null);
    if (prev) {
      const ps = await supabase.from("workout_sets").select("reps,load_kg,status").eq("session_id", prev.id).then((r) => rows<WorkoutSet>(r));
      prevVol = volumeKg(ps);
    }
  }
  const byPos = new Map<number, WorkoutSet[]>();
  for (const s of sets) byPos.set(s.exercise_position, [...(byPos.get(s.exercise_position) ?? []), s]);
  const exMap = new Map(exercises.map((e) => [e.id, e]));

  return (
    <>
      <PageHeader
        title={session.name}
        subtitle={formatLong(session.session_date)}
        actions={session.status === "abandoned" ? <Badge tone="warn">Interrompido</Badge> : <Badge tone="ok">Concluído</Badge>}
      />
      <div className="mb-8 grid grid-cols-2 gap-4 rounded-2xl border border-line bg-surface p-5 sm:grid-cols-4">
        <Stat label="Duração" value={`${durationMin(session.started_at, session.finished_at)} min`} />
        <Stat label="Séries feitas" value={done.length} hint={skipped ? `${skipped} pulada(s)` : undefined} />
        <Stat label="Volume" value={vol ? `${vol.toLocaleString("pt-BR")} kg` : "—"} hint="carga × repetições" />
        <Stat
          label="vs. anterior"
          value={prevVol ? `${vol - prevVol >= 0 ? "+" : ""}${(vol - prevVol).toLocaleString("pt-BR")} kg` : "—"}
          hint={prevVol ? "mesmo treino" : "sem sessão anterior"}
        />
      </div>
      {session.notes ? (
        <Section title="Observações">
          <p className="whitespace-pre-wrap text-sm">{session.notes}</p>
        </Section>
      ) : null}
      <Section title="Exercícios">
        <List>
          {[...byPos.entries()]
            .sort(([a], [b]) => a - b)
            .map(([pos, ss]) => {
              const b = bestSet(ss);
              const ex = exMap.get(ss[0].exercise_id);
              return (
                <ListItem key={pos}>
                  <div className="min-w-0 flex-1">
                    <Link href={`/treinos/exercicios/${ss[0].exercise_id}`} className="truncate">
                      {ex?.name ?? "Exercício"}
                    </Link>
                    <Muted className="block text-xs tabular">
                      {ss.map((s) => (s.status === "done" ? `${s.load_kg != null ? Number(s.load_kg) : "—"}×${s.reps ?? "—"}` : "pulada")).join("  ·  ")}
                    </Muted>
                  </div>
                  {b?.load_kg ? <span className="text-sm tabular text-muted">melhor {Number(b.load_kg)} kg × {b.reps}</span> : null}
                </ListItem>
              );
            })}
        </List>
      </Section>
      <Link href="/treinos" className="text-sm text-accent">
        Voltar para treinos
      </Link>
    </>
  );
}
