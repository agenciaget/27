-- Life OS 2027 — schema inicial
-- Convenções:
--   * toda tabela pessoal tem user_id -> auth.users (RLS por dono)
--   * dinheiro em centavos (bigint), nunca float
--   * datas de calendário em `date` (fuso do perfil); instantes em timestamptz
--   * arquivamento (archived_at) em vez de exclusão para dados importantes

create schema if not exists extensions;
create extension if not exists pg_trgm with schema extensions;
create extension if not exists unaccent with schema extensions;

-- ---------------------------------------------------------------------------
-- Utilitários
-- ---------------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end $$;

create or replace function public.normalize_text(t text)
returns text language sql immutable parallel safe
set search_path = ''
as $$ select lower(extensions.unaccent('extensions.unaccent'::regdictionary, coalesce(t, ''))) $$;

-- ---------------------------------------------------------------------------
-- Núcleo
-- ---------------------------------------------------------------------------
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text,
  birth_date date,
  sex text check (sex in ('male', 'female')),
  height_cm numeric(5, 1) check (height_cm between 50 and 260),
  activity_level text not null default 'moderate'
    check (activity_level in ('sedentary', 'light', 'moderate', 'active', 'very_active')),
  body_goal text not null default 'maintain' check (body_goal in ('gain', 'maintain', 'lose')),
  timezone text not null default 'America/Sao_Paulo',
  water_goal_ml integer not null default 2500 check (water_goal_ml between 0 and 10000),
  water_buttons integer[] not null default '{200,300,500}',
  rest_default_sec integer not null default 90 check (rest_default_sec between 0 and 900),
  track_rir boolean not null default false,
  last_seen_on date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.life_areas (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 60),
  color text,
  position integer not null default 0,
  archived_at timestamptz,
  created_at timestamptz not null default now()
);

create table public.contexts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 60),
  position integer not null default 0,
  archived_at timestamptz,
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Planejamento
-- ---------------------------------------------------------------------------
create table public.goals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  area_id uuid references public.life_areas (id) on delete set null,
  title text not null check (char_length(title) between 1 and 200),
  description text,
  why text,
  start_date date,
  due_date date,
  metric text,
  unit text,
  start_value numeric(14, 2),
  target_value numeric(14, 2),
  current_value numeric(14, 2),
  status text not null default 'active' check (status in ('active', 'paused', 'done', 'dropped')),
  priority smallint not null default 2 check (priority between 1 and 3),
  archived_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.goal_progress_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  goal_id uuid not null references public.goals (id) on delete cascade,
  value numeric(14, 2) not null,
  note text,
  logged_on date not null,
  created_at timestamptz not null default now()
);

create table public.goal_milestones (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  goal_id uuid not null references public.goals (id) on delete cascade,
  title text not null check (char_length(title) between 1 and 200),
  due_date date,
  done_at timestamptz,
  position integer not null default 0,
  created_at timestamptz not null default now()
);

create table public.projects (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  goal_id uuid references public.goals (id) on delete set null,
  area_id uuid references public.life_areas (id) on delete set null,
  context_id uuid references public.contexts (id) on delete set null,
  title text not null check (char_length(title) between 1 and 200),
  description text,
  status text not null default 'active' check (status in ('active', 'paused', 'done', 'dropped')),
  due_date date,
  archived_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.tasks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  project_id uuid references public.projects (id) on delete set null,
  goal_id uuid references public.goals (id) on delete set null,
  context_id uuid references public.contexts (id) on delete set null,
  title text not null check (char_length(title) between 1 and 300),
  notes text,
  due_date date,
  due_time time,
  priority smallint not null default 2 check (priority between 1 and 3),
  status text not null default 'todo' check (status in ('todo', 'doing', 'done', 'canceled')),
  focus_on date, -- marcada como prioridade do dia nesta data
  estimate_min integer check (estimate_min >= 0),
  spent_min integer not null default 0 check (spent_min >= 0),
  recurrence jsonb,
  completed_at timestamptz,
  archived_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.calendar_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  goal_id uuid references public.goals (id) on delete set null,
  title text not null check (char_length(title) between 1 and 200),
  kind text not null default 'event'
    check (kind in ('event', 'appointment', 'trip', 'holiday', 'party', 'exam', 'deadline', 'milestone')),
  all_day boolean not null default true,
  start_date date not null,
  end_date date,
  start_time time,
  end_time time,
  location text,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (end_date is null or end_date >= start_date),
  check (all_day or start_time is not null)
);

create table public.inbox_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  content text not null check (char_length(content) between 1 and 2000),
  processed_at timestamptz,
  converted_to text check (converted_to in ('task', 'goal', 'project', 'event', 'purchase', 'note', 'discarded')),
  converted_id uuid,
  created_at timestamptz not null default now()
);

create table public.notes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  title text,
  body text not null default '',
  pinned boolean not null default false,
  archived_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Hábitos
-- ---------------------------------------------------------------------------
create table public.habits (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  area_id uuid references public.life_areas (id) on delete set null,
  name text not null check (char_length(name) between 1 and 120),
  description text,
  kind text not null default 'build' check (kind in ('build', 'reduce')),
  measure text not null default 'check' check (measure in ('check', 'count', 'duration')),
  target_value numeric(10, 2),
  unit text,
  schedule jsonb not null default '{"type":"daily"}',
  preferred_time time,
  start_date date not null default current_date,
  active boolean not null default true,
  position integer not null default 0,
  archived_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.habit_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  habit_id uuid not null references public.habits (id) on delete cascade,
  log_date date not null,
  -- build: done | partial | missed ; reduce: occurred | avoided
  status text not null check (status in ('done', 'partial', 'missed', 'occurred', 'avoided')),
  value numeric(10, 2),
  note text,
  client_id uuid unique,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (habit_id, log_date)
);

-- ---------------------------------------------------------------------------
-- Saúde, alimentação e hidratação
-- ---------------------------------------------------------------------------
create table public.body_metrics (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  measured_on date not null,
  weight_kg numeric(5, 2) check (weight_kg between 20 and 400),
  body_fat_pct numeric(4, 1) check (body_fat_pct between 2 and 70),
  waist_cm numeric(5, 1),
  notes text,
  created_at timestamptz not null default now(),
  unique (user_id, measured_on)
);

create table public.nutrition_targets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  valid_from date not null,
  kcal integer not null check (kcal between 500 and 10000),
  protein_g numeric(6, 1) check (protein_g >= 0),
  carb_g numeric(6, 1) check (carb_g >= 0),
  fat_g numeric(6, 1) check (fat_g >= 0),
  source text not null check (source in ('estimate', 'professional', 'manual')),
  notes text,
  created_at timestamptz not null default now(),
  unique (user_id, valid_from)
);

create table public.meal_types (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 60),
  position integer not null default 0,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

-- Alimentos: user_id NULL = base de referência (TACO/USDA), somente leitura.
create table public.food_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 200),
  brand text,
  category text,
  preparation text check (preparation in ('raw', 'cooked', 'prepared', 'industrialized')),
  base_unit text not null default 'g' check (base_unit in ('g', 'ml')),
  -- valores por 100 g (ou 100 ml quando base_unit = 'ml'); NULL = dado indisponível
  kcal numeric(8, 2) check (kcal >= 0),
  protein_g numeric(8, 2) check (protein_g >= 0),
  carb_g numeric(8, 2) check (carb_g >= 0),
  fat_g numeric(8, 2) check (fat_g >= 0),
  fiber_g numeric(8, 2) check (fiber_g >= 0),
  sodium_mg numeric(8, 2) check (sodium_mg >= 0),
  trace_fields text[] not null default '{}',
  source text not null check (source in ('taco', 'usda', 'label', 'user')),
  source_ref text,
  source_note text,
  based_on_id uuid references public.food_items (id) on delete set null,
  is_user_edited boolean not null default false,
  archived_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index food_items_reference_unique on public.food_items (source, source_ref) where user_id is null;

-- Conversões específicas do alimento (ex.: 1 fatia = 25 g)
create table public.food_portions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users (id) on delete cascade,
  food_id uuid not null references public.food_items (id) on delete cascade,
  label text not null check (char_length(label) between 1 and 60),
  amount numeric(8, 2) not null check (amount > 0), -- em g ou ml (base_unit do alimento)
  source text not null default 'user' check (source in ('taco', 'usda', 'label', 'user')),
  created_at timestamptz not null default now()
);

create table public.meal_entries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  eaten_on date not null,
  meal_type_id uuid references public.meal_types (id) on delete set null,
  food_id uuid references public.food_items (id) on delete set null,
  -- snapshot no momento do registro (editar o alimento depois não reescreve o passado)
  food_name text not null,
  food_source text not null,
  quantity numeric(10, 2) not null check (quantity > 0),
  unit_label text not null,
  base_amount numeric(10, 2) not null check (base_amount > 0), -- g ou ml resolvidos
  kcal numeric(8, 2),
  protein_g numeric(8, 2),
  carb_g numeric(8, 2),
  fat_g numeric(8, 2),
  client_id uuid unique,
  created_at timestamptz not null default now()
);

create table public.hydration_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  log_date date not null,
  logged_at timestamptz not null default now(),
  amount_ml integer not null check (amount_ml between 1 and 5000),
  client_id uuid unique,
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Treinos
-- ---------------------------------------------------------------------------
create table public.exercises (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 120),
  muscle_group text,
  equipment text,
  instructions text,
  notes text,
  reference_url text,
  default_sets smallint not null default 3 check (default_sets between 1 and 20),
  default_reps text not null default '8-12',
  default_rest_sec integer not null default 90 check (default_rest_sec between 0 and 900),
  archived_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.workout_plans (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 80),
  description text,
  position integer not null default 0,
  archived_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.workout_plan_exercises (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  plan_id uuid not null references public.workout_plans (id) on delete cascade,
  exercise_id uuid not null references public.exercises (id) on delete restrict,
  position integer not null default 0,
  sets smallint not null default 3 check (sets between 1 and 20),
  reps_target text not null default '8-12',
  rest_sec integer not null default 90 check (rest_sec between 0 and 900),
  start_load_kg numeric(6, 2) check (start_load_kg >= 0),
  intensity text,
  notes text,
  created_at timestamptz not null default now()
);

create table public.workout_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  plan_id uuid references public.workout_plans (id) on delete set null,
  name text not null,
  status text not null default 'active' check (status in ('active', 'finished', 'abandoned')),
  session_date date not null,
  started_at timestamptz not null default now(),
  finished_at timestamptz,
  rest_ends_at timestamptz,
  rest_duration_sec integer,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index workout_sessions_one_active on public.workout_sessions (user_id) where status = 'active';

create table public.workout_sets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  session_id uuid not null references public.workout_sessions (id) on delete cascade,
  exercise_id uuid not null references public.exercises (id) on delete restrict,
  exercise_position integer not null,
  set_number smallint not null check (set_number >= 1),
  target_reps text,
  rest_sec integer not null default 90,
  reps smallint check (reps between 0 and 1000),
  load_kg numeric(6, 2) check (load_kg >= 0),
  rir smallint check (rir between 0 and 10),
  rpe numeric(3, 1) check (rpe between 1 and 10),
  status text not null default 'planned' check (status in ('planned', 'done', 'skipped')),
  notes text,
  completed_at timestamptz,
  client_id uuid unique,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (session_id, exercise_position, set_number)
);

create table public.sports_activities (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  modality text not null check (char_length(modality) between 1 and 60),
  activity_date date not null,
  start_time time,
  duration_min integer not null check (duration_min between 1 and 1440),
  intensity smallint check (intensity between 1 and 5),
  location text,
  notes text,
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Finanças
-- ---------------------------------------------------------------------------
create table public.financial_accounts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 80),
  kind text not null check (kind in ('checking', 'digital', 'cash', 'savings', 'investment', 'credit_card', 'other')),
  institution text,
  opening_balance_cents bigint not null default 0,
  credit_limit_cents bigint check (credit_limit_cents >= 0),
  closing_day smallint check (closing_day between 1 and 31),
  due_day smallint check (due_day between 1 and 31),
  payment_account_id uuid references public.financial_accounts (id) on delete set null,
  archived_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (kind <> 'credit_card' or (closing_day is not null and due_day is not null))
);

create table public.categories (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  parent_id uuid references public.categories (id) on delete restrict,
  name text not null check (char_length(name) between 1 and 60),
  kind text not null check (kind in ('expense', 'income')),
  essential boolean,
  monthly_budget_cents bigint check (monthly_budget_cents >= 0),
  position integer not null default 0,
  archived_at timestamptz,
  created_at timestamptz not null default now()
);

create table public.recurring_rules (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  kind text not null check (kind in ('expense', 'income')),
  description text not null,
  amount_cents bigint not null check (amount_cents > 0),
  account_id uuid not null references public.financial_accounts (id) on delete restrict,
  category_id uuid references public.categories (id) on delete set null,
  frequency text not null default 'monthly' check (frequency in ('weekly', 'monthly', 'yearly')),
  start_date date not null,
  end_date date,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  kind text not null check (kind in ('expense', 'income', 'transfer', 'refund')),
  description text not null check (char_length(description) between 1 and 200),
  amount_cents bigint not null check (amount_cents > 0),
  account_id uuid not null references public.financial_accounts (id) on delete restrict,
  to_account_id uuid references public.financial_accounts (id) on delete restrict,
  category_id uuid references public.categories (id) on delete set null,
  occurred_on date not null,          -- competência
  settled_on date,                    -- pagamento/recebimento efetivo
  status text not null default 'settled' check (status in ('planned', 'pending', 'settled', 'canceled')),
  payment_method text,
  merchant text,
  notes text,
  refund_of_id uuid references public.transactions (id) on delete set null,
  installments_count smallint not null default 1 check (installments_count between 1 and 72),
  invoice_month date,                 -- pagamento de fatura / estorno no cartão: fatura alvo (1º dia do mês)
  recurring_rule_id uuid references public.recurring_rules (id) on delete set null,
  client_id uuid unique,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check ((kind = 'transfer') = (to_account_id is not null)),
  check (to_account_id is null or to_account_id <> account_id),
  unique (recurring_rule_id, occurred_on)
);

-- Parcelas de compras no cartão (compra à vista no cartão = 1 parcela)
create table public.installments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  transaction_id uuid not null references public.transactions (id) on delete cascade,
  account_id uuid not null references public.financial_accounts (id) on delete restrict,
  number smallint not null check (number >= 1),
  total smallint not null check (total >= 1),
  amount_cents bigint not null check (amount_cents > 0),
  invoice_month date not null,
  due_date date not null,
  created_at timestamptz not null default now(),
  unique (transaction_id, number)
);

create table public.net_worth_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  kind text not null check (kind in ('asset', 'liability')),
  type text not null default 'other'
    check (type in ('cash', 'investment', 'property', 'vehicle', 'receivable', 'loan', 'financing', 'card', 'other')),
  name text not null check (char_length(name) between 1 and 100),
  institution text,
  notes text,
  archived_at timestamptz,
  created_at timestamptz not null default now()
);

create table public.net_worth_valuations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  item_id uuid not null references public.net_worth_items (id) on delete cascade,
  valued_on date not null,
  value_cents bigint not null check (value_cents >= 0),
  created_at timestamptz not null default now(),
  unique (item_id, valued_on)
);

create table public.financial_goals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 100),
  target_cents bigint not null check (target_cents > 0),
  due_date date,
  account_id uuid references public.financial_accounts (id) on delete set null,
  status text not null default 'active' check (status in ('active', 'done', 'dropped')),
  notes text,
  created_at timestamptz not null default now()
);

create table public.financial_goal_contributions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  goal_id uuid not null references public.financial_goals (id) on delete cascade,
  amount_cents bigint not null check (amount_cents <> 0),
  contributed_on date not null,
  note text,
  created_at timestamptz not null default now()
);

create table public.planned_purchases (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 150),
  category text,
  estimated_cents bigint check (estimated_cents >= 0),
  priority smallint not null default 2 check (priority between 1 and 3),
  desired_date date,
  occasion text,
  status text not null default 'idea' check (status in ('idea', 'planned', 'saving', 'done', 'canceled')),
  financial_goal_id uuid references public.financial_goals (id) on delete set null,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Produtividade e revisões
-- ---------------------------------------------------------------------------
create table public.focus_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  task_id uuid references public.tasks (id) on delete set null,
  context_id uuid references public.contexts (id) on delete set null,
  label text,
  session_date date not null,
  started_at timestamptz not null default now(),
  planned_min integer not null check (planned_min between 1 and 480),
  actual_min integer check (actual_min between 0 and 1440),
  status text not null default 'active' check (status in ('active', 'completed', 'interrupted')),
  note text,
  created_at timestamptz not null default now()
);

create table public.reviews (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  period text not null check (period in ('week', 'month', 'year')),
  period_start date not null,
  answers jsonb not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, period, period_start)
);

-- ---------------------------------------------------------------------------
-- Índices
-- ---------------------------------------------------------------------------
create index on public.goals (user_id, status);
create index on public.goal_progress_logs (goal_id, logged_on);
create index on public.goal_milestones (goal_id);
create index on public.projects (user_id, status);
create index on public.tasks (user_id, status, due_date);
create index on public.tasks (user_id, focus_on);
create index on public.tasks (project_id);
create index on public.calendar_events (user_id, start_date);
create index on public.inbox_items (user_id, processed_at);
create index on public.habits (user_id, active);
create index on public.habit_logs (user_id, log_date);
create index on public.body_metrics (user_id, measured_on);
create index on public.nutrition_targets (user_id, valid_from);
create index on public.meal_entries (user_id, eaten_on);
create index on public.hydration_logs (user_id, log_date);
create index food_items_name_trgm on public.food_items using gin (public.normalize_text(name) extensions.gin_trgm_ops);
create index on public.food_items (user_id);
create index on public.food_portions (food_id);
create index on public.workout_plan_exercises (plan_id, position);
create index on public.workout_sessions (user_id, session_date);
create index on public.workout_sets (session_id);
create index on public.workout_sets (user_id, exercise_id, completed_at);
create index on public.sports_activities (user_id, activity_date);
create index on public.transactions (user_id, occurred_on);
create index on public.transactions (user_id, account_id, occurred_on);
create index on public.transactions (user_id, to_account_id);
create index on public.transactions (user_id, category_id);
create index on public.installments (user_id, account_id, invoice_month);
create index on public.installments (transaction_id);
create index on public.net_worth_valuations (item_id, valued_on);
create index on public.financial_goal_contributions (goal_id);
create index on public.focus_sessions (user_id, session_date);

-- ---------------------------------------------------------------------------
-- updated_at automático
-- ---------------------------------------------------------------------------
do $$
declare t text;
begin
  for t in
    select c.table_name from information_schema.columns c
    where c.table_schema = 'public' and c.column_name = 'updated_at'
  loop
    execute format('create trigger set_updated_at before update on public.%I for each row execute function public.set_updated_at()', t);
  end loop;
end $$;

-- ---------------------------------------------------------------------------
-- Row Level Security
-- ---------------------------------------------------------------------------
alter table public.profiles enable row level security;
create policy "profiles: dono lê" on public.profiles for select to authenticated using (id = (select auth.uid()));
create policy "profiles: dono altera" on public.profiles for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

-- Tabelas pessoais: dono faz tudo, ninguém mais vê nada.
do $$
declare t text;
begin
  for t in
    select c.table_name from information_schema.columns c
    join information_schema.tables tb on tb.table_schema = c.table_schema and tb.table_name = c.table_name
    where c.table_schema = 'public' and c.column_name = 'user_id' and tb.table_type = 'BASE TABLE'
      and c.table_name not in ('food_items', 'food_portions')
  loop
    execute format('alter table public.%I enable row level security', t);
    execute format(
      'create policy "dono: acesso total" on public.%I for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()))',
      t);
  end loop;
end $$;

-- Alimentos e porções: base de referência (user_id null) é somente leitura.
alter table public.food_items enable row level security;
create policy "alimentos: ler base e próprios" on public.food_items for select to authenticated
  using (user_id is null or user_id = (select auth.uid()));
create policy "alimentos: criar próprios" on public.food_items for insert to authenticated
  with check (user_id = (select auth.uid()));
create policy "alimentos: alterar próprios" on public.food_items for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "alimentos: excluir próprios" on public.food_items for delete to authenticated
  using (user_id = (select auth.uid()));

alter table public.food_portions enable row level security;
create policy "porções: ler base e próprias" on public.food_portions for select to authenticated
  using (user_id is null or user_id = (select auth.uid()));
create policy "porções: criar próprias" on public.food_portions for insert to authenticated
  with check (user_id = (select auth.uid()));
create policy "porções: alterar próprias" on public.food_portions for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "porções: excluir próprias" on public.food_portions for delete to authenticated
  using (user_id = (select auth.uid()));

-- ---------------------------------------------------------------------------
-- Novo usuário: perfil + padrões configuráveis
-- ---------------------------------------------------------------------------
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, display_name)
  values (new.id, coalesce(new.raw_user_meta_data ->> 'display_name', split_part(new.email, '@', 1)));

  insert into public.life_areas (user_id, name, position) values
    (new.id, 'Carreira e negócios', 1), (new.id, 'Universidade', 2), (new.id, 'Finanças', 3),
    (new.id, 'Saúde e físico', 4), (new.id, 'Relacionamentos', 5), (new.id, 'Experiências', 6),
    (new.id, 'Desenvolvimento pessoal', 7);

  insert into public.contexts (user_id, name, position) values
    (new.id, 'Trabalho', 1), (new.id, 'Universidade', 2), (new.id, 'Pessoal', 3), (new.id, 'Casa', 4);

  insert into public.meal_types (user_id, name, position) values
    (new.id, 'Café da manhã', 1), (new.id, 'Lanche da manhã', 2), (new.id, 'Almoço', 3),
    (new.id, 'Lanche da tarde', 4), (new.id, 'Jantar', 5), (new.id, 'Ceia', 6);

  insert into public.categories (user_id, name, kind, essential, position) values
    (new.id, 'Mercado', 'expense', true, 1), (new.id, 'Alimentação fora', 'expense', false, 2),
    (new.id, 'Delivery', 'expense', false, 3), (new.id, 'Transporte', 'expense', true, 4),
    (new.id, 'Moradia', 'expense', true, 5), (new.id, 'Saúde', 'expense', true, 6),
    (new.id, 'Esportes', 'expense', false, 7), (new.id, 'Educação', 'expense', true, 8),
    (new.id, 'Assinaturas', 'expense', false, 9), (new.id, 'Lazer', 'expense', false, 10),
    (new.id, 'Viagens', 'expense', false, 11), (new.id, 'Compras pessoais', 'expense', false, 12),
    (new.id, 'Negócios', 'expense', true, 13), (new.id, 'Outros', 'expense', null, 14),
    (new.id, 'Receitas profissionais', 'income', null, 1), (new.id, 'Salário', 'income', null, 2),
    (new.id, 'Outras receitas', 'income', null, 3);

  insert into public.financial_accounts (user_id, name, kind) values (new.id, 'Carteira', 'cash');
  return new;
end $$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();
