import type { Metadata } from "next";
import Link from "next/link";
import { BarList, Columns } from "@/components/ui/charts";
import { Muted, PageHeader, Section, Stat } from "@/components/ui/primitives";
import { addDays, formatShort, weekday, WEEKDAYS_SHORT } from "@/domain/dates";
import { sampleQuality, sumNutrients } from "@/domain/nutrition";
import { getContext, rows } from "@/lib/session";
import type { BodyMetric, MealEntry, NutritionTarget } from "@/lib/types";

export const metadata: Metadata = { title: "Histórico alimentar" };

export default async function HistoricoPage({ searchParams }: { searchParams: Promise<{ dias?: string }> }) {
  const { dias } = await searchParams;
  const n = dias === "7" ? 7 : dias === "90" ? 90 : 30;
  const { supabase, today } = await getContext();
  const from = addDays(today, -(n - 1));
  const prevFrom = addDays(from, -n);
  const [entries, targets, metrics] = await Promise.all([
    supabase.from("meal_entries").select("eaten_on,food_name,kcal,protein_g,carb_g,fat_g").gte("eaten_on", prevFrom).lte("eaten_on", today).then((r) => rows<MealEntry>(r)),
    supabase.from("nutrition_targets").select("*").order("valid_from").then((r) => rows<NutritionTarget>(r)),
    supabase.from("body_metrics").select("measured_on,weight_kg").gte("measured_on", from).not("weight_kg", "is", null).order("measured_on").then((r) => rows<BodyMetric>(r)),
  ]);

  const byDay = (list: MealEntry[]) => {
    const m = new Map<string, MealEntry[]>();
    for (const e of list) m.set(e.eaten_on, [...(m.get(e.eaten_on) ?? []), e]);
    return new Map([...m].map(([d, es]) => [d, sumNutrients(es)]));
  };
  const cur = byDay(entries.filter((e) => e.eaten_on >= from));
  const prev = byDay(entries.filter((e) => e.eaten_on < from));
  const loggedDays = cur.size;
  const avg = (m: typeof cur, k: "kcal" | "protein_g") => (m.size ? Math.round([...m.values()].reduce((s, t) => s + t[k], 0) / m.size) : null);
  const targetOn = (d: string) => [...targets].reverse().find((t) => t.valid_from <= d);
  const inTarget = [...cur.entries()].filter(([d, t]) => {
    const tg = targetOn(d);
    return tg && Math.abs(t.kcal - tg.kcal) <= tg.kcal * 0.1;
  }).length;
  const proteinHit = [...cur.entries()].filter(([d, t]) => {
    const tg = targetOn(d);
    return tg?.protein_g && t.protein_g >= Number(tg.protein_g);
  }).length;
  const quality = sampleQuality(loggedDays);

  const freq = new Map<string, number>();
  for (const e of entries.filter((x) => x.eaten_on >= from)) freq.set(e.food_name, (freq.get(e.food_name) ?? 0) + 1);
  const top = [...freq].sort((a, b) => b[1] - a[1]).slice(0, 8);

  const columnDays = Array.from({ length: Math.min(n, 30) }, (_, i) => addDays(today, i - Math.min(n, 30) + 1));
  const currentTarget = targetOn(today);
  const w0 = metrics[0];
  const w1 = metrics[metrics.length - 1];

  return (
    <>
      <PageHeader title="Histórico alimentar" subtitle={`Últimos ${n} dias`} />
      <div className="mb-6 flex gap-3 text-sm">
        {[7, 30, 90].map((d) => (
          <Link key={d} href={`/saude/historico?dias=${d}`} className={d === n ? "font-medium" : "text-muted"}>
            {d} dias
          </Link>
        ))}
      </div>
      {quality !== "ok" ? (
        <p className="mb-6 rounded-xl bg-warn-soft px-4 py-3 text-sm text-warn">
          {quality === "insufficient"
            ? "Poucos dias registrados para tirar conclusões. As médias abaixo são apenas indicativas."
            : "Amostra pequena (menos de 7 dias registrados): use as médias com cautela."}
        </p>
      ) : null}
      <div className="mb-8 grid grid-cols-2 gap-4 rounded-2xl border border-line bg-surface p-5 sm:grid-cols-4">
        <Stat label="Dias registrados" value={`${loggedDays}/${n}`} />
        <Stat label="Média de calorias" value={avg(cur, "kcal") ?? "—"} hint={avg(prev, "kcal") ? `antes: ${avg(prev, "kcal")}` : "média dos dias registrados"} />
        <Stat label="Média de proteína" value={avg(cur, "protein_g") !== null ? `${avg(cur, "protein_g")} g` : "—"} hint={avg(prev, "protein_g") ? `antes: ${avg(prev, "protein_g")} g` : undefined} />
        <Stat label="Dias na meta (±10%)" value={targets.length ? `${inTarget}` : "—"} hint={targets.length ? `proteína atingida: ${proteinHit}` : "sem meta definida"} />
      </div>

      <Section title="Calorias por dia">
        <div className="rounded-2xl border border-line bg-surface p-5">
          <Columns
            items={columnDays.map((d) => ({ label: n <= 7 ? WEEKDAYS_SHORT[weekday(d)] : String(Number(d.slice(8))), value: cur.get(d)?.kcal ?? 0 }))}
            target={currentTarget?.kcal}
            format={(v) => `${v} kcal`}
          />
          <Muted className="mt-2 block text-xs">Linha tracejada: meta atual. Dias sem registro aparecem vazios (não significam zero consumo).</Muted>
        </div>
      </Section>

      {w0 && w1 && w0 !== w1 ? (
        <Section title="Peso no período">
          <p className="text-sm">
            {Number(w0.weight_kg)} kg ({formatShort(w0.measured_on)}) → {Number(w1.weight_kg)} kg ({formatShort(w1.measured_on)}):{" "}
            <strong>{(Number(w1.weight_kg) - Number(w0.weight_kg)).toLocaleString("pt-BR", { signDisplay: "always", maximumFractionDigits: 1 })} kg</strong>
            {avg(cur, "kcal") ? ` com média de ${avg(cur, "kcal")} kcal nos dias registrados.` : "."}
          </p>
          {quality !== "ok" || metrics.length < 3 ? <Muted className="text-xs">Poucos dados para relacionar peso e consumo com segurança.</Muted> : null}
        </Section>
      ) : null}

      {top.length ? (
        <Section title="Alimentos mais frequentes">
          <BarList items={top.map(([label, value]) => ({ label, value, tone: "neutral" as const }))} format={(v) => `${v}×`} />
        </Section>
      ) : null}
    </>
  );
}
