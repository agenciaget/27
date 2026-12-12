/** Tipos das linhas do banco (espelham supabase/migrations). */
import type { Schedule } from "@/domain/habits";
import type { TaskRecurrence } from "@/domain/recurrence";

export interface Profile {
  id: string;
  display_name: string | null;
  birth_date: string | null;
  sex: "male" | "female" | null;
  height_cm: number | null;
  activity_level: "sedentary" | "light" | "moderate" | "active" | "very_active";
  body_goal: "gain" | "maintain" | "lose";
  timezone: string;
  water_goal_ml: number;
  water_buttons: number[];
  rest_default_sec: number;
  track_rir: boolean;
  last_seen_on: string | null;
}

export interface LifeArea { id: string; name: string; color: string | null; position: number; archived_at: string | null }
export interface Context { id: string; name: string; position: number; archived_at: string | null }

export type GoalStatus = "active" | "paused" | "done" | "dropped";
export interface Goal {
  id: string;
  area_id: string | null;
  title: string;
  description: string | null;
  why: string | null;
  start_date: string | null;
  due_date: string | null;
  metric: string | null;
  unit: string | null;
  start_value: number | null;
  target_value: number | null;
  current_value: number | null;
  status: GoalStatus;
  priority: number;
  archived_at: string | null;
  created_at: string;
}
export interface GoalProgressLog { id: string; goal_id: string; value: number; note: string | null; logged_on: string }
export interface GoalMilestone { id: string; goal_id: string; title: string; due_date: string | null; done_at: string | null; position: number }

export interface Project {
  id: string;
  goal_id: string | null;
  area_id: string | null;
  context_id: string | null;
  title: string;
  description: string | null;
  status: GoalStatus;
  due_date: string | null;
  archived_at: string | null;
}

export type TaskStatus = "todo" | "doing" | "done" | "canceled";
export interface Task {
  id: string;
  position?: number;
  project_id: string | null;
  goal_id: string | null;
  context_id: string | null;
  title: string;
  notes: string | null;
  due_date: string | null;
  due_time: string | null;
  priority: number;
  status: TaskStatus;
  focus_on: string | null;
  estimate_min: number | null;
  spent_min: number;
  recurrence: TaskRecurrence | null;
  completed_at: string | null;
  archived_at: string | null;
  created_at: string;
}

export type EventKind = "event" | "appointment" | "trip" | "holiday" | "party" | "exam" | "deadline" | "milestone";
export interface CalendarEvent {
  id: string;
  title: string;
  kind: EventKind;
  all_day: boolean;
  start_date: string;
  end_date: string | null;
  start_time: string | null;
  end_time: string | null;
  location: string | null;
  notes: string | null;
  goal_id: string | null;
}

export interface InboxItem { id: string; content: string; processed_at: string | null; converted_to: string | null; created_at: string }
export interface Note { id: string; title: string | null; body: string; pinned: boolean; archived_at: string | null; created_at: string; updated_at: string }

export interface Habit {
  id: string;
  area_id: string | null;
  name: string;
  description: string | null;
  kind: "build" | "reduce";
  measure: "check" | "count" | "duration";
  target_value: number | null;
  unit: string | null;
  schedule: Schedule;
  preferred_time: string | null;
  start_date: string;
  active: boolean;
  position: number;
  archived_at: string | null;
}
export interface HabitLog {
  id: string;
  habit_id: string;
  log_date: string;
  status: "done" | "partial" | "missed" | "occurred" | "avoided";
  value: number | null;
  note: string | null;
}

export interface BodyMetric { id: string; measured_on: string; weight_kg: number | null; body_fat_pct: number | null; waist_cm: number | null; notes: string | null }
export interface NutritionTarget {
  id: string;
  valid_from: string;
  kcal: number;
  protein_g: number | null;
  carb_g: number | null;
  fat_g: number | null;
  source: "estimate" | "professional" | "manual";
  notes: string | null;
}
export interface MealType { id: string; name: string; position: number; active: boolean }
export interface FoodItem {
  id: string;
  user_id: string | null;
  name: string;
  brand: string | null;
  category: string | null;
  preparation: "raw" | "cooked" | "prepared" | "industrialized" | null;
  base_unit: "g" | "ml";
  kcal: number | null;
  protein_g: number | null;
  carb_g: number | null;
  fat_g: number | null;
  fiber_g: number | null;
  sodium_mg: number | null;
  trace_fields: string[];
  source: "taco" | "usda" | "label" | "user";
  source_ref: string | null;
  source_note: string | null;
  based_on_id: string | null;
  is_user_edited: boolean;
  archived_at: string | null;
}
export interface FoodPortion { id: string; user_id: string | null; food_id: string; label: string; amount: number; source: string }
export interface MealEntry {
  id: string;
  eaten_on: string;
  meal_type_id: string | null;
  food_id: string | null;
  food_name: string;
  food_source: string;
  quantity: number;
  unit_label: string;
  base_amount: number;
  kcal: number | null;
  protein_g: number | null;
  carb_g: number | null;
  fat_g: number | null;
  created_at: string;
}
export interface HydrationLog { id: string; log_date: string; logged_at: string; amount_ml: number }

export interface Exercise {
  id: string;
  name: string;
  muscle_group: string | null;
  equipment: string | null;
  instructions: string | null;
  notes: string | null;
  reference_url: string | null;
  default_sets: number;
  default_reps: string;
  default_rest_sec: number;
  archived_at: string | null;
}
export interface WorkoutPlan { id: string; name: string; description: string | null; position: number; archived_at: string | null }
export interface WorkoutPlanExercise {
  id: string;
  plan_id: string;
  exercise_id: string;
  position: number;
  sets: number;
  reps_target: string;
  rest_sec: number;
  start_load_kg: number | null;
  intensity: string | null;
  notes: string | null;
}
export interface WorkoutSession {
  id: string;
  plan_id: string | null;
  name: string;
  status: "active" | "finished" | "abandoned";
  session_date: string;
  started_at: string;
  finished_at: string | null;
  rest_ends_at: string | null;
  rest_duration_sec: number | null;
  notes: string | null;
}
export interface WorkoutSet {
  id: string;
  session_id: string;
  exercise_id: string;
  exercise_position: number;
  set_number: number;
  target_reps: string | null;
  rest_sec: number;
  reps: number | null;
  load_kg: number | null;
  rir: number | null;
  rpe: number | null;
  status: "planned" | "done" | "skipped";
  notes: string | null;
  completed_at: string | null;
}
export interface SportsActivity {
  id: string;
  modality: string;
  activity_date: string;
  start_time: string | null;
  duration_min: number;
  intensity: number | null;
  location: string | null;
  notes: string | null;
}

export type AccountKind = "checking" | "digital" | "cash" | "savings" | "investment" | "credit_card" | "other";
export interface FinancialAccount {
  id: string;
  name: string;
  kind: AccountKind;
  institution: string | null;
  opening_balance_cents: number;
  credit_limit_cents: number | null;
  closing_day: number | null;
  due_day: number | null;
  payment_account_id: string | null;
  archived_at: string | null;
}
export interface Category {
  id: string;
  parent_id: string | null;
  name: string;
  kind: "expense" | "income";
  essential: boolean | null;
  monthly_budget_cents: number | null;
  position: number;
  archived_at: string | null;
}
export interface Transaction {
  id: string;
  kind: "expense" | "income" | "transfer" | "refund";
  description: string;
  amount_cents: number;
  account_id: string;
  to_account_id: string | null;
  category_id: string | null;
  occurred_on: string;
  settled_on: string | null;
  status: "planned" | "pending" | "settled" | "canceled";
  payment_method: string | null;
  merchant: string | null;
  notes: string | null;
  refund_of_id: string | null;
  installments_count: number;
  invoice_month: string | null;
  recurring_rule_id: string | null;
  created_at: string;
}
export interface Installment {
  id: string;
  transaction_id: string;
  account_id: string;
  number: number;
  total: number;
  amount_cents: number;
  invoice_month: string;
  due_date: string;
}
export interface RecurringRule {
  id: string;
  kind: "expense" | "income";
  description: string;
  amount_cents: number;
  account_id: string;
  category_id: string | null;
  frequency: "weekly" | "monthly" | "yearly";
  start_date: string;
  end_date: string | null;
  active: boolean;
}
export interface NetWorthItem { id: string; kind: "asset" | "liability"; type: string; name: string; institution: string | null; notes: string | null; archived_at: string | null }
export interface NetWorthValuation { id: string; item_id: string; valued_on: string; value_cents: number }
export interface FinancialGoal { id: string; name: string; target_cents: number; due_date: string | null; account_id: string | null; status: "active" | "done" | "dropped"; notes: string | null }
export interface FinancialGoalContribution { id: string; goal_id: string; amount_cents: number; contributed_on: string; note: string | null }
export interface PlannedPurchase {
  id: string;
  name: string;
  category: string | null;
  estimated_cents: number | null;
  priority: number;
  desired_date: string | null;
  occasion: string | null;
  status: "idea" | "planned" | "saving" | "done" | "canceled";
  financial_goal_id: string | null;
  notes: string | null;
}

export interface FocusSession {
  id: string;
  task_id: string | null;
  context_id: string | null;
  label: string | null;
  session_date: string;
  started_at: string;
  planned_min: number;
  actual_min: number | null;
  status: "active" | "completed" | "interrupted";
  note: string | null;
}
export interface Review { id: string; period: "week" | "month" | "year"; period_start: string; answers: Record<string, string>; updated_at: string }
