create extension if not exists pgcrypto;

create or replace function public.current_tenant_id()
returns uuid
language sql
stable
as $$
  select nullif(auth.jwt() -> 'app_metadata' ->> 'tenant_id', '')::uuid
$$;

create or replace function public.current_user_id()
returns uuid
language sql
stable
as $$
  select auth.uid()
$$;

create table if not exists public.tenants (
  id uuid primary key default gen_random_uuid(),
  owner_user_id uuid,
  name text not null,
  created_at timestamptz not null default now()
);

create table if not exists public.profiles (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  created_by uuid,
  name text not null,
  relationship text not null default 'self',
  age_years integer not null check (age_years >= 0),
  created_at timestamptz not null default now()
);

create table if not exists public.profile_medications (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  profile_id uuid not null references public.profiles(id) on delete cascade,
  name text not null,
  dosage text,
  schedule text,
  created_at timestamptz not null default now()
);

create table if not exists public.profile_allergies (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  profile_id uuid not null references public.profiles(id) on delete cascade,
  allergen text not null,
  notes text,
  created_at timestamptz not null default now()
);

create table if not exists public.profile_preferences (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  profile_id uuid not null unique references public.profiles(id) on delete cascade,
  hydration_ml_per_kg numeric not null default 40 check (hydration_ml_per_kg between 35 and 45),
  hydration_focus_until_hour integer not null default 16 check (hydration_focus_until_hour between 0 and 23),
  fasting_enabled boolean not null default false,
  fasting_start_hour integer check (fasting_start_hour between 0 and 23),
  fasting_end_hour integer check (fasting_end_hour between 0 and 23),
  created_at timestamptz not null default now()
);

create table if not exists public.training_schedule_entries (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  profile_id uuid not null references public.profiles(id) on delete cascade,
  day_of_week text not null check (day_of_week in ('monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday')),
  training_type text not null check (training_type in ('strength', 'hiit', 'zone2', 'off', 'active_recovery')),
  label text not null,
  target_heart_rate_min integer,
  target_heart_rate_max integer,
  interval_work_seconds integer,
  interval_rest_seconds integer,
  created_at timestamptz not null default now()
);

create unique index if not exists training_schedule_entries_unique_day
  on public.training_schedule_entries (profile_id, day_of_week);

create table if not exists public.lab_results (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  profile_id uuid not null references public.profiles(id) on delete cascade,
  created_by uuid,
  source text not null default 'manual',
  captured_at timestamptz not null,
  biomarker text not null,
  value numeric not null,
  unit text not null,
  reference_min numeric,
  reference_max numeric,
  lab_name text,
  created_at timestamptz not null default now()
);

create table if not exists public.body_composition_logs (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  profile_id uuid not null references public.profiles(id) on delete cascade,
  created_by uuid,
  source text not null,
  captured_at timestamptz not null,
  payload jsonb not null,
  source_asset_path text,
  created_at timestamptz not null default now()
);

create table if not exists public.sleep_logs (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  profile_id uuid not null references public.profiles(id) on delete cascade,
  created_by uuid,
  source text not null,
  captured_at timestamptz not null,
  payload jsonb not null,
  source_asset_path text,
  created_at timestamptz not null default now()
);

create table if not exists public.symptom_logs (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  profile_id uuid not null references public.profiles(id) on delete cascade,
  created_by uuid,
  captured_at timestamptz not null,
  symptoms jsonb not null default '[]'::jsonb,
  fatigue_score integer check (fatigue_score between 0 and 10),
  cognitive_clarity_score integer check (cognitive_clarity_score between 0 and 10),
  notes text,
  created_at timestamptz not null default now()
);

create table if not exists public.habit_adherence_logs (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  profile_id uuid not null references public.profiles(id) on delete cascade,
  created_by uuid,
  captured_at timestamptz not null,
  payload jsonb not null,
  created_at timestamptz not null default now()
);

create table if not exists public.protocol_documents (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  profile_id uuid not null references public.profiles(id) on delete cascade,
  created_by uuid,
  layer text not null check (layer in ('core_method', 'detox_layer', 'biohack_layer')),
  file_name text not null,
  content_type text not null,
  raw_text text,
  raw_storage_path text,
  sanitized_text text,
  status text not null check (status in ('pending_review', 'accepted', 'rejected', 'ambiguous')),
  validation_reason text,
  reviewed_by uuid,
  reviewed_at timestamptz,
  derived_ruleset_id uuid,
  created_at timestamptz not null default now()
);

create table if not exists public.protocol_rulesets (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid references public.tenants(id) on delete cascade,
  profile_id uuid references public.profiles(id) on delete cascade,
  source_document_id uuid references public.protocol_documents(id) on delete set null,
  created_by uuid,
  layer text not null check (layer in ('core_method', 'detox_layer', 'biohack_layer')),
  slug text not null,
  version integer not null check (version > 0),
  name text not null,
  summary text not null,
  ruleset_json jsonb not null,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create unique index if not exists protocol_rulesets_unique_version
  on public.protocol_rulesets (coalesce(tenant_id, '00000000-0000-0000-0000-000000000000'::uuid), coalesce(profile_id, '00000000-0000-0000-0000-000000000000'::uuid), slug, version);

create table if not exists public.profile_protocol_selections (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  profile_id uuid not null references public.profiles(id) on delete cascade,
  layer text not null check (layer in ('core_method', 'detox_layer', 'biohack_layer')),
  ruleset_id uuid references public.protocol_rulesets(id) on delete set null,
  enabled boolean not null default true,
  updated_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

create unique index if not exists profile_protocol_selections_unique_layer
  on public.profile_protocol_selections (profile_id, layer);

create table if not exists public.supplement_catalog (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  title text not null,
  category text not null,
  metadata jsonb not null default '{}'::jsonb,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.herbal_catalog (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  title text not null,
  metadata jsonb not null default '{}'::jsonb,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.drug_herb_interactions (
  id uuid primary key default gen_random_uuid(),
  herb_slug text not null,
  medication_name text not null,
  severity text not null check (severity in ('info', 'warning', 'critical')),
  rationale text not null,
  action text not null,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create unique index if not exists drug_herb_interactions_unique_pair
  on public.drug_herb_interactions (herb_slug, medication_name);

create table if not exists public.daily_scripts (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  profile_id uuid not null references public.profiles(id) on delete cascade,
  generated_at timestamptz not null,
  script_json jsonb not null,
  created_at timestamptz not null default now()
);

create table if not exists public.recommendation_runs (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  profile_id uuid not null references public.profiles(id) on delete cascade,
  snapshot_json jsonb not null,
  output_json jsonb not null,
  created_at timestamptz not null default now()
);

create table if not exists public.alerts (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  profile_id uuid not null references public.profiles(id) on delete cascade,
  severity text not null check (severity in ('info', 'warning', 'critical')),
  title text not null,
  message text not null,
  source text not null,
  created_at timestamptz not null default now()
);

create table if not exists public.vision_review_items (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  profile_id uuid not null references public.profiles(id) on delete cascade,
  asset_type text not null check (asset_type in ('body_composition', 'sleep', 'meal_photo')),
  content_type text not null,
  source_asset_path text,
  raw_preview_text text not null default '',
  extracted_result_json jsonb not null,
  reviewed_result_json jsonb,
  confidence_score numeric,
  status text not null check (status in ('pending_review', 'approved', 'rejected')),
  review_reason text not null,
  captured_at timestamptz not null,
  reviewed_by uuid,
  reviewed_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists public.audit_events (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid references public.tenants(id) on delete cascade,
  profile_id uuid references public.profiles(id) on delete cascade,
  actor_user_id uuid,
  entity_type text not null,
  entity_id uuid,
  action text not null,
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists idx_profiles_tenant_id on public.profiles (tenant_id);
create index if not exists idx_lab_results_profile_biomarker_date on public.lab_results (profile_id, biomarker, captured_at desc);
create index if not exists idx_body_composition_profile_date on public.body_composition_logs (profile_id, captured_at desc);
create index if not exists idx_sleep_logs_profile_date on public.sleep_logs (profile_id, captured_at desc);
create index if not exists idx_symptom_logs_profile_date on public.symptom_logs (profile_id, captured_at desc);
create index if not exists idx_protocol_documents_profile_date on public.protocol_documents (profile_id, created_at desc);
create index if not exists idx_daily_scripts_profile_date on public.daily_scripts (profile_id, generated_at desc);
create index if not exists idx_alerts_profile_date on public.alerts (profile_id, created_at desc);
create index if not exists idx_vision_review_items_profile_date on public.vision_review_items (profile_id, created_at desc);
create index if not exists idx_audit_events_tenant_date on public.audit_events (tenant_id, created_at desc);

alter table public.tenants enable row level security;
alter table public.profiles enable row level security;
alter table public.profile_medications enable row level security;
alter table public.profile_allergies enable row level security;
alter table public.profile_preferences enable row level security;
alter table public.training_schedule_entries enable row level security;
alter table public.lab_results enable row level security;
alter table public.body_composition_logs enable row level security;
alter table public.sleep_logs enable row level security;
alter table public.symptom_logs enable row level security;
alter table public.habit_adherence_logs enable row level security;
alter table public.protocol_documents enable row level security;
alter table public.protocol_rulesets enable row level security;
alter table public.profile_protocol_selections enable row level security;
alter table public.daily_scripts enable row level security;
alter table public.recommendation_runs enable row level security;
alter table public.alerts enable row level security;
alter table public.vision_review_items enable row level security;
alter table public.audit_events enable row level security;
alter table public.supplement_catalog enable row level security;
alter table public.herbal_catalog enable row level security;
alter table public.drug_herb_interactions enable row level security;

create policy "tenant_select_tenants" on public.tenants
for select using (id = public.current_tenant_id());

create policy "tenant_select_profiles" on public.profiles
for select using (tenant_id = public.current_tenant_id());

create policy "tenant_insert_profiles" on public.profiles
for insert with check (tenant_id = public.current_tenant_id());

create policy "tenant_update_profiles" on public.profiles
for update using (tenant_id = public.current_tenant_id())
with check (tenant_id = public.current_tenant_id());

create policy "tenant_rw_profile_medications" on public.profile_medications
for all using (tenant_id = public.current_tenant_id())
with check (tenant_id = public.current_tenant_id());

create policy "tenant_rw_profile_allergies" on public.profile_allergies
for all using (tenant_id = public.current_tenant_id())
with check (tenant_id = public.current_tenant_id());

create policy "tenant_rw_profile_preferences" on public.profile_preferences
for all using (tenant_id = public.current_tenant_id())
with check (tenant_id = public.current_tenant_id());

create policy "tenant_rw_training_schedule_entries" on public.training_schedule_entries
for all using (tenant_id = public.current_tenant_id())
with check (tenant_id = public.current_tenant_id());

create policy "tenant_rw_lab_results" on public.lab_results
for all using (tenant_id = public.current_tenant_id())
with check (tenant_id = public.current_tenant_id());

create policy "tenant_rw_body_composition_logs" on public.body_composition_logs
for all using (tenant_id = public.current_tenant_id())
with check (tenant_id = public.current_tenant_id());

create policy "tenant_rw_sleep_logs" on public.sleep_logs
for all using (tenant_id = public.current_tenant_id())
with check (tenant_id = public.current_tenant_id());

create policy "tenant_rw_symptom_logs" on public.symptom_logs
for all using (tenant_id = public.current_tenant_id())
with check (tenant_id = public.current_tenant_id());

create policy "tenant_rw_habit_adherence_logs" on public.habit_adherence_logs
for all using (tenant_id = public.current_tenant_id())
with check (tenant_id = public.current_tenant_id());

create policy "tenant_rw_protocol_documents" on public.protocol_documents
for all using (tenant_id = public.current_tenant_id())
with check (tenant_id = public.current_tenant_id());

create policy "tenant_rw_protocol_rulesets" on public.protocol_rulesets
for all using (
  tenant_id is null
  or tenant_id = public.current_tenant_id()
)
with check (
  tenant_id is null
  or tenant_id = public.current_tenant_id()
);

create policy "tenant_rw_profile_protocol_selections" on public.profile_protocol_selections
for all using (tenant_id = public.current_tenant_id())
with check (tenant_id = public.current_tenant_id());

create policy "tenant_rw_daily_scripts" on public.daily_scripts
for all using (tenant_id = public.current_tenant_id())
with check (tenant_id = public.current_tenant_id());

create policy "tenant_rw_recommendation_runs" on public.recommendation_runs
for all using (tenant_id = public.current_tenant_id())
with check (tenant_id = public.current_tenant_id());

create policy "tenant_rw_alerts" on public.alerts
for all using (tenant_id = public.current_tenant_id())
with check (tenant_id = public.current_tenant_id());

create policy "tenant_rw_vision_review_items" on public.vision_review_items
for all using (tenant_id = public.current_tenant_id())
with check (tenant_id = public.current_tenant_id());

create policy "tenant_rw_audit_events" on public.audit_events
for all using (tenant_id = public.current_tenant_id())
with check (tenant_id = public.current_tenant_id());

create policy "catalog_read_supplement_catalog" on public.supplement_catalog
for select using (auth.role() = 'authenticated');

create policy "catalog_read_herbal_catalog" on public.herbal_catalog
for select using (auth.role() = 'authenticated');

create policy "catalog_read_drug_herb_interactions" on public.drug_herb_interactions
for select using (auth.role() = 'authenticated');
