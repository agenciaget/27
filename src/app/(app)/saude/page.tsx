import type { Metadata } from "next";
import { Trash2 } from "lucide-react";
import { ActionButton } from "@/components/ui/action-form";
import { Columns, LineChart } from "@/components/ui/charts";
import { Dialog } from "@/components/ui/dialog";
import { Badge, Button, List, ListItem, Muted, PageHeader, Section, Stat } from "@/components/ui/primitives";
import { addDays, formatShort, weekday, WEEKDAYS_SHORT } from "@/domain/dates";
import { ageOn, estimateEnergy, type EnergyEstimate } from "@/domain/nutrition";
import { deleteBodyMetric } from "@/features/health/actions";
import { BodyProfileForm, TargetForm, WeightForm } from "@/features/health/forms";
import { getContext, rows } from "@/lib/session";
import type { BodyMetric, HydrationLog, NutritionTarget } from "@/lib/types";

export const metadata: Metadata = { title: "Saúde" };

const SOURCE = { estimate: "estimativa", professional: "profissional", manual: "manual" } as const;

export default async function SaudePage() {
  const { supabase, today, profile } = await getContext();
  const [metrics, targets, water] = await Promise.all([
    supabase.from("body_metrics").select("*").gte("measured_on", addDays(today, -365)).order("measured_on").then((r) => rows<BodyMetric>(r)),
    supabase.from("nutrition_targets").select("*").order("valid_from", { ascending: false }).limit(10).then((r) => rows<NutritionTarget>(r)),
    supabase.from("hydration_logs").select("log_date,amount_ml").gte("log_date", addDays(today, -13)).then((r) => rows<HydrationLog>(r)),
  ]);
  const weights = metrics.filter((m) => m.weight_kg !== null);
  const latest = weights[weights.length - 1];
  const current = targets.find((t) => t.valid_from <= today);

  let estimate: EnergyEstimate | null = null;
  let missing: string[] = [];
  if (profile.birth_date && profile.sex && profile.height_cm && latest) {
    estimate = estimateEnergy({
      sex: profile.sex,
      age: ageOn(profile.birth_date, today),
      weightKg: Number(latest.weight_kg),
      heightCm: Number(profile.height_cm),
      activity: profile.activity_level,
      goal: profile.body_goal,
    });
  } else {
    missing = [
      !profile.birth_date && "data de nascimento",
      !profile.sex && "sexo",
      !profile.height_cm && "altura",
      !latest && "peso",
    ].filter(Boolean) as string[];
  }
  const days14 = Array.from({ length: 14 }, (_, i) => addDays(today, i - 13));
  const waterByDay = days14.map((d) => ({
    label: WEEKDAYS_SHORT[weekday(d)].slice(0, 1),
    value: water.filter((w) => w.log_date === d).reduce((s, w) => s + w.amount_ml, 0),
  }));
  const first90 = weights.find((w) => w.measured_on >= addDays(today, -90));

  return (
    <>
      <PageHeader
        title="Saúde"
        subtitle="Dados pessoais e privados. Estimativas não substituem acompanhamento profissional."
        actions={
          <Dialog title="Registrar peso" trigger={<Button>Registrar peso</Button>}>
            <WeightForm today={today} />
          </Dialog>
        }
      />

      <Section title="Peso">
        <div className="rounded-2xl border border-line bg-surface p-5">
          <div className="mb-4 grid grid-cols-3 gap-4">
            <Stat label="Atual" value={latest ? `${Number(latest.weight_kg).toLocaleString("pt-BR")} kg` : "—"} hint={latest ? formatShort(latest.measured_on) : undefined} />
            <Stat
              label="Variação 90 dias"
              value={latest && first90 && first90 !== latest ? `${(Number(latest.weight_kg) - Number(first90.weight_kg)).toLocaleString("pt-BR", { signDisplay: "always", maximumFractionDigits: 1 })} kg` : "—"}
            />
            <Stat label="Altura" value={profile.height_cm ? `${Number(profile.height_cm)} cm` : "—"} />
          </div>
          <LineChart
            points={weights.slice(-60).map((w) => ({ x: w.measured_on, y: Number(w.weight_kg), label: formatShort(w.measured_on) }))}
            format={(v) => `${v.toLocaleString("pt-BR")} kg`}
            label="Evolução do peso"
          />
        </div>
        {weights.length ? (
          <details className="mt-3 text-sm">
            <summary className="cursor-pointer text-muted">Histórico de medidas</summary>
            <List className="mt-3">
              {[...metrics].reverse().slice(0, 30).map((m) => (
                <ListItem key={m.id}>
                  <span className="w-14 text-xs text-muted">{formatShort(m.measured_on, true)}</span>
                  <span className="tabular flex-1">
                    {m.weight_kg !== null ? `${Number(m.weight_kg)} kg` : ""}
                    {m.body_fat_pct !== null ? ` · ${Number(m.body_fat_pct)}% gordura` : ""}
                    {m.waist_cm !== null ? ` · cintura ${Number(m.waist_cm)} cm` : ""}
                  </span>
                  <ActionButton action={deleteBodyMetric.bind(null, m.id)} size="icon" confirm="Remover esta medida?" title="Remover">
                    <Trash2 size={15} />
                  </ActionButton>
                </ListItem>
              ))}
            </List>
          </details>
        ) : null}
      </Section>

      <Section title="Meta nutricional">
        <div className="rounded-2xl border border-line bg-surface p-5">
          {current ? (
            <>
              <div className="mb-2 flex items-center gap-2">
                <span className="tabular text-2xl font-semibold">{current.kcal} kcal</span>
                <Badge tone={current.source === "estimate" ? "warn" : "ok"}>{SOURCE[current.source]}</Badge>
              </div>
              <Muted>
                Proteína {current.protein_g ?? "—"} g · Carboidratos {current.carb_g ?? "—"} g · Gorduras {current.fat_g ?? "—"} g · desde{" "}
                {formatShort(current.valid_from, true)}
              </Muted>
            </>
          ) : (
            <Muted>Nenhuma meta definida.</Muted>
          )}
          <div className="mt-4 flex flex-wrap gap-2">
            <Dialog title="Definir meta" trigger={<Button variant="outline" size="sm">{current ? "Ajustar meta" : "Definir meta"}</Button>}>
              <TargetForm current={current} />
            </Dialog>
            {estimate ? (
              <Dialog title="Meta a partir da estimativa" trigger={<Button variant="ghost" size="sm">Usar estimativa ({estimate.targetKcal} kcal)</Button>}>
                <TargetForm current={current} estimate={estimate} />
              </Dialog>
            ) : (
              <Muted className="self-center text-xs">Para estimar, informe: {missing.join(", ")}.</Muted>
            )}
          </div>
          <p className="mt-4 text-xs text-faint">A meta nunca muda sozinha: alterações valem a partir da data escolhida e o histórico é preservado.</p>
        </div>
      </Section>

      <Section title="Água · últimos 14 dias">
        <div className="rounded-2xl border border-line bg-surface p-5">
          <Columns items={waterByDay} target={profile.water_goal_ml} format={(v) => `${v} ml`} />
        </div>
      </Section>

      <Section title="Perfil corporal">
        <div className="rounded-2xl border border-line bg-surface p-5">
          <BodyProfileForm profile={profile} />
        </div>
      </Section>
    </>
  );
}
