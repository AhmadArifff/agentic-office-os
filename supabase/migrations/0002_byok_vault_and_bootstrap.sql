-- Agentic Office OS - Phase 2 Deploy-Parity Supabase Migration
-- Keeps Supabase PostgreSQL schema 100% synchronized with local Prisma SQLite WAL dev schema.
-- Guardrails: Non-exposed `private` schema for encrypted BYOK keys, RLS enabled,
-- REVOKE ALL from public/anon/authenticated, and Cyber Command lighting preset support.

create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

create table if not exists private.user_provider_keys (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  provider text not null check (provider in ('gemini', 'openai', 'anthropic')),
  ciphertext_b64 text not null,
  iv_b64 text not null,
  auth_tag_b64 text not null,
  key_hint text not null check (char_length(key_hint) between 4 and 32),
  key_version smallint not null default 1 check (key_version >= 1),
  last_test_status text not null default 'untested'
    check (last_test_status in ('untested', 'verified', 'failed')),
  last_tested_at timestamptz,
  created_by_id uuid not null references auth.users(id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (workspace_id, provider)
);

create index if not exists idx_private_user_provider_keys_workspace
  on private.user_provider_keys (workspace_id);

alter table private.user_provider_keys enable row level security;
revoke all on table private.user_provider_keys from public, anon, authenticated;

-- Expand lighting_preset check on public.office_layouts for Phase 3 Cyber Command theme
alter table public.office_layouts
  drop constraint if exists office_layouts_lighting_preset_check;

alter table public.office_layouts
  add constraint office_layouts_lighting_preset_check
  check (lighting_preset in ('studio_day', 'night_ops', 'cyber_command'));
