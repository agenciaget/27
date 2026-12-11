import type { Metadata } from "next";
import Link from "next/link";
import { BarList, Columns } from "@/components/ui/charts";
import { List, ListItem, Muted, PageHeader, Section } from "@/components/ui/primitives";
import { addDays, formatShort, startOfWeek } from "@/domain/dates";
import { volumeKg } from "@/domain/training";
import { getContext, rows } from "@/lib/session";
import type { SportsActivity, WorkoutSession, WorkoutSet } from "@/lib/types";

export const metadata: Metadata = { title: "Histórico de treinos" };

type SetEx = Pick<WorkoutSet, "session_id" | "reps" | "load_kg" | "status"> & { exercises: { muscle_group: string | null } | null };

export default async function HistoricoTreinosPage() {
  const { supabase, today } = await getContext();
  const from = addDays(today, -83); // 12 semanas
  const [sessions, activities] = await Promise.all([
    supabase.from("workout_sessions").select("*").neq("status", "active").gte("session_date", from).order("session_date", { ascending: false }).then((r) => rows<WorkoutSession>(r)),
    supabase.from("sports_activities").select("*").gte("activity_date", from).order("activity_date", { ascending: false }).then((r) => rows<SportsActivity>(r)),
  ]);
  const ids = sessions.map((s) => s.id);
  const sets = ids.length
    ? await supabase.from("workout_sets").select("session_id,reps,load_kg,status,exercises(muscle_group)").in("session_id", ids).then((r) => rows<SetEx>(r))
    : [];

  const weeks = Array.from({ length: 12 }, (_, i) => startOfWeek(addDays(today, -7 * (11 - i))));
  const perWeek = weeks.map((w) => {
    const end = addDays(w, 7);
    const n = sessions.filter((s) => s.status === "finished" && s.session_date >= w && s.session_date < end).length + activities.filter((a) => a.activity_date >= w && a.activity_date < end).length;
    return { label: formatShort(w), value: n };
  });

  const recentIds = new Set(sessions.filter((s) => s.session_date >= addDays(today, -29)).map((s) => s.id));
  const muscle = new Map<string, number>();
  for (const s of sets) {
    if (!recentIds.has(s.session_id) || s.status !== "done") continue;
    const g = s.exercises?.muscle_group || "Sem grupo";
    muscle.set(g, (muscle.get(g) ?? 0) + 1);
  }
  const modality = new Map<string, number>();
  for (const a of activities) modality.set(a.modality, (modality.get(a.modality) ?? 0) + a.duration_min);

  return (
    <>
      <PageHeader title="Histórico" subtitle="Últimas 12 semanas" />
      <Section title="Sessões por semana">
        <div className="rounded-2xl border border-line bg-surface p-5">
          <Columns items={perWeek} format={(v) => `${v} sessão(ões)`} />
          <Muted className="mt-2 block text-xs">Inclui musculação concluída e outras atividades.</Muted>
        </div>
      </Section>
      <Section title="Séries por grupo muscular (30 dias)">
        {muscle.size ? (
          <BarList items={[...muscle].sort((a, b) => b[1] - a[1]).map(([label, value]) => ({ label, value }))} format={(v) => `${v} séries`} />
        ) : (
          <Muted className="text-sm">Sem séries concluídas nos últimos 30 dias.</Muted>
        )}
      </Section>
      {modality.size ? (
        <Section title="Outras atividades (minutos)">
          <BarList items={[...modality].sort((a, b) => b[1] - a[1]).map(([label, value]) => ({ label, value, tone: "neutral" as const }))} format={(v) => `${v} min`} />
        </Section>
      ) : null}
      <Section title="Sessões">
        {sessions.length ? (
          <List>
            {sessions.map((s) => {
              const vol = volumeKg(sets.filter((x) => x.session_id === s.id));
              return (
                <ListItem key={s.id}>
                  <Link href={`/treinos/sessao/${s.id}`} className="min-w-0 flex-1">
                    <div className="truncate">{s.name}</div>
                    <Muted className="text-xs">
                      {formatShort(s.session_date)}
                      {vol ? ` · ${vol.toLocaleString("pt-BR")} kg` : ""}
                      {s.status === "abandoned" ? " · interrompido" : ""}
                    </Muted>
                  </Link>
                </ListItem>
              );
            })}
          </List>
        ) : (
          <Muted className="text-sm">Nenhuma sessão no período.</Muted>
        )}
      </Section>
    </>
  );
}
