-- Free trial (no card required), subscriptions and access rules.
-- Pricing, trial length and plan availability live in tables, so they change without a deploy.
-- Data is never deleted when access ends: users keep read access and export; only new writes need access.

-- ───────── Configuration ─────────
create table public.app_config (
  key text primary key,
  value jsonb not null,
  updated_at timestamptz not null default now()
);
insert into public.app_config (key, value) values
  ('trial_days', '7'::jsonb),
  ('past_due_grace_days', '7'::jsonb);

create table public.billing_plans (
  id text primary key,                          -- 'monthly-usd', 'annual-usd', …
  name text not null,
  interval text not null check (interval in ('month', 'year')),
  currency char(3) not null default 'usd',
  unit_amount int not null check (unit_amount >= 0),   -- cents, for display; Stripe is the source of truth
  stripe_price_id text,                         -- set per environment (test or live price id)
  region text,                                  -- null = default / worldwide
  active boolean not null default true,
  sort int not null default 0
);
insert into public.billing_plans (id, name, interval, currency, unit_amount, sort) values
  ('monthly-usd', 'Monthly', 'month', 'usd', 500, 1),
  ('annual-usd', 'Annual', 'year', 'usd', 2999, 2);

-- ───────── Trial ─────────
alter table public.profiles add column trial_started_at timestamptz not null default now();

-- Users can edit their own profile, but never their trial clock (only the server / service role can).
create or replace function public.protect_trial_start() returns trigger
language plpgsql as $$
begin
  if coalesce(auth.role(), '') <> 'service_role' then
    if tg_op = 'INSERT' then
      new.trial_started_at := now();
    else
      new.trial_started_at := old.trial_started_at;
    end if;
  end if;
  return new;
end $$;
create trigger profiles_protect_trial before insert or update on public.profiles
  for each row execute function public.protect_trial_start();

-- ───────── Billing mirror (written only by the server using the service role) ─────────
create table public.billing_customers (
  user_id uuid primary key references auth.users (id) on delete cascade,
  stripe_customer_id text unique not null,
  created_at timestamptz not null default now()
);

create table public.subscriptions (
  id text primary key,                          -- Stripe subscription id
  user_id uuid not null references auth.users (id) on delete cascade,
  plan_id text references public.billing_plans (id),
  stripe_price_id text,
  status text not null,                         -- trialing | active | past_due | canceled | unpaid | incomplete | incomplete_expired | paused
  current_period_end timestamptz,
  cancel_at_period_end boolean not null default false,
  trial_end timestamptz,
  last_event_at timestamptz,                    -- ignore out-of-order webhook events
  updated_at timestamptz not null default now()
);
create index on public.subscriptions (user_id);

create table public.complimentary_grants (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  reason text not null,
  granted_by uuid references auth.users (id),
  expires_at timestamptz,
  created_at timestamptz not null default now()
);
create index on public.complimentary_grants (user_id);

create table public.stripe_events (              -- webhook idempotency
  id text primary key,
  type text not null,
  received_at timestamptz not null default now()
);

alter table public.app_config enable row level security;
alter table public.billing_plans enable row level security;
alter table public.billing_customers enable row level security;
alter table public.subscriptions enable row level security;
alter table public.complimentary_grants enable row level security;
alter table public.stripe_events enable row level security;

create policy "app_config_read" on public.app_config for select to anon, authenticated using (true);
create policy "billing_plans_read" on public.billing_plans for select to anon, authenticated using (active);
create policy "billing_customers_own" on public.billing_customers for select to authenticated using (user_id = auth.uid());
create policy "subscriptions_own" on public.subscriptions for select to authenticated using (user_id = auth.uid());
create policy "comp_grants_own" on public.complimentary_grants for select to authenticated using (user_id = auth.uid());
-- No insert/update/delete policies: only the service role (webhooks, admin) writes these tables. stripe_events has no user policies at all.

-- ───────── Access ─────────
create or replace function public.entitlement(uid uuid default auth.uid())
returns table (
  has_access boolean,
  reason text,                 -- 'subscription' | 'trial' | 'complimentary' | 'grace' | 'none'
  trial_ends_at timestamptz,
  subscription_status text,
  plan_id text,
  current_period_end timestamptz,
  cancel_at_period_end boolean
)
language sql stable security definer set search_path = public as $$
  with cfg as (
    select coalesce((select (value)::text::int from app_config where key = 'trial_days'), 7) as trial_days,
           coalesce((select (value)::text::int from app_config where key = 'past_due_grace_days'), 7) as grace_days
  ),
  p as (select trial_started_at from profiles where id = uid),
  s as (
    select * from subscriptions where user_id = uid
    order by (status in ('active', 'trialing')) desc, current_period_end desc nulls last limit 1
  ),
  g as (select 1 from complimentary_grants where user_id = uid and (expires_at is null or expires_at > now()) limit 1)
  select
    case
      when uid is distinct from auth.uid() and auth.role() <> 'service_role' then false
      when exists (select 1 from s where status in ('active', 'trialing')) then true
      when exists (select 1 from g) then true
      when exists (select 1 from s where status = 'past_due' and current_period_end > now() - make_interval(days => (select grace_days from cfg))) then true
      when (select trial_started_at from p) + make_interval(days => (select trial_days from cfg)) > now() then true
      else false
    end,
    case
      when exists (select 1 from s where status in ('active', 'trialing')) then 'subscription'
      when exists (select 1 from g) then 'complimentary'
      when exists (select 1 from s where status = 'past_due') then 'grace'
      when (select trial_started_at from p) + make_interval(days => (select trial_days from cfg)) > now() then 'trial'
      else 'none'
    end,
    (select trial_started_at from p) + make_interval(days => (select trial_days from cfg)),
    (select status from s),
    (select plan_id from s),
    (select current_period_end from s),
    coalesce((select cancel_at_period_end from s), false);
$$;

create or replace function public.has_access(uid uuid default auth.uid())
returns boolean language sql stable security definer set search_path = public as $$
  select coalesce((select has_access from public.entitlement(uid)), false);
$$;

revoke all on function public.entitlement(uuid) from public;
grant execute on function public.entitlement(uuid) to authenticated, service_role;
revoke all on function public.has_access(uuid) from public;
grant execute on function public.has_access(uuid) to authenticated, service_role;

-- Server-side enforcement: without access, users can still READ, EXPORT and DELETE their data,
-- but cannot create or change planning content. Profiles and reminder dismissals stay editable.
do $$
declare
  t text;
begin
  foreach t in array array[
    'annual_plans', 'life_categories', 'wishlist_items', 'themes', 'goals', 'goal_themes',
    'monthly_plans', 'goal_months', 'milestones', 'weekly_plans', 'activities', 'recurring_activities',
    'accountability_partners', 'checkins', 'prayers', 'reflections'
  ] loop
    execute format('drop policy "%s_insert_own" on public.%I', t, t);
    execute format('drop policy "%s_update_own" on public.%I', t, t);
    execute format('create policy "%s_insert_own" on public.%I for insert to authenticated with check (user_id = auth.uid() and public.has_access())', t, t);
    execute format('create policy "%s_update_own" on public.%I for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid() and public.has_access())', t, t);
  end loop;
end $$;
