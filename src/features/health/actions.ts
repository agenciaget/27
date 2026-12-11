"use server";

import { z } from "zod";
import { isYmd, toLocalDate } from "@/domain/dates";
import { nutrientsFor, resolveAmount, type Portion } from "@/domain/nutrition";
import { check, f, parseForm, runAction, UserError, type ActionResult } from "@/lib/actions";
import type { FoodItem, FoodPortion, MealEntry } from "@/lib/types";

type Prev = ActionResult | null;

// ---------------------------------------------------------------------------
// Hidratação (fluxo offline)
// ---------------------------------------------------------------------------
const waterSchema = z.object({
  amount_ml: z.number().int().min(1).max(5000),
  client_id: z.string().uuid(),
  logged_at: z.string().datetime({ offset: true }).optional(),
});

export async function logWaterOffline(payload: Record<string, unknown>) {
  return runAction(async ({ supabase, tz }) => {
    const d = waterSchema.parse(payload);
    const at = d.logged_at ?? new Date().toISOString();
    check(
      await supabase
        .from("hydration_logs")
        .upsert(
          { amount_ml: d.amount_ml, client_id: d.client_id, logged_at: at, log_date: toLocalDate(at, tz) },
          { onConflict: "client_id", ignoreDuplicates: true },
        ),
    );
  });
}

export async function deleteWater(id: string) {
  return runAction(async ({ supabase }) => {
    check(await supabase.from("hydration_logs").delete().eq("id", id));
    return { ok: true, message: "Registro removido" };
  });
}

// ---------------------------------------------------------------------------
// Corpo e metas
// ---------------------------------------------------------------------------
export async function saveBodyMetric(_: Prev, fd: FormData) {
  return runAction(async ({ supabase, userId, today }) => {
    const d = parseForm(
      z.object({
        measured_on: f.optDate(),
        weight_kg: f.optNum(20, 400),
        body_fat_pct: f.optNum(2, 70),
        waist_cm: f.optNum(20, 300),
        notes: f.optText(500),
      }),
      fd,
    );
    if (d.weight_kg === null && d.body_fat_pct === null && d.waist_cm === null) {
      throw new UserError("Informe ao menos uma medida.");
    }
    check(
      await supabase
        .from("body_metrics")
        .upsert({ ...d, user_id: userId, measured_on: d.measured_on ?? today }, { onConflict: "user_id,measured_on" }),
    );
    return { ok: true, message: "Medida registrada" };
  });
}

export async function deleteBodyMetric(id: string) {
  return runAction(async ({ supabase }) => {
    check(await supabase.from("body_metrics").delete().eq("id", id));
  });
}

export async function saveBodyProfile(_: Prev, fd: FormData) {
  return runAction(async ({ supabase, userId }) => {
    const d = parseForm(
      z.object({
        birth_date: f.optDate(),
        sex: z.preprocess((v) => (v === "" ? null : v), z.enum(["male", "female"]).nullable()),
        height_cm: f.optNum(50, 260),
        activity_level: z.enum(["sedentary", "light", "moderate", "active", "very_active"]),
        body_goal: z.enum(["gain", "maintain", "lose"]),
      }),
      fd,
    );
    check(await supabase.from("profiles").update(d).eq("id", userId));
    return { ok: true, message: "Perfil corporal atualizado" };
  });
}

export async function saveNutritionTarget(_: Prev, fd: FormData) {
  return runAction(async ({ supabase, userId, today }) => {
    const d = parseForm(
      z.object({
        kcal: f.int("Calorias", 500, 10000),
        protein_g: f.optNum(0, 1000),
        carb_g: f.optNum(0, 2000),
        fat_g: f.optNum(0, 1000),
        source: z.enum(["estimate", "professional", "manual"]),
        notes: f.optText(500),
        valid_from: f.optDate(),
      }),
      fd,
    );
    check(
      await supabase
        .from("nutrition_targets")
        .upsert({ ...d, user_id: userId, valid_from: d.valid_from ?? today }, { onConflict: "user_id,valid_from" }),
    );
    return { ok: true, message: "Meta salva (o histórico anterior foi preservado)" };
  });
}

// ---------------------------------------------------------------------------
// Alimentos
// ---------------------------------------------------------------------------
export async function searchFoods(q: string): Promise<FoodItem[]> {
  const r = await runAction(async ({ supabase }) => {
    const term = q.trim();
    if (term.length < 2) {
      const res = await supabase.rpc("recent_foods", { lim: 15 });
      return { ok: true, data: check(res) };
    }
    return { ok: true, data: check(await supabase.rpc("search_foods", { q: term, lim: 40 })) };
  }, { revalidate: false });
  return r.ok ? ((r.data as FoodItem[]) ?? []) : [];
}

export async function getFoodWithPortions(id: string): Promise<{ food: FoodItem; portions: FoodPortion[] } | null> {
  const r = await runAction(async ({ supabase }) => {
    const food = check(await supabase.from("food_items").select("*").eq("id", id).single());
    const portions = check(await supabase.from("food_portions").select("*").eq("food_id", id).order("amount"));
    return { ok: true, data: { food, portions } };
  }, { revalidate: false });
  return r.ok ? (r.data as { food: FoodItem; portions: FoodPortion[] }) : null;
}

const entrySchema = z.object({
  id: f.optId(),
  eaten_on: f.date(),
  meal_type_id: f.optId(),
  food_id: f.id(),
  quantity: f.num("Quantidade", 0.01, 100000),
  unit: z.string().min(1),
});

async function computeEntry(
  supabase: Awaited<ReturnType<typeof import("@/lib/supabase/server").createClient>>,
  foodId: string,
  quantity: number,
  unit: string,
) {
  const food = check(await supabase.from("food_items").select("*").eq("id", foodId).single()) as FoodItem;
  const portions = check(await supabase.from("food_portions").select("id,label,amount").eq("food_id", foodId)) as Portion[];
  const resolved = resolveAmount(food, quantity, unit, portions.map((p) => ({ ...p, amount: Number(p.amount) })));
  if (!resolved.ok) throw new UserError(resolved.error);
  const n = nutrientsFor(
    { kcal: food.kcal, protein_g: food.protein_g, carb_g: food.carb_g, fat_g: food.fat_g },
    resolved.baseAmount,
  );
  return {
    food_name: food.brand ? `${food.name} (${food.brand})` : food.name,
    food_source: food.source,
    unit_label: resolved.unitLabel,
    base_amount: resolved.baseAmount,
    ...n,
  };
}

export async function saveMealEntry(_: Prev, fd: FormData) {
  return runAction(async ({ supabase }) => {
    const d = parseForm(entrySchema, fd);
    const computed = await computeEntry(supabase, d.food_id, d.quantity, d.unit);
    const row = { eaten_on: d.eaten_on, meal_type_id: d.meal_type_id, food_id: d.food_id, quantity: d.quantity, ...computed };
    if (d.id) check(await supabase.from("meal_entries").update(row).eq("id", d.id));
    else check(await supabase.from("meal_entries").insert(row));
    const kcal = computed.kcal === null ? "kcal indisponível na fonte" : `${Math.round(computed.kcal)} kcal`;
    return { ok: true, message: `${computed.food_name.split(",")[0]} · ${kcal}` };
  });
}

export async function deleteMealEntry(id: string) {
  return runAction(async ({ supabase }) => {
    check(await supabase.from("meal_entries").delete().eq("id", id));
    return { ok: true, message: "Item removido" };
  });
}

/** Repete os itens de uma refeição de outro dia (snapshot recalculado com os dados atuais). */
export async function repeatMeal(fromDate: string, mealTypeId: string | null, toDate: string) {
  return runAction(async ({ supabase }) => {
    if (!isYmd(fromDate) || !isYmd(toDate)) throw new UserError("Data inválida");
    let q = supabase.from("meal_entries").select("*").eq("eaten_on", fromDate);
    q = mealTypeId ? q.eq("meal_type_id", mealTypeId) : q.is("meal_type_id", null);
    const items = check(await q) as MealEntry[];
    if (!items.length) throw new UserError("Nada registrado nessa refeição no dia escolhido.");
    const rows = items.map(({ id: _id, created_at: _c, ...rest }) => {
      void _id; void _c;
      return { ...rest, eaten_on: toDate };
    });
    check(await supabase.from("meal_entries").insert(rows));
    return { ok: true, message: `${rows.length} item(ns) copiados` };
  });
}

const labelFoodSchema = z.object({
  name: f.text("Nome", 200),
  brand: f.optText(100),
  base_unit: z.enum(["g", "ml"]).default("g"),
  serving_amount: f.num("Porção do rótulo", 0.1, 10000),
  serving_label: f.optText(60),
  kcal: f.optNum(0, 10000),
  protein_g: f.optNum(0, 1000),
  carb_g: f.optNum(0, 1000),
  fat_g: f.optNum(0, 1000),
  fiber_g: f.optNum(0, 1000),
  sodium_mg: f.optNum(0, 100000),
  preparation: z.preprocess((v) => (v === "" ? null : v), z.enum(["raw", "cooked", "prepared", "industrialized"]).nullable()),
});

/** Alimento a partir do rótulo: valores informados por porção são convertidos para 100 g/ml. */
export async function createLabelFood(_: Prev, fd: FormData) {
  return runAction(async ({ supabase, userId }) => {
    const d = parseForm(labelFoodSchema, fd);
    if (d.kcal === null) throw new UserError("Informe ao menos as calorias do rótulo.");
    const per100 = (v: number | null) => (v === null ? null : Math.round((v * 10000) / d.serving_amount) / 100);
    const food = check(
      await supabase
        .from("food_items")
        .insert({
          user_id: userId,
          name: d.name,
          brand: d.brand,
          base_unit: d.base_unit,
          preparation: d.preparation ?? "industrialized",
          kcal: per100(d.kcal),
          protein_g: per100(d.protein_g),
          carb_g: per100(d.carb_g),
          fat_g: per100(d.fat_g),
          fiber_g: per100(d.fiber_g),
          sodium_mg: per100(d.sodium_mg),
          source: "label",
          source_note: `Rótulo do fabricante: porção de ${d.serving_amount} ${d.base_unit}`,
        })
        .select("id")
        .single(),
    ) as { id: string };
    check(
      await supabase.from("food_portions").insert({
        user_id: userId,
        food_id: food.id,
        label: d.serving_label || `porção do rótulo (${d.serving_amount} ${d.base_unit})`,
        amount: d.serving_amount,
        source: "label",
      }),
    );
    return { ok: true, message: "Alimento cadastrado a partir do rótulo", id: food.id };
  });
}

const editFoodSchema = z.object({
  id: f.id(),
  name: f.text("Nome", 200),
  kcal: f.optNum(0, 10000),
  protein_g: f.optNum(0, 1000),
  carb_g: f.optNum(0, 1000),
  fat_g: f.optNum(0, 1000),
  fiber_g: f.optNum(0, 1000),
  sodium_mg: f.optNum(0, 100000),
  reason: f.optText(300),
});

/**
 * Correção manual. Alimentos da base de referência nunca são alterados: cria-se uma cópia
 * do usuário marcada como editada, com referência à origem.
 */
export async function editFood(_: Prev, fd: FormData) {
  return runAction(async ({ supabase, userId }) => {
    const d = parseForm(editFoodSchema, fd);
    const food = check(await supabase.from("food_items").select("*").eq("id", d.id).single()) as FoodItem;
    const values = { kcal: d.kcal, protein_g: d.protein_g, carb_g: d.carb_g, fat_g: d.fat_g, fiber_g: d.fiber_g, sodium_mg: d.sodium_mg };
    if (food.user_id === null) {
      const origin = `${food.source.toUpperCase()}${food.source_ref ? " #" + food.source_ref : ""}`;
      const copy = check(
        await supabase
          .from("food_items")
          .insert({
            user_id: userId,
            name: d.name,
            category: food.category,
            preparation: food.preparation,
            base_unit: food.base_unit,
            ...values,
            source: "user",
            source_note: `Editado pelo usuário a partir de ${origin}${d.reason ? ": " + d.reason : ""}`,
            based_on_id: food.id,
            is_user_edited: true,
          })
          .select("id")
          .single(),
      ) as { id: string };
      return { ok: true, message: "Cópia editada criada (a base original foi mantida)", id: copy.id };
    }
    check(
      await supabase
        .from("food_items")
        .update({
          name: d.name,
          ...values,
          is_user_edited: true,
          source_note: [food.source_note, d.reason ? `Editado: ${d.reason}` : "Editado pelo usuário"].filter(Boolean).join(" · "),
        })
        .eq("id", d.id),
    );
    return { ok: true, message: "Alimento atualizado" };
  });
}

export async function archiveFood(id: string) {
  return runAction(async ({ supabase }) => {
    check(await supabase.from("food_items").update({ archived_at: new Date().toISOString() }).eq("id", id));
    return { ok: true, message: "Alimento arquivado" };
  });
}

export async function addPortion(_: Prev, fd: FormData) {
  return runAction(async ({ supabase, userId }) => {
    const d = parseForm(
      z.object({
        food_id: f.id(),
        label: f.text("Nome da porção", 60),
        amount: f.num("Peso/volume", 0.1, 10000),
        source: z.enum(["label", "user"]).default("user"),
      }),
      fd,
    );
    check(await supabase.from("food_portions").insert({ ...d, user_id: userId }));
    return { ok: true, message: "Porção cadastrada" };
  });
}

export async function deletePortion(id: string) {
  return runAction(async ({ supabase }) => {
    check(await supabase.from("food_portions").delete().eq("id", id));
  });
}

// ---------------------------------------------------------------------------
// USDA FoodData Central (fonte complementar)
// ---------------------------------------------------------------------------
interface UsdaFood {
  fdcId: number;
  description: string;
  dataType: string;
  brandOwner?: string;
  foodNutrients: { nutrientId?: number; nutrientNumber?: string; value?: number; amount?: number; nutrient?: { id: number; number: string } }[];
}

const USDA_IDS = { kcal: [1008, 2047, 2048], protein: [1003], carb: [1005], fat: [1004], fiber: [1079], sodium: [1093] };

function usdaValue(food: UsdaFood, ids: number[]): number | null {
  for (const id of ids) {
    const n = food.foodNutrients.find((x) => (x.nutrientId ?? x.nutrient?.id) === id);
    const v = n?.value ?? n?.amount;
    if (typeof v === "number") return Math.round(v * 100) / 100;
  }
  return null;
}

export async function searchUsda(q: string) {
  const term = q.trim();
  if (term.length < 2) return { ok: true as const, foods: [] };
  const key = process.env.USDA_API_KEY || "DEMO_KEY";
  try {
    const url = new URL("https://api.nal.usda.gov/fdc/v1/foods/search");
    url.searchParams.set("api_key", key);
    url.searchParams.set("query", term);
    url.searchParams.set("pageSize", "15");
    url.searchParams.set("dataType", "Foundation,SR Legacy");
    const res = await fetch(url, { cache: "no-store" });
    if (!res.ok) return { ok: false as const, error: res.status === 429 ? "Limite da API USDA atingido. Configure USDA_API_KEY." : "USDA indisponível" };
    const json = (await res.json()) as { foods: UsdaFood[] };
    return {
      ok: true as const,
      foods: json.foods.map((x) => ({
        fdcId: x.fdcId,
        name: x.description,
        dataType: x.dataType,
        kcal: usdaValue(x, USDA_IDS.kcal),
        protein_g: usdaValue(x, USDA_IDS.protein),
        carb_g: usdaValue(x, USDA_IDS.carb),
        fat_g: usdaValue(x, USDA_IDS.fat),
      })),
    };
  } catch {
    return { ok: false as const, error: "Não foi possível consultar o USDA agora." };
  }
}

export async function importUsdaFood(fdcId: number, displayName: string) {
  return runAction(async ({ supabase, userId }) => {
    const key = process.env.USDA_API_KEY || "DEMO_KEY";
    const res = await fetch(`https://api.nal.usda.gov/fdc/v1/food/${fdcId}?api_key=${key}`, { cache: "no-store" });
    if (!res.ok) throw new UserError("Não foi possível obter o alimento no USDA.");
    const food = (await res.json()) as UsdaFood;
    const created = check(
      await supabase
        .from("food_items")
        .insert({
          user_id: userId,
          name: displayName.trim() || food.description,
          kcal: usdaValue(food, USDA_IDS.kcal),
          protein_g: usdaValue(food, USDA_IDS.protein),
          carb_g: usdaValue(food, USDA_IDS.carb),
          fat_g: usdaValue(food, USDA_IDS.fat),
          fiber_g: usdaValue(food, USDA_IDS.fiber),
          sodium_mg: usdaValue(food, USDA_IDS.sodium),
          source: "usda",
          source_ref: String(fdcId),
          source_note: `USDA FoodData Central (${food.dataType}): ${food.description}`,
        })
        .select("id")
        .single(),
    ) as { id: string };
    return { ok: true, message: "Importado do USDA", id: created.id };
  });
}
