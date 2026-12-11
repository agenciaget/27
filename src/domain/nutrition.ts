/**
 * Cálculos nutricionais. Regras (PARTE 15.2):
 *  - nunca inventar valores: nutriente ausente na fonte = null, e o total do dia marca "incompleto";
 *  - conversões de unidade são ESPECÍFICAS do alimento (porções cadastradas), nunca genéricas;
 *  - estimativas são sempre rotuladas como estimativas.
 */

export interface FoodNutrients {
  kcal: number | null;
  protein_g: number | null;
  carb_g: number | null;
  fat_g: number | null;
}

export interface Food extends FoodNutrients {
  base_unit: "g" | "ml";
}

export interface Portion {
  id: string;
  label: string;
  amount: number; // em g ou ml (base_unit do alimento)
}

export type ResolveResult = { ok: true; baseAmount: number; unitLabel: string } | { ok: false; error: string };

/**
 * Converte quantidade + unidade em gramas/ml do alimento.
 * unit: "base" (g ou ml do próprio alimento) ou o id de uma porção cadastrada.
 */
export function resolveAmount(food: Food, quantity: number, unit: string, portions: Portion[]): ResolveResult {
  if (!Number.isFinite(quantity) || quantity <= 0) return { ok: false, error: "Quantidade inválida" };
  if (unit === "base") return { ok: true, baseAmount: round2(quantity), unitLabel: food.base_unit };
  const portion = portions.find((p) => p.id === unit);
  if (!portion) {
    return { ok: false, error: "Esta unidade não tem conversão cadastrada para este alimento. Informe em " + food.base_unit + "." };
  }
  return { ok: true, baseAmount: round2(quantity * portion.amount), unitLabel: portion.label };
}

function round2(n: number) {
  return Math.round(n * 100) / 100;
}

function scale(per100: number | null, amount: number): number | null {
  return per100 === null || per100 === undefined ? null : round2((Number(per100) * amount) / 100);
}

/** Nutrientes de uma quantidade (g/ml) a partir dos valores por 100. */
export function nutrientsFor(food: FoodNutrients, baseAmount: number): FoodNutrients {
  return {
    kcal: scale(food.kcal, baseAmount),
    protein_g: scale(food.protein_g, baseAmount),
    carb_g: scale(food.carb_g, baseAmount),
    fat_g: scale(food.fat_g, baseAmount),
  };
}

export interface NutrientTotals {
  kcal: number;
  protein_g: number;
  carb_g: number;
  fat_g: number;
  /** quantos itens têm algum nutriente indisponível */
  incompleteItems: number;
}

export function sumNutrients(items: FoodNutrients[]): NutrientTotals {
  const t: NutrientTotals = { kcal: 0, protein_g: 0, carb_g: 0, fat_g: 0, incompleteItems: 0 };
  for (const it of items) {
    let incomplete = false;
    for (const k of ["kcal", "protein_g", "carb_g", "fat_g"] as const) {
      const v = it[k];
      if (v === null || v === undefined) incomplete = true;
      else t[k] += Number(v);
    }
    if (incomplete) t.incompleteItems++;
  }
  t.kcal = Math.round(t.kcal);
  t.protein_g = Math.round(t.protein_g * 10) / 10;
  t.carb_g = Math.round(t.carb_g * 10) / 10;
  t.fat_g = Math.round(t.fat_g * 10) / 10;
  return t;
}

export interface TargetProgress {
  consumed: number;
  target: number | null;
  remaining: number | null; // negativo = ultrapassou
  pct: number | null;
}

export function progress(consumed: number, target: number | null | undefined): TargetProgress {
  if (!target) return { consumed, target: null, remaining: null, pct: null };
  return {
    consumed,
    target,
    remaining: Math.round((target - consumed) * 10) / 10,
    pct: Math.round((consumed / target) * 100),
  };
}

export type Sex = "male" | "female";
export type ActivityLevel = "sedentary" | "light" | "moderate" | "active" | "very_active";
export type BodyGoal = "gain" | "maintain" | "lose";

export const ACTIVITY_FACTORS: Record<ActivityLevel, number> = {
  sedentary: 1.2,
  light: 1.375,
  moderate: 1.55,
  active: 1.725,
  very_active: 1.9,
};

export interface EnergyEstimate {
  bmr: number;
  tdee: number;
  targetKcal: number;
  protein_g: number;
  fat_g: number;
  carb_g: number;
  method: string;
}

/**
 * ESTIMATIVA (Mifflin-St Jeor × fator de atividade). Não substitui orientação profissional.
 * Ajuste do objetivo: +10% (ganho), −15% (redução). Proteína 1,6–2,0 g/kg; gordura 25% das kcal;
 * carboidrato = restante.
 */
export function estimateEnergy(input: {
  sex: Sex;
  age: number;
  weightKg: number;
  heightCm: number;
  activity: ActivityLevel;
  goal: BodyGoal;
}): EnergyEstimate {
  const { sex, age, weightKg, heightCm, activity, goal } = input;
  if (age < 14 || age > 100) throw new Error("Idade fora do intervalo suportado");
  if (weightKg <= 0 || heightCm <= 0) throw new Error("Peso e altura são obrigatórios");
  const bmr = 10 * weightKg + 6.25 * heightCm - 5 * age + (sex === "male" ? 5 : -161);
  const tdee = bmr * ACTIVITY_FACTORS[activity];
  const factor = goal === "gain" ? 1.1 : goal === "lose" ? 0.85 : 1;
  const targetKcal = Math.round((tdee * factor) / 10) * 10;
  const proteinPerKg = goal === "maintain" ? 1.6 : goal === "gain" ? 1.8 : 2.0;
  const protein_g = Math.round(weightKg * proteinPerKg);
  const fat_g = Math.round((targetKcal * 0.25) / 9);
  const carb_g = Math.max(0, Math.round((targetKcal - protein_g * 4 - fat_g * 9) / 4));
  return {
    bmr: Math.round(bmr),
    tdee: Math.round(tdee),
    targetKcal,
    protein_g,
    fat_g,
    carb_g,
    method: "Estimativa Mifflin-St Jeor × fator de atividade",
  };
}

export function ageOn(birthDate: string, on: string): number {
  const [by, bm, bd] = birthDate.split("-").map(Number);
  const [y, m, d] = on.split("-").map(Number);
  let age = y - by;
  if (m < bm || (m === bm && d < bd)) age--;
  return age;
}

/** Amostra pequena: evitar conclusões fortes. */
export function sampleQuality(days: number): "insufficient" | "small" | "ok" {
  if (days < 3) return "insufficient";
  if (days < 7) return "small";
  return "ok";
}
