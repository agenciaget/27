import { NextResponse } from "next/server";
import { getAuthUser } from "@/lib/supabase/auth";
import { createClient } from "@/lib/supabase/server";

const TABLES = [
  "profiles", "life_areas", "contexts", "goals", "goal_progress_logs", "goal_milestones", "projects", "tasks",
  "calendar_events", "inbox_items", "notes", "habits", "habit_logs", "body_metrics", "nutrition_targets", "meal_types",
  "meal_entries", "hydration_logs", "exercises", "workout_plans", "workout_plan_exercises",
  "workout_sessions", "workout_sets", "sports_activities", "financial_accounts", "categories", "recurring_rules",
  "transactions", "installments", "net_worth_items", "net_worth_valuations", "financial_goals",
  "financial_goal_contributions", "planned_purchases", "focus_sessions", "reviews",
] as const;

export const dynamic = "force-dynamic";

/** Exporta todos os dados do usuário (RLS garante que só os próprios registros são lidos). */
export async function GET() {
  const supabase = await createClient();
  const user = await getAuthUser(supabase);
  if (!user) return NextResponse.json({ error: "Não autenticado" }, { status: 401 });

  const out: Record<string, unknown> = { exported_at: new Date().toISOString(), format: "life-os/1" };
  for (const t of TABLES) {
    const all: unknown[] = [];
    for (let from = 0; ; from += 1000) {
      const { data, error } = await supabase.from(t).select("*").range(from, from + 999);
      if (error) return NextResponse.json({ error: `Falha ao exportar ${t}` }, { status: 500 });
      all.push(...(data ?? []));
      if (!data || data.length < 1000) break;
    }
    out[t] = all;
  }
  // alimentos próprios (a base TACO de referência não é exportada)
  const { data: foods } = await supabase.from("food_items").select("*").eq("user_id", user.id);
  out.food_items = foods ?? [];
  const { data: portions } = await supabase.from("food_portions").select("*").eq("user_id", user.id);
  out.food_portions = portions ?? [];

  const date = new Date().toISOString().slice(0, 10);
  return new NextResponse(JSON.stringify(out, null, 2), {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="life-os-${date}.json"`,
      "Cache-Control": "no-store",
    },
  });
}
