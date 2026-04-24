create extension if not exists pgcrypto;

create type public.quest_category as enum (
  'plumbing',
  'electrical',
  'hvac',
  'pool',
  'yard',
  'interior',
  'bathroom',
  'garage',
  'roof',
  'exterior',
  'safety'
);

create type public.quest_tier as enum (
  'quick_job',
  'weekend_job',
  'big_job',
  'investigate',
  'hire_pro'
);

create type public.quest_cadence as enum (
  'monthly',
  'quarterly',
  'semiannual',
  'annual',
  'biennial'
);

create type public.user_quest_status as enum (
  'todo',
  'in_progress',
  'completed',
  'skipped'
);

create type public.quest_photo_phase as enum (
  'before',
  'during',
  'after',
  'receipt'
);

create type public.receipt_category as enum (
  'plumbing',
  'electrical',
  'hvac',
  'pool',
  'yard',
  'interior',
  'bathroom',
  'garage',
  'roof',
  'exterior',
  'safety'
);

create type public.inspection_document_status as enum (
  'uploaded',
  'parsing',
  'parsed',
  'failed'
);

create table if not exists public.properties (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  nickname text not null,
  zip text,
  year_built integer,
  square_feet integer,
  bedrooms integer,
  bathrooms integer,
  has_pool boolean not null default false,
  garage_spaces integer,
  features jsonb not null default '{}'::jsonb,
  climate_zone text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.quest_templates (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  title text not null,
  description text not null,
  category public.quest_category not null,
  tier public.quest_tier not null,
  difficulty integer not null check (difficulty between 1 and 5),
  xp integer not null,
  time_estimate text,
  money_saved_estimate integer,
  cost_estimate text,
  safety_note text,
  cadence public.quest_cadence,
  source text,
  is_active boolean not null default true,
  required_features text[] not null default '{}'::text[],
  min_year_built integer,
  max_year_built integer,
  climate_zones text[] not null default '{}'::text[],
  created_at timestamptz not null default now()
);

create table if not exists public.quest_template_materials (
  id uuid primary key default gen_random_uuid(),
  template_id uuid not null references public.quest_templates (id) on delete cascade,
  "order" integer not null,
  name text not null,
  price_text text,
  url text,
  retailer text
);

create table if not exists public.quest_template_steps (
  id uuid primary key default gen_random_uuid(),
  template_id uuid not null references public.quest_templates (id) on delete cascade,
  "order" integer not null,
  text text not null
);

create table if not exists public.user_quests (
  id uuid primary key default gen_random_uuid(),
  property_id uuid not null references public.properties (id) on delete cascade,
  template_id uuid references public.quest_templates (id) on delete set null,
  custom_title text,
  custom_description text,
  status public.user_quest_status not null default 'todo',
  completed_at timestamptz,
  notes text,
  actual_cost numeric,
  actual_time_minutes integer,
  due_date date,
  is_custom boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.quest_photos (
  id uuid primary key default gen_random_uuid(),
  user_quest_id uuid not null references public.user_quests (id) on delete cascade,
  storage_path text not null,
  caption text,
  taken_at timestamptz not null default now(),
  phase public.quest_photo_phase not null
);

create table if not exists public.receipts (
  id uuid primary key default gen_random_uuid(),
  property_id uuid not null references public.properties (id) on delete cascade,
  user_quest_id uuid references public.user_quests (id) on delete set null,
  vendor text,
  amount numeric,
  purchased_at date,
  storage_path text,
  category public.receipt_category,
  notes text
);

create table if not exists public.inspection_documents (
  id uuid primary key default gen_random_uuid(),
  property_id uuid not null references public.properties (id) on delete cascade,
  file_path text not null,
  uploaded_at timestamptz not null default now(),
  parsed_at timestamptz,
  status public.inspection_document_status not null default 'uploaded',
  extracted_findings jsonb
);

create table if not exists public.achievements (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name text not null,
  description text not null,
  icon text,
  check_fn text
);

create table if not exists public.user_achievements (
  user_id uuid not null references auth.users (id) on delete cascade,
  achievement_id uuid not null references public.achievements (id) on delete cascade,
  earned_at timestamptz not null default now(),
  primary key (user_id, achievement_id)
);

create index if not exists properties_user_id_idx on public.properties (user_id);
create index if not exists user_quests_property_id_idx on public.user_quests (property_id);
create index if not exists user_quests_template_id_idx on public.user_quests (template_id);
create index if not exists quest_photos_user_quest_id_idx on public.quest_photos (user_quest_id);
create index if not exists receipts_property_id_idx on public.receipts (property_id);
create index if not exists inspection_documents_property_id_idx on public.inspection_documents (property_id);
create index if not exists quest_template_materials_template_id_idx on public.quest_template_materials (template_id);
create index if not exists quest_template_steps_template_id_idx on public.quest_template_steps (template_id);
