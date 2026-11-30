-- Guided journeys: a per-user content preference layered on the shared planning engine.
-- No check constraint on purpose: new journeys are added in application content without a schema change.
alter table public.profiles add column journey text not null default 'faith' check (char_length(journey) between 1 and 40);

-- Core values chosen during the Purpose journey (kept when switching journeys).
alter table public.annual_plans add column core_values text[] not null default '{}';
