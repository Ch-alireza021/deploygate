-- Migration: 20260101000000_initial_schema.sql
-- Purpose: Initial project deployment registry with Row Level Security (RLS)
-- Safe workflow: Never executed automatically during Vercel build.
-- Apply manually via `supabase db push` after review in staging/preview.

create extension if not exists "pgcrypto";

-- 1. Projects table
create table if not exists public.projects (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users (id) on delete cascade,
  slug text not null unique,
  name text not null,
  production_branch text not null default 'main',
  default_locale text not null default 'en' check (default_locale in ('en', 'fa')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.projects enable row level security;

create policy "projects_select_own"
  on public.projects
  for select
  using (auth.uid() = owner_id);

create policy "projects_insert_own"
  on public.projects
  for insert
  with check (auth.uid() = owner_id);

create policy "projects_update_own"
  on public.projects
  for update
  using (auth.uid() = owner_id)
  with check (auth.uid() = owner_id);

-- 2. Environment variable metadata (never store raw secrets in plain public columns)
create table if not exists public.env_var_records (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects (id) on delete cascade,
  key_name text not null,
  scope text not null check (scope in ('public', 'server')),
  environment text not null check (environment in ('local', 'preview', 'production')),
  required boolean not null default true,
  description text not null default '',
  updated_at timestamptz not null default now(),
  unique (project_id, key_name, environment)
);

alter table public.env_var_records enable row level security;

create policy "env_vars_select_owner"
  on public.env_var_records
  for select
  using (
    exists (
      select 1 from public.projects
      where projects.id = env_var_records.project_id
        and projects.owner_id = auth.uid()
    )
  );

create policy "env_vars_manage_owner"
  on public.env_var_records
  for all
  using (
    exists (
      select 1 from public.projects
      where projects.id = env_var_records.project_id
        and projects.owner_id = auth.uid()
    )
  )
  with check (
    exists (
      select 1 from public.projects
      where projects.id = env_var_records.project_id
        and projects.owner_id = auth.uid()
    )
  );

-- 3. Deployment readiness audit items
create table if not exists public.readiness_checks (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects (id) on delete cascade,
  check_key text not null,
  status text not null default 'pending' check (status in ('pending', 'verified', 'blocked')),
  note text not null default '',
  verified_by uuid references auth.users (id) on delete set null,
  updated_at timestamptz not null default now(),
  unique (project_id, check_key)
);

alter table public.readiness_checks enable row level security;

create policy "readiness_select_owner"
  on public.readiness_checks
  for select
  using (
    exists (
      select 1 from public.projects
      where projects.id = readiness_checks.project_id
        and projects.owner_id = auth.uid()
    )
  );

create policy "readiness_manage_owner"
  on public.readiness_checks
  for all
  using (
    exists (
      select 1 from public.projects
      where projects.id = readiness_checks.project_id
        and projects.owner_id = auth.uid()
    )
  )
  with check (
    exists (
      select 1 from public.projects
      where projects.id = readiness_checks.project_id
        and projects.owner_id = auth.uid()
    )
  );

create index if not exists idx_env_var_records_project_env
  on public.env_var_records (project_id, environment);

create index if not exists idx_readiness_checks_project_status
  on public.readiness_checks (project_id, status);
