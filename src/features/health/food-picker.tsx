"use client";

import { Search } from "lucide-react";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import { ActionForm, SubmitButton } from "@/components/ui/action-form";
import { Badge, Field, Input, Row, Select } from "@/components/ui/primitives";
import { nutrientsFor, resolveAmount } from "@/domain/nutrition";
import type { FoodItem, FoodPortion, MealType } from "@/lib/types";
import { getFoodWithPortions, saveMealEntry, searchFoods } from "./actions";
import { PREP_LABEL, SOURCE_LABEL } from "./labels";

function fmt(v: number | null, digits = 0) {
  return v === null ? "—" : v.toLocaleString("pt-BR", { maximumFractionDigits: digits });
}

/** Busca → escolha do alimento → quantidade e unidade (com conversão do próprio alimento) → registro. */
export function FoodPicker({ date, mealTypes, defaultMeal }: { date: string; mealTypes: MealType[]; defaultMeal?: string }) {
  const [q, setQ] = useState("");
  const [results, setResults] = useState<FoodItem[]>([]);
  const [loading, start] = useTransition();
  const [selected, setSelected] = useState<{ food: FoodItem; portions: FoodPortion[] } | null>(null);
  const seq = useRef(0);

  useEffect(() => {
    const id = ++seq.current;
    const t = setTimeout(() => {
      start(async () => {
        const r = await searchFoods(q);
        if (id === seq.current) setResults(r);
      });
    }, 250);
    return () => clearTimeout(t);
  }, [q]);

  if (selected) {
    return <EntryForm food={selected.food} portions={selected.portions} date={date} mealTypes={mealTypes} defaultMeal={defaultMeal} onBack={() => setSelected(null)} />;
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="relative">
        <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-faint" />
        <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar alimento (ex.: arroz cozido, pão francês)" className="pl-9" autoFocus />
      </div>
      {q.trim().length < 2 && results.length ? <p className="text-xs text-muted">Usados recentemente</p> : null}
      <ul className="-mx-2 flex max-h-[50dvh] flex-col overflow-y-auto">
        {results.map((f) => (
          <li key={f.id}>
            <button
              type="button"
              className="flex w-full items-start gap-3 rounded-xl px-2 py-2.5 text-left hover:bg-surface-2"
              onClick={async () => {
                const d = await getFoodWithPortions(f.id);
                if (d) setSelected(d);
              }}
            >
              <div className="min-w-0 flex-1">
                <div className="text-[15px]">
                  {f.name}
                  {f.brand ? <span className="text-muted"> · {f.brand}</span> : null}
                </div>
                <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-muted">
                  <Badge>{SOURCE_LABEL[f.source]}</Badge>
                  {f.is_user_edited ? <Badge tone="warn">editado</Badge> : null}
                  {f.kcal === null ? <span className="text-warn">kcal indisponível</span> : <span className="tabular">{fmt(Number(f.kcal))} kcal / 100 {f.base_unit}</span>}
                  {f.protein_g !== null ? <span className="tabular">P {fmt(Number(f.protein_g), 1)} g</span> : null}
                </div>
              </div>
            </button>
          </li>
        ))}
      </ul>
      {loading ? <p className="text-xs text-faint">Buscando…</p> : null}
      {!loading && q.trim().length >= 2 && results.length === 0 ? (
        <p className="text-sm text-muted">
          Nada encontrado. Tente outro termo (ex.: “frango grelhado”) ou{" "}
          <Link href="/saude/alimentos?novo=1" className="text-accent">
            cadastre pelo rótulo
          </Link>
          .
        </p>
      ) : null}
    </div>
  );
}

function EntryForm({
  food,
  portions,
  date,
  mealTypes,
  defaultMeal,
  onBack,
}: {
  food: FoodItem;
  portions: FoodPortion[];
  date: string;
  mealTypes: MealType[];
  defaultMeal?: string;
  onBack: () => void;
}) {
  const [quantity, setQuantity] = useState("100");
  const [unit, setUnit] = useState("base");
  const preview = useMemo(() => {
    const qn = Number(quantity.replace(",", "."));
    const r = resolveAmount(food, qn, unit, portions.map((p) => ({ ...p, amount: Number(p.amount) })));
    if (!r.ok) return { error: r.error };
    return { amount: r.baseAmount, n: nutrientsFor(food, r.baseAmount) };
  }, [quantity, unit, food, portions]);
  const missing = [food.kcal, food.protein_g, food.carb_g, food.fat_g].some((v) => v === null);

  return (
    <div className="flex flex-col gap-4">
      <button type="button" onClick={onBack} className="self-start text-sm text-muted hover:text-fg">
        ← Outro alimento
      </button>
      <div>
        <div className="font-medium">{food.name}</div>
        <div className="mt-1 flex flex-wrap gap-1.5 text-xs text-muted">
          <Badge>{SOURCE_LABEL[food.source]}{food.source_ref && food.source === "taco" ? ` #${food.source_ref}` : ""}</Badge>
          {food.preparation ? <Badge>{PREP_LABEL[food.preparation]}</Badge> : null}
          {food.is_user_edited ? <Badge tone="warn">valor editado pelo usuário</Badge> : null}
        </div>
        {food.source_note ? <p className="mt-1 text-xs text-faint">{food.source_note}</p> : null}
      </div>
      <ActionForm action={saveMealEntry} reset={false}>
        <input type="hidden" name="food_id" value={food.id} />
        <input type="hidden" name="eaten_on" value={date} />
        <Row>
          <Field label="Quantidade">
            <Input name="quantity" value={quantity} onChange={(e) => setQuantity(e.target.value)} inputMode="decimal" required className="tabular" />
          </Field>
          <Field label="Unidade">
            <Select name="unit" value={unit} onChange={(e) => setUnit(e.target.value)}>
              <option value="base">{food.base_unit === "g" ? "gramas (g)" : "mililitros (ml)"}</option>
              {portions.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.label} ({Number(p.amount)} {food.base_unit})
                </option>
              ))}
            </Select>
          </Field>
        </Row>
        {portions.length === 0 ? (
          <p className="text-xs text-faint">
            Sem medidas caseiras cadastradas para este alimento. Para usar “fatia”, “unidade” etc., cadastre a porção em{" "}
            <Link href={`/saude/alimentos/${food.id}`} className="text-accent">detalhes do alimento</Link> — o peso não é presumido.
          </p>
        ) : null}
        <Field label="Refeição">
          <Select name="meal_type_id" defaultValue={defaultMeal ?? mealTypes[0]?.id ?? ""}>
            {mealTypes.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name}
              </option>
            ))}
          </Select>
        </Field>
        <div className="grid grid-cols-4 gap-2 rounded-xl bg-surface-2 p-3 text-center">
          {"error" in preview ? (
            <p className="col-span-4 text-sm text-warn">{preview.error}</p>
          ) : (
            (
              [
                ["kcal", preview.n.kcal, 0],
                ["Prot.", preview.n.protein_g, 1],
                ["Carb.", preview.n.carb_g, 1],
                ["Gord.", preview.n.fat_g, 1],
              ] as const
            ).map(([label, v, d]) => (
              <div key={label}>
                <div className="tabular text-lg font-semibold">{fmt(v, d)}</div>
                <div className="text-[11px] text-muted">{label}{label !== "kcal" ? " (g)" : ""}</div>
              </div>
            ))
          )}
        </div>
        {missing ? <p className="text-xs text-warn">A fonte não informa todos os nutrientes deste alimento; os ausentes aparecem como “—” e não são somados como zero.</p> : null}
        <SubmitButton>Adicionar</SubmitButton>
      </ActionForm>
    </div>
  );
}
