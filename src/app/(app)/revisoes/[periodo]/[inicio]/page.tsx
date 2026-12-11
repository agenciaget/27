import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ActionForm, SubmitButton } from "@/components/ui/action-form";
import { Field, List, ListItem, Muted, PageHeader, Section, Stat, Textarea } from "@/components/ui/primitives";
import { formatCents } from "@/domain/money";
import { saveReview } from "@/features/misc/actions";
import { parsePeriodParams, periodLabel, periodRange, previousStart, QUESTIONS, SLUG_OF } from "@/features/misc/review";
import { loadPeriodSummary } from "@/features/misc/review-summary";
import { getContext, one } from "@/lib/session";
import type { Review } from "@/lib/types";

export const metadata: Metadata = { title: "Revisão" };

export default async function RevisaoPage({ params }: { params: Promise<{ periodo: string; inicio: string }> }) {
  const { periodo, inicio } = await params;
  const parsed = parsePeriodParams(periodo, inicio);
  if (!parsed) notFound();
  const { period, start } = parsed;
  const ctx = await getContext();
  const { from, to } = periodRange(period, start);
  const [review, s] = await Promise.all([
    ctx.supabase.from("reviews").select("*").eq("period", period).eq("period_start", start).maybeSingle().then((r) => one<Review>(r)),
    loadPeriodSummary(ctx, from, to > ctx.today ? ctx.today : to),
  ]);
  const prev = previousStart(period, start);
  const answers = review?.answers ?? {};
  const builds = s.habits.filter((h) => h.kind === "build" && h.rate !== null).sort((a, b) => (b.rate ?? 0) - (a.rate ?? 0));

  return (
    <>
      <PageHeader title={periodLabel(period, start)} subtitle={period === "week" ? "Revisão semanal" : period === "month" ? "Revisão mensal" : "Revisão anual"} />
      <div className="mb-6 flex justify-between text-sm">
        <Link href={`/revisoes/${SLUG_OF[period]}/${prev}`} className="text-accent">
          ← Anterior
        </Link>
        <Link href="/revisoes" className="text-muted">
          Todas as revisões
        </Link>
      </div>

      <Section title="Resumo do período">
        <div className="grid grid-cols-2 gap-4 rounded-2xl border border-line bg-surface p-5 sm:grid-cols-4">
          <Stat label="Tarefas concluídas" value={s.tasksDone.length} hint={s.overdueOpen ? `${s.overdueOpen} em aberto com prazo` : undefined} />
          <Stat label="Treinos" value={s.workouts} hint={s.activities ? `+ ${s.activities} atividade(s), ${s.activityMin} min` : undefined} />
          <Stat label="Foco" value={`${Math.floor(s.focusMin / 60)}h ${s.focusMin % 60}min`} />
          <Stat label="Objetivos concluídos" value={s.goalsDone.length} hint={`${s.goalsActive} ativo(s)`} />
          <Stat label="Receitas" value={formatCents(s.finance.incomeCents)} />
          <Stat label="Despesas" value={formatCents(s.finance.netExpenseCents)} />
          <Stat label="Resultado" value={formatCents(s.finance.balanceCents)} />
          <Stat
            label="Alimentação"
            value={s.kcalAvg ? `${s.kcalAvg} kcal/dia` : "—"}
            hint={s.mealDays ? `${s.mealDays} dia(s) registrados` : "sem registros"}
          />
        </div>
        {s.weight ? (
          <Muted className="mt-2 block text-sm">
            Peso: {s.weight.from} kg → {s.weight.to} kg ({(s.weight.to - s.weight.from).toLocaleString("pt-BR", { signDisplay: "always", maximumFractionDigits: 1 })} kg)
          </Muted>
        ) : null}
      </Section>

      {builds.length ? (
        <Section title="Hábitos">
          <List>
            {builds.map((h) => (
              <ListItem key={h.name}>
                <span className="min-w-0 flex-1 truncate">{h.name}</span>
                <span className="tabular text-sm text-muted">
                  {h.positive} de {h.scheduled} · {Math.round((h.rate ?? 0) * 100)}%
                </span>
              </ListItem>
            ))}
          </List>
          <Muted className="mt-2 block text-xs">Dias sem registro não contam como falha.</Muted>
        </Section>
      ) : null}

      {s.tasksDone.length ? (
        <Section title="Concluído">
          <ul className="list-disc space-y-1 pl-5 text-sm">
            {s.tasksDone.slice(0, 20).map((t) => (
              <li key={t.id}>{t.title}</li>
            ))}
            {s.tasksDone.length > 20 ? <li className="text-muted">e mais {s.tasksDone.length - 20}…</li> : null}
          </ul>
        </Section>
      ) : null}

      <Section title="Reflexão">
        <ActionForm action={saveReview} reset={false}>
          <input type="hidden" name="period" value={period} />
          <input type="hidden" name="period_start" value={start} />
          {QUESTIONS[period].map((q) => (
            <Field key={q.key} label={q.label}>
              <Textarea name={`q_${q.key}`} defaultValue={answers[q.key] ?? ""} rows={3} />
            </Field>
          ))}
          <SubmitButton>Salvar revisão</SubmitButton>
        </ActionForm>
      </Section>
    </>
  );
}
