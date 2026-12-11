import { ChevronLeft, ChevronRight, Trash2 } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { ActionButton } from "@/components/ui/action-form";
import { Dialog } from "@/components/ui/dialog";
import { Bar, Button, Muted, PageHeader, Section } from "@/components/ui/primitives";
import { addDays, formatLong, isYmd, relativeLabel, toLocalTime } from "@/domain/dates";
import { progress, sumNutrients } from "@/domain/nutrition";
import { deleteMealEntry, deleteWater, repeatMeal } from "@/features/health/actions";
import { FoodPicker } from "@/features/health/food-picker";
import { SOURCE_LABEL } from "@/features/health/labels";
import { WaterButtons } from "@/features/health/water-buttons";
import { AutoOpen } from "@/components/ui/auto-open";
import { getContext, rows } from "@/lib/session";
import type { HydrationLog, MealEntry, MealType, NutritionTarget } from "@/lib/types";

export const metadata: Metadata = { title: "Diário alimentar" };

function guessMeal(mealTypes: MealType[], hour: number): string | undefined {
  const byName = (re: RegExp) => mealTypes.find((m) => re.test(m.name.toLowerCase()))?.id;
  if (hour < 10) return byName(/caf[eé] da manh/) ?? mealTypes[0]?.id;
  if (hour < 12) return byName(/lanche da manh/) ?? byName(/almo/);
  if (hour < 15) return byName(/almo/);
  if (hour < 18) return byName(/lanche da tarde|caf[eé] da tarde/);
  if (hour < 22) return byName(/jantar/);
  return byName(/ceia/) ?? byName(/jantar/);
}

export default async function AlimentacaoPage({ searchParams }: { searchParams: Promise<{ d?: string; add?: string; agua?: string }> }) {
  const sp = await searchParams;
  const { supabase, today, profile, tz } = await getContext();
  const date = sp.d && isYmd(sp.d) ? sp.d : today;
  const [mealTypes, entries, water, targets] = await Promise.all([
    supabase.from("meal_types").select("*").eq("active", true).order("position").then((r) => rows<MealType>(r)),
    supabase.from("meal_entries").select("*").eq("eaten_on", date).order("created_at").then((r) => rows<MealEntry>(r)),
    supabase.from("hydration_logs").select("*").eq("log_date", date).order("logged_at").then((r) => rows<HydrationLog>(r)),
    supabase.from("nutrition_targets").select("*").lte("valid_from", date).order("valid_from", { ascending: false }).limit(1).then((r) => rows<NutritionTarget>(r)),
  ]);
  const target = targets[0];
  const total = sumNutrients(entries);
  const waterTotal = water.reduce((s, w) => s + w.amount_ml, 0);
  const hour = Number(new Intl.DateTimeFormat("en-US", { timeZone: tz, hour: "numeric", hour12: false }).format(new Date())) % 24;
  const defaultMeal = date === today ? guessMeal(mealTypes, hour) : mealTypes[0]?.id;
  const knownMeals = new Set(mealTypes.map((m) => m.id));
  const orphan = entries.filter((e) => !e.meal_type_id || !knownMeals.has(e.meal_type_id));

  const macro = (label: string, value: number, t: number | null | undefined, unit: string) => {
    const p = progress(value, t ? Number(t) : null);
    const over = p.remaining !== null && p.remaining < 0;
    return (
      <div>
        <div className="mb-1 flex items-baseline justify-between text-sm">
          <span>{label}</span>
          <span className="tabular text-muted">
            {value.toLocaleString("pt-BR")}
            {p.target ? ` / ${p.target.toLocaleString("pt-BR")}` : ""} {unit}
          </span>
        </div>
        {p.target ? <Bar value={value} max={p.target} tone={over ? "warn" : "ok"} /> : null}
        {p.remaining !== null ? (
          <div className={`mt-1 text-xs ${over ? "text-warn" : "text-faint"}`}>
            {over ? `${Math.abs(p.remaining).toLocaleString("pt-BR")} ${unit} acima da meta` : `faltam ${p.remaining.toLocaleString("pt-BR")} ${unit}`}
          </div>
        ) : null}
      </div>
    );
  };

  const mealBlock = (title: string, items: MealEntry[], mealId: string | null) => {
    const sub = sumNutrients(items);
    return (
      <Section
        key={mealId ?? "outros"}
        title={title}
        action={
          <div className="flex items-center gap-3">
            {items.length ? <span className="tabular text-xs text-muted">{sub.kcal} kcal</span> : null}
            {!items.length && mealId ? (
              <ActionButton action={repeatMeal.bind(null, addDays(date, -1), mealId, date)} size="sm" title="Copiar os itens desta refeição do dia anterior">
                Repetir de ontem
              </ActionButton>
            ) : null}
            {mealId ? (
              <Dialog title={`Adicionar · ${title}`} trigger={<button className="text-sm text-accent">+ Alimento</button>}>
                <FoodPicker date={date} mealTypes={mealTypes} defaultMeal={mealId} />
              </Dialog>
            ) : null}
          </div>
        }
      >
        {items.length ? (
          <ul className="divide-y divide-line rounded-2xl border border-line bg-surface">
            {items.map((e) => (
              <li key={e.id} className="flex items-center gap-3 px-4 py-2.5">
                <div className="min-w-0 flex-1">
                  <div className="truncate text-[15px]">{e.food_name}</div>
                  <div className="text-xs text-muted">
                    {Number(e.quantity).toLocaleString("pt-BR")} {e.unit_label}
                    {e.unit_label !== "g" && e.unit_label !== "ml" ? ` (${Number(e.base_amount)} g)` : ""} · {SOURCE_LABEL[e.food_source as keyof typeof SOURCE_LABEL] ?? e.food_source}
                  </div>
                </div>
                <div className="tabular text-right text-sm">
                  <div>{e.kcal === null ? <span className="text-warn">—</span> : Math.round(Number(e.kcal))} kcal</div>
                  <div className="text-xs text-muted">P {e.protein_g === null ? "—" : Number(e.protein_g).toFixed(1)} g</div>
                </div>
                <ActionButton action={deleteMealEntry.bind(null, e.id)} size="icon" title="Remover">
                  <Trash2 size={15} />
                </ActionButton>
              </li>
            ))}
          </ul>
        ) : (
          <Muted className="text-xs">Nada registrado.</Muted>
        )}
      </Section>
    );
  };

  return (
    <>
      <PageHeader
        title={date === today ? "Hoje" : relativeLabel(date, today)}
        subtitle={formatLong(date)}
        actions={
          <>
            <Link href={`/saude/alimentacao?d=${addDays(date, -1)}`} className="rounded-xl p-2 text-muted hover:bg-surface-2" aria-label="Dia anterior">
              <ChevronLeft size={20} />
            </Link>
            {date !== today ? (
              <Link href="/saude/alimentacao" className="rounded-xl px-2 py-1 text-sm text-muted hover:bg-surface-2">
                Hoje
              </Link>
            ) : null}
            <Link href={`/saude/alimentacao?d=${addDays(date, 1)}`} className="rounded-xl p-2 text-muted hover:bg-surface-2" aria-label="Próximo dia">
              <ChevronRight size={20} />
            </Link>
          </>
        }
      />

      <div className="mb-8 rounded-2xl border border-line bg-surface p-5">
        <div className="grid gap-4 sm:grid-cols-2">
          {macro("Calorias", total.kcal, target?.kcal, "kcal")}
          {macro("Proteína", total.protein_g, target?.protein_g, "g")}
          {macro("Carboidratos", total.carb_g, target?.carb_g, "g")}
          {macro("Gorduras", total.fat_g, target?.fat_g, "g")}
        </div>
        {!target ? (
          <p className="mt-4 text-sm text-muted">
            Sem meta definida. <Link href="/saude" className="text-accent">Definir meta</Link>
          </p>
        ) : (
          <p className="mt-4 text-xs text-faint">
            Meta {target.source === "estimate" ? "estimada pelo sistema" : target.source === "professional" ? "definida por profissional" : "definida manualmente"}.
          </p>
        )}
        {total.incompleteItems ? (
          <p className="mt-2 text-xs text-warn">{total.incompleteItems} item(ns) com nutrientes indisponíveis na fonte — totais parciais.</p>
        ) : null}
        <div className="mt-5">
          <Dialog title="Adicionar alimento" trigger={<Button className="w-full sm:w-auto">Adicionar alimento</Button>}>
            <FoodPicker date={date} mealTypes={mealTypes} defaultMeal={defaultMeal} />
          </Dialog>
        </div>
      </div>

      {mealTypes.map((m) => mealBlock(m.name, entries.filter((e) => e.meal_type_id === m.id), m.id))}
      {orphan.length ? mealBlock("Outros", orphan, null) : null}

      <Section title="Água">
        <div className="rounded-2xl border border-line bg-surface p-5">
          {date === today ? (
            <WaterButtons buttons={profile.water_buttons ?? [200, 300, 500]} totalMl={waterTotal} goalMl={profile.water_goal_ml ?? 2500} />
          ) : (
            <p className="text-sm">
              {(waterTotal / 1000).toLocaleString("pt-BR")} L de {((profile.water_goal_ml ?? 0) / 1000).toLocaleString("pt-BR")} L
            </p>
          )}
          {water.length ? (
            <ul className="mt-4 flex flex-wrap gap-2">
              {water.map((w) => (
                <li key={w.id} className="flex items-center gap-1 rounded-lg bg-surface-2 py-1 pl-2.5 pr-1 text-xs">
                  {toLocalTime(w.logged_at, tz)} · {w.amount_ml} ml
                  <ActionButton action={deleteWater.bind(null, w.id)} size="sm" className="h-6 px-1.5" title="Remover">
                    ×
                  </ActionButton>
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      </Section>

      {sp.add ? (
        <AutoOpen title="Adicionar alimento">
          <FoodPicker date={date} mealTypes={mealTypes} defaultMeal={defaultMeal} />
        </AutoOpen>
      ) : null}
      {sp.agua && date === today ? (
        <AutoOpen title="Água">
          <WaterButtons buttons={profile.water_buttons ?? [200, 300, 500]} totalMl={waterTotal} goalMl={profile.water_goal_ml ?? 2500} />
        </AutoOpen>
      ) : null}
    </>
  );
}
