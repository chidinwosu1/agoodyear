-- The Good Year: Begin with God — initial schema
-- Every user-owned row carries user_id (defaults to auth.uid()) and is protected by row-level security.
-- IDs are client-generated UUIDs so relationships survive rescheduling and offline edits.

create extension if not exists "pgcrypto";

-- ───────────────────────── Profiles ─────────────────────────
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  first_name text check (char_length(first_name) <= 80),
  timezone text not null default 'UTC',
  color_mode text not null default 'system' check (color_mode in ('system', 'light', 'dark')),
  reminder_prefs jsonb not null default '{}'::jsonb,
  ai_consent boolean not null default false,
  active_plan_id uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint profiles_self check (id = user_id)
);

-- ───────────────────────── Annual plans ─────────────────────────
create table public.annual_plans (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  year int not null check (year between 2000 and 2200),
  vision text,
  word_of_year text check (char_length(word_of_year) <= 60),
  scripture_ref text,
  scripture_text text,
  good_year_answer text,
  focus_areas text[] not null default '{}',
  onboarding_step int not null default 0,
  onboarding_complete boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, year)
);
alter table public.profiles
  add constraint profiles_active_plan_fk foreign key (active_plan_id) references public.annual_plans (id) on delete set null;

-- ───────────────────────── Categories, wishlist, themes ─────────────────────────
create table public.life_categories (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  plan_id uuid not null references public.annual_plans (id) on delete cascade,
  parent_id uuid references public.life_categories (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 80),
  description text,
  is_custom boolean not null default false,
  sort_order int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.themes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  plan_id uuid not null references public.annual_plans (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 80),
  description text,
  color text,
  sort_order int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.accountability_partners (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  plan_id uuid not null references public.annual_plans (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 120),
  contact text,
  support text,
  frequency text not null default 'monthly' check (frequency in ('weekly', 'biweekly', 'monthly', 'quarterly', 'as_needed')),
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.goals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  plan_id uuid not null references public.annual_plans (id) on delete cascade,
  wishlist_item_id uuid,
  category_id uuid references public.life_categories (id) on delete set null,
  partner_id uuid references public.accountability_partners (id) on delete set null,
  title text not null check (char_length(title) between 1 and 200),
  description text,
  why text,
  desired_outcome text,
  success_criteria text,
  target_date date,
  effort text not null default 'medium' check (effort in ('low', 'medium', 'high')),
  cost numeric(12, 2) check (cost is null or cost >= 0),
  resources text,
  dependencies text,
  depends_on uuid[] not null default '{}',
  priority_group text not null default 'unsorted' check (priority_group in ('unsorted', 'must', 'important', 'nice', 'later')),
  priority_rank int not null default 0,
  status text not null default 'not_started' check (status in ('idea', 'not_started', 'in_progress', 'on_hold', 'completed', 'deferred')),
  progress_type text not null default 'milestone' check (progress_type in ('measurable', 'milestone', 'qualitative')),
  target_value numeric,
  current_value numeric,
  unit text,
  manual_progress int not null default 0 check (manual_progress between 0 and 100),
  scripture_ref text,
  scripture_text text,
  prayer text,
  focus_answers jsonb not null default '{}'::jsonb,
  scores jsonb not null default '{}'::jsonb,
  deferred_to_year int,
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.wishlist_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  plan_id uuid not null references public.annual_plans (id) on delete cascade,
  category_id uuid references public.life_categories (id) on delete set null,
  title text not null check (char_length(title) between 1 and 300),
  notes text,
  image_url text check (image_url is null or image_url ~* '^(https://|data:image/)'),
  sort_order int not null default 0,
  converted_goal_id uuid references public.goals (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.goals
  add constraint goals_wishlist_fk foreign key (wishlist_item_id) references public.wishlist_items (id) on delete set null;

create table public.goal_themes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  plan_id uuid not null references public.annual_plans (id) on delete cascade,
  goal_id uuid not null references public.goals (id) on delete cascade,
  theme_id uuid not null references public.themes (id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (goal_id, theme_id)
);

-- ───────────────────────── Monthly / weekly planning ─────────────────────────
create table public.monthly_plans (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  plan_id uuid not null references public.annual_plans (id) on delete cascade,
  month int not null check (month between 1 and 12),
  theme_id uuid references public.themes (id) on delete set null,
  theme_text text,
  why text,
  scripture_ref text,
  scripture_text text,
  prayer text,
  checkin_partner_id uuid references public.accountability_partners (id) on delete set null,
  checkin_date date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (plan_id, month)
);

-- Goals mapped to months (a goal may span several months; one 'primary' per month is enforced in the app)
create table public.goal_months (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  plan_id uuid not null references public.annual_plans (id) on delete cascade,
  goal_id uuid not null references public.goals (id) on delete cascade,
  month int not null check (month between 1 and 12),
  role text not null default 'supporting' check (role in ('primary', 'supporting')),
  sort_order int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (goal_id, month)
);

create table public.milestones (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  plan_id uuid not null references public.annual_plans (id) on delete cascade,
  goal_id uuid not null references public.goals (id) on delete cascade,
  title text not null check (char_length(title) between 1 and 200),
  month int check (month between 1 and 12),
  due_date date,
  completed boolean not null default false,
  completed_at timestamptz,
  sort_order int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.weekly_plans (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  plan_id uuid not null references public.annual_plans (id) on delete cascade,
  week_start date not null,
  month int not null check (month between 1 and 12),
  focus text,
  outcome text,
  goal_id uuid references public.goals (id) on delete set null,
  accountability_note text,
  checkin_date date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (plan_id, week_start)
);

create table public.activities (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  plan_id uuid not null references public.annual_plans (id) on delete cascade,
  goal_id uuid references public.goals (id) on delete set null,
  milestone_id uuid references public.milestones (id) on delete set null,
  parent_activity_id uuid references public.activities (id) on delete cascade,
  title text not null check (char_length(title) between 1 and 200),
  description text,
  scheduled_date date,
  due_date date,
  duration_minutes int check (duration_minutes is null or duration_minutes between 0 and 1440),
  priority text not null default 'medium' check (priority in ('low', 'medium', 'high')),
  status text not null default 'todo' check (status in ('todo', 'done', 'deferred', 'canceled')),
  notes text,
  is_priority boolean not null default false,
  completed_at timestamptz,
  sort_order int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.recurring_activities (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  plan_id uuid not null references public.annual_plans (id) on delete cascade,
  goal_id uuid references public.goals (id) on delete set null,
  milestone_id uuid references public.milestones (id) on delete set null,
  title text not null check (char_length(title) between 1 and 200),
  description text,
  frequency text not null check (frequency in ('daily', 'weekly', 'monthly')),
  weekdays int[] not null default '{}',   -- 0 = Sunday … 6 = Saturday (weekly)
  start_date date not null,
  end_date date,
  duration_minutes int,
  is_habit boolean not null default true,
  completions date[] not null default '{}',
  skipped date[] not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.checkins (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  plan_id uuid not null references public.annual_plans (id) on delete cascade,
  partner_id uuid not null references public.accountability_partners (id) on delete cascade,
  goal_id uuid references public.goals (id) on delete set null,
  date date not null,
  notes text,
  completed boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ───────────────────────── Faith & reflection ─────────────────────────
create table public.prayers (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  plan_id uuid not null references public.annual_plans (id) on delete cascade,
  goal_id uuid references public.goals (id) on delete set null,
  title text,
  body text not null,
  answered boolean not null default false,
  answered_note text,
  answered_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.reflections (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  plan_id uuid not null references public.annual_plans (id) on delete cascade,
  kind text not null check (kind in ('weekly', 'monthly', 'quarterly', 'annual', 'gratitude', 'scripture', 'affirmation', 'journal')),
  period_key text,          -- e.g. 2027-01-04 (week), 2027-01 (month), 2027-Q1, 2027
  goal_id uuid references public.goals (id) on delete set null,
  scripture_ref text,
  title text,
  body text,
  answers jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  plan_id uuid not null references public.annual_plans (id) on delete cascade,
  key text not null,        -- deterministic reminder key, e.g. activity:<id>:<date>
  kind text not null,
  dismissed_at timestamptz,
  snoozed_until date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (plan_id, key)
);

-- ───────────────────────── Shared, read-only content ─────────────────────────
create table public.scriptures (
  id uuid primary key default gen_random_uuid(),
  reference text not null,
  text text not null,
  translation text not null default 'KJV',
  tags text[] not null default '{}',
  month int check (month between 1 and 12),
  created_at timestamptz not null default now()
);

create table public.devotionals (
  id uuid primary key default gen_random_uuid(),
  slug text unique not null,
  title text not null,
  author text not null,
  book text,
  scripture_ref text,
  body text not null,
  sort_order int not null default 0,
  published boolean not null default false,
  created_at timestamptz not null default now()
);

-- ───────────────────────── Indexes ─────────────────────────
create index on public.annual_plans (user_id);
create index on public.life_categories (plan_id);
create index on public.wishlist_items (plan_id);
create index on public.themes (plan_id);
create index on public.goals (plan_id);
create index on public.goal_themes (plan_id);
create index on public.monthly_plans (plan_id);
create index on public.goal_months (plan_id);
create index on public.milestones (plan_id);
create index on public.weekly_plans (plan_id);
create index on public.activities (plan_id, scheduled_date);
create index on public.recurring_activities (plan_id);
create index on public.accountability_partners (plan_id);
create index on public.checkins (plan_id, date);
create index on public.prayers (plan_id);
create index on public.reflections (plan_id, kind);
create index on public.notifications (plan_id);

-- ───────────────────────── updated_at trigger ─────────────────────────
create or replace function public.touch_updated_at() returns trigger
language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end $$;

-- ───────────────────────── Row-level security ─────────────────────────
do $$
declare
  t text;
begin
  foreach t in array array[
    'profiles', 'annual_plans', 'life_categories', 'wishlist_items', 'themes', 'goals', 'goal_themes',
    'monthly_plans', 'goal_months', 'milestones', 'weekly_plans', 'activities', 'recurring_activities',
    'accountability_partners', 'checkins', 'prayers', 'reflections', 'notifications'
  ] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('alter table public.%I force row level security', t);
    execute format('create policy "%s_select_own" on public.%I for select to authenticated using (user_id = auth.uid())', t, t);
    execute format('create policy "%s_insert_own" on public.%I for insert to authenticated with check (user_id = auth.uid())', t, t);
    execute format('create policy "%s_update_own" on public.%I for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid())', t, t);
    execute format('create policy "%s_delete_own" on public.%I for delete to authenticated using (user_id = auth.uid())', t, t);
    execute format('create trigger %s_touch before update on public.%I for each row execute function public.touch_updated_at()', t, t);
  end loop;
end $$;

-- A row may only reference a plan owned by the same user (prevents attaching rows to someone else's plan id).
create or replace function public.assert_plan_owner() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from public.annual_plans p where p.id = new.plan_id and p.user_id = new.user_id) then
    raise exception 'plan does not belong to user';
  end if;
  return new;
end $$;

do $$
declare
  t text;
begin
  foreach t in array array[
    'life_categories', 'wishlist_items', 'themes', 'goals', 'goal_themes', 'monthly_plans', 'goal_months',
    'milestones', 'weekly_plans', 'activities', 'recurring_activities', 'accountability_partners', 'checkins',
    'prayers', 'reflections', 'notifications'
  ] loop
    execute format('create trigger %s_plan_owner before insert or update of plan_id, user_id on public.%I for each row execute function public.assert_plan_owner()', t, t);
  end loop;
end $$;

alter table public.scriptures enable row level security;
alter table public.devotionals enable row level security;
create policy "scriptures_read" on public.scriptures for select to authenticated using (true);
create policy "devotionals_read" on public.devotionals for select to authenticated using (published);

-- Create a profile row automatically when someone signs up.
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, user_id, first_name)
  values (new.id, new.id, nullif(new.raw_user_meta_data ->> 'first_name', ''));
  return new;
end $$;

create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();
