"use server";

import { isScheduledOn, parseSchedule } from "@/domain/habits";
import { runAction } from "@/lib/actions";
import type { Category, FinancialAccount, Habit, HabitLog } from "@/lib/types";

export interface QuickAddData {
  today: string;
  accounts: Pick<FinancialAccount, "id" | "name" | "kind" | "closing_day" | "due_day">[];
  categories: Pick<Category, "id" | "name" | "kind" | "parent_id">[];
  history: { d: string; c: string }[];
  habits: { habit: Pick<Habit, "id" | "name" | "kind" | "measure" | "target_value" | "unit">; status: HabitLog["status"] | null; value: number | null }[];
  waterButtons: number[];
  waterGoal: number;
  waterToday: number;
}

/** Dados do registro rápido, carregados só quando o painel abre. */
export async function getQuickAddData(): Promise<QuickAddData | null> {
  const r = await runAction(
    async ({ supabase, today, userId }) => {
      const [acc, cat, hist, habits, logs, profile, water] = await Promise.all([
        supabase.from("financial_accounts").select("id,name,kind,closing_day,due_day").is("archived_at", null).order("created_at"),
        supabase.from("categories").select("id,name,kind,parent_id").is("archived_at", null).order("position"),
        supabase
          .from("transactions")
          .select("description,category_id")
          .not("category_id", "is", null)
          .in("kind", ["expense", "income"])
          .order("created_at", { ascending: false })
          .limit(300),
        supabase.from("habits").select("*").eq("active", true).is("archived_at", null).order("position"),
        supabase.from("habit_logs").select("habit_id,status,value").eq("log_date", today),
        supabase.from("profiles").select("water_buttons,water_goal_ml").eq("id", userId).single(),
        supabase.from("hydration_logs").select("amount_ml").eq("log_date", today),
      ]);
      const logMap = new Map(((logs.data ?? []) as Pick<HabitLog, "habit_id" | "status" | "value">[]).map((l) => [l.habit_id, l]));
      const data: QuickAddData = {
        today,
        accounts: (acc.data ?? []) as QuickAddData["accounts"],
        categories: (cat.data ?? []) as QuickAddData["categories"],
        history: ((hist.data ?? []) as { description: string; category_id: string }[]).map((h) => ({
          d: h.description.trim().toLowerCase(),
          c: h.category_id,
        })),
        habits: ((habits.data ?? []) as Habit[])
          .filter((h) => isScheduledOn({ ...h, schedule: parseSchedule(h.schedule) }, today))
          .map((h) => ({ habit: h, status: logMap.get(h.id)?.status ?? null, value: logMap.get(h.id)?.value ?? null })),
        waterButtons: (profile.data?.water_buttons as number[]) ?? [200, 300, 500],
        waterGoal: (profile.data?.water_goal_ml as number) ?? 2500,
        waterToday: ((water.data ?? []) as { amount_ml: number }[]).reduce((s, w) => s + w.amount_ml, 0),
      };
      return { ok: true, data };
    },
    { revalidate: false },
  );
  return r.ok ? (r.data as QuickAddData) : null;
}
