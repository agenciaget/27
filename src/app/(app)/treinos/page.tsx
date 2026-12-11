import type { Metadata } from "next";
import Link from "next/link";
import { ActionButton } from "@/components/ui/action-form";
import { Dialog } from "@/components/ui/dialog";
import { Badge, Button, Empty, LinkButton, List, ListItem, Muted, PageHeader, Section, Stat } from "@/components/ui/primitives";
import { addDays, formatShort, startOfWeek } from "@/domain/dates";
import { durationMin, volumeKg } from "@/domain/training";
import { deleteActivity, startSession } from "@/features/training/actions";
import { ActivityForm, PlanForm } from "@/features/training/forms";
import { getContext, rows } from "@/lib/session";
import type { SportsActivity, WorkoutPlan, WorkoutPlanExercise, WorkoutSession, WorkoutSet } from "@/lib/types";

export const metadata: Metadata = { title: "Treinos" };

export default async function TreinosPage() {
  const { supabase, today } = await getContext();
  const weekStart = startOfWeek(today);
  const [plans, planItems, sessions, activities] = await Promise.all([
    supabase.from("workout_plans").select("*").is("archived_at", null).order("position").order("created_at").then((r) => rows<WorkoutPlan>(r)),
    supabase.from("workout_plan_exercises").select("plan_id,id").then((r) => rows<Pick<WorkoutPlanExercise, "plan_id" | "id">>(r)),
    supabase.from("workout_sessions").select("*").order("started_at", { ascending: false }).limit(12).then((r) => rows<WorkoutSession>(r)),
    supabase.from("sports_activities").select("*").gte("activity_date", addDays(today, -60)).order("activity_date", { ascending: false }).then((r) => rows<SportsActivity>(r)),
  ]);
  const sessionIds = sessions.map((s) => s.id);
  const sets = sessionIds.length
    ? await supabase.from("workout_sets").select("session_id,reps,load_kg,status").in("session_id", sessionIds).then((r) => rows<WorkoutSet>(r))
    : [];
  const active = sessions.find((s) => s.status === "active");
  const lastByPlan = new Map<string, string>();
  for (const s of sessions) if (s.plan_id && s.status === "finished" && !lastByPlan.has(s.plan_id)) lastByPlan.set(s.plan_id, s.session_date);

  const weekSessions = sessions.filter((s) => s.status === "finished" && s.session_date >= weekStart).length;
  const weekActivities = activities.filter((a) => a.activity_date >= weekStart);
  const weekMinutes = weekActivities.reduce((s, a) => s + a.duration_min, 0);

  return (
    <>
      <PageHeader
        title="Treinos"
        subtitle="Planeje, execute e acompanhe a evolução."
        actions={
          <Dialog title="Novo treino" trigger={<Button>Novo treino</Button>}>
            <PlanForm onCreatedHref />
          </Dialog>
        }
      />

      <div className="mb-8 grid grid-cols-3 gap-4 rounded-2xl border border-line bg-surface p-5">
        <Stat label="Musculação na semana" value={weekSessions} />
        <Stat label="Outras atividades" value={weekActivities.length} hint={weekMinutes ? `${weekMinutes} min` : undefined} />
        <Stat label="Último treino" value={sessions.find((s) => s.status === "finished") ? formatShort(sessions.find((s) => s.status === "finished")!.session_date) : "—"} />
      </div>

      {active ? (
        <div className="mb-8 flex items-center justify-between gap-3 rounded-2xl border border-accent bg-accent-soft p-4">
          <div>
            <div className="font-medium">{active.name}</div>
            <Muted className="text-xs">Em andamento desde {new Date(active.started_at).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}</Muted>
          </div>
          <LinkButton href={`/treinos/sessao/${active.id}`}>Continuar</LinkButton>
        </div>
      ) : null}

      <Section
        title="Meus treinos"
        action={
          !active ? (
            <ActionButton action={startSession.bind(null, null)} variant="outline">
              Treino livre
            </ActionButton>
          ) : null
        }
      >
        {plans.length ? (
          <List>
            {plans.map((p) => {
              const n = planItems.filter((i) => i.plan_id === p.id).length;
              return (
                <ListItem key={p.id}>
                  <Link href={`/treinos/planos/${p.id}`} className="min-w-0 flex-1">
                    <div className="truncate">{p.name}</div>
                    <Muted className="text-xs">
                      {n} exercício(s)
                      {lastByPlan.get(p.id) ? ` · feito em ${formatShort(lastByPlan.get(p.id)!)}` : " · ainda não realizado"}
                    </Muted>
                  </Link>
                  {!active && n > 0 ? (
                    <ActionButton action={startSession.bind(null, p.id)} variant="primary">
                      Iniciar
                    </ActionButton>
                  ) : null}
                </ListItem>
              );
            })}
          </List>
        ) : (
          <Empty title="Nenhum treino cadastrado">
            Cadastre seus exercícios e monte treinos (ex.: A, B, C). Você também pode começar um treino livre.
          </Empty>
        )}
      </Section>

      <Section title="Sessões recentes">
        {sessions.filter((s) => s.status !== "active").length ? (
          <List>
            {sessions
              .filter((s) => s.status !== "active")
              .slice(0, 8)
              .map((s) => {
                const ss = sets.filter((x) => x.session_id === s.id);
                const vol = volumeKg(ss);
                return (
                  <ListItem key={s.id}>
                    <Link href={`/treinos/sessao/${s.id}`} className="min-w-0 flex-1">
                      <div className="truncate">{s.name}</div>
                      <Muted className="text-xs">
                        {formatShort(s.session_date)} · {durationMin(s.started_at, s.finished_at)} min · {ss.filter((x) => x.status === "done").length} séries
                        {vol ? ` · ${vol.toLocaleString("pt-BR")} kg` : ""}
                      </Muted>
                    </Link>
                    {s.status === "abandoned" ? <Badge tone="warn">Interrompido</Badge> : null}
                  </ListItem>
                );
              })}
          </List>
        ) : (
          <Muted className="text-sm">Nenhuma sessão registrada ainda.</Muted>
        )}
      </Section>

      <Section
        title="Outras atividades"
        action={
          <Dialog title="Registrar atividade" trigger={<Button variant="outline" size="sm">Registrar</Button>}>
            <ActivityForm today={today} />
          </Dialog>
        }
      >
        {activities.length ? (
          <List>
            {activities.slice(0, 10).map((a) => (
              <ListItem key={a.id}>
                <div className="min-w-0 flex-1">
                  <div className="truncate">{a.modality}</div>
                  <Muted className="text-xs">
                    {formatShort(a.activity_date)} · {a.duration_min} min{a.intensity ? ` · intensidade ${a.intensity}/5` : ""}
                    {a.location ? ` · ${a.location}` : ""}
                  </Muted>
                </div>
                <Dialog title="Editar atividade" trigger={<Button variant="ghost" size="sm">Editar</Button>}>
                  <ActivityForm activity={a} today={today} />
                </Dialog>
                <ActionButton action={deleteActivity.bind(null, a.id)} confirm="Excluir esta atividade?">
                  Excluir
                </ActionButton>
              </ListItem>
            ))}
          </List>
        ) : (
          <Muted className="text-sm">Tênis, luta, corrida, caminhada… registre aqui o que não é musculação.</Muted>
        )}
      </Section>
    </>
  );
}
