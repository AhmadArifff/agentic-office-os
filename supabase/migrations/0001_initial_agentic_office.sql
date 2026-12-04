-- Agentic Office OS - Phase 0/1 Supabase PostgreSQL & Storage Schema
-- Compliant with Hub Skills: database-architect (#81) & supabase (#82)
-- Guardrails: RLS on all public tables, (select auth.uid()) initPlan,
-- UPDATE policies with USING + WITH CHECK, security_invoker views,
-- CHECK constraints for No Self-Review & Circuit Breaker (<= 3),
-- and Private Storage Bucket isolation with INSERT + SELECT + UPDATE upsert support.

-- ============================================================================
-- 1. WORKSPACES & MULTI-TENANT MEMBERSHIP
-- ============================================================================

create table if not exists public.workspaces (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 2 and 120),
  slug text not null unique,
  owner_id uuid not null references auth.users(id) on delete restrict,
  active_skin_pack text not null default 'vrm_stylized'
    check (active_skin_pack in ('vrm_stylized', 'glb_semireal')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.workspaces enable row level security;

create table if not exists public.workspace_members (
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  member_role text not null default 'member'
    check (member_role in ('owner', 'admin', 'member', 'viewer')),
  created_at timestamptz not null default now(),
  primary key (workspace_id, user_id)
);

create index if not exists idx_workspace_members_user_workspace
  on public.workspace_members (user_id, workspace_id);

alter table public.workspace_members enable row level security;

create policy "workspaces_select_member"
on public.workspaces for select
to authenticated
using (
  exists (
    select 1
    from public.workspace_members wm
    where wm.workspace_id = workspaces.id
      and wm.user_id = (select auth.uid())
  )
);

create policy "workspaces_insert_owner"
on public.workspaces for insert
to authenticated
with check (owner_id = (select auth.uid()));

create policy "workspaces_update_owner_admin"
on public.workspaces for update
to authenticated
using (
  exists (
    select 1
    from public.workspace_members wm
    where wm.workspace_id = workspaces.id
      and wm.user_id = (select auth.uid())
      and wm.member_role in ('owner', 'admin')
  )
)
with check (
  exists (
    select 1
    from public.workspace_members wm
    where wm.workspace_id = workspaces.id
      and wm.user_id = (select auth.uid())
      and wm.member_role in ('owner', 'admin')
  )
);

create policy "workspace_members_select_self"
on public.workspace_members for select
to authenticated
using (user_id = (select auth.uid()));

-- ============================================================================
-- 2. OFFICE LAYOUTS & 24-ROLE AGENT ROSTER CONFIGURATIONS
-- ============================================================================

create table if not exists public.office_layouts (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null unique references public.workspaces(id) on delete cascade,
  lighting_preset text not null default 'studio_day'
    check (lighting_preset in ('studio_day', 'night_ops')),
  props_json jsonb not null default '[]'::jsonb,
  version integer not null default 1 check (version >= 1),
  updated_at timestamptz not null default now()
);

alter table public.office_layouts enable row level security;

create policy "office_layouts_select_member"
on public.office_layouts for select
to authenticated
using (
  exists (
    select 1 from public.workspace_members wm
    where wm.workspace_id = office_layouts.workspace_id
      and wm.user_id = (select auth.uid())
  )
);

create policy "office_layouts_update_member"
on public.office_layouts for update
to authenticated
using (
  exists (
    select 1 from public.workspace_members wm
    where wm.workspace_id = office_layouts.workspace_id
      and wm.user_id = (select auth.uid())
      and wm.member_role in ('owner', 'admin', 'member')
  )
)
with check (
  exists (
    select 1 from public.workspace_members wm
    where wm.workspace_id = office_layouts.workspace_id
      and wm.user_id = (select auth.uid())
      and wm.member_role in ('owner', 'admin', 'member')
  )
);

create table if not exists public.agent_roster_configs (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  role_id text not null,
  tier text not null check (tier in ('orchestration', 'builders', 'reviewers', 'governance')),
  display_name text not null check (char_length(display_name) between 1 and 60),
  skin_pack text not null default 'vrm_stylized'
    check (skin_pack in ('vrm_stylized', 'glb_semireal')),
  avatar_bucket_id text not null default 'public-avatar-packs',
  avatar_storage_path text not null,
  equipped_skills text[] not null default '{}'::text[],
  is_active_on_floor boolean not null default false,
  updated_at timestamptz not null default now(),
  unique (workspace_id, role_id)
);

create index if not exists idx_agent_roster_workspace_active
  on public.agent_roster_configs (workspace_id, is_active_on_floor)
  where is_active_on_floor = true;

alter table public.agent_roster_configs enable row level security;

create policy "agent_roster_select_member"
on public.agent_roster_configs for select
to authenticated
using (
  exists (
    select 1 from public.workspace_members wm
    where wm.workspace_id = agent_roster_configs.workspace_id
      and wm.user_id = (select auth.uid())
  )
);

create policy "agent_roster_update_member"
on public.agent_roster_configs for update
to authenticated
using (
  exists (
    select 1 from public.workspace_members wm
    where wm.workspace_id = agent_roster_configs.workspace_id
      and wm.user_id = (select auth.uid())
      and wm.member_role in ('owner', 'admin', 'member')
  )
)
with check (
  exists (
    select 1 from public.workspace_members wm
    where wm.workspace_id = agent_roster_configs.workspace_id
      and wm.user_id = (select auth.uid())
      and wm.member_role in ('owner', 'admin', 'member')
  )
);

-- ============================================================================
-- 3. OODA RUNS, TASKS (NO SELF-REVIEW & CIRCUIT BREAKER) & HANDOFFS
-- ============================================================================

create table if not exists public.ooda_runs (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  created_by uuid not null references auth.users(id) on delete restrict,
  goal_prompt text not null,
  ooda_stage text not null default 'observe'
    check (ooda_stage in ('observe', 'orient', 'decide', 'act', 'awaiting_approval', 'completed', 'halted')),
  estimated_cost_micros bigint not null default 0 check (estimated_cost_micros >= 0),
  created_at timestamptz not null default now(),
  completed_at timestamptz
);

create index if not exists idx_ooda_runs_workspace_created
  on public.ooda_runs (workspace_id, created_at desc, id desc);

alter table public.ooda_runs enable row level security;

create policy "ooda_runs_select_member"
on public.ooda_runs for select
to authenticated
using (
  exists (
    select 1 from public.workspace_members wm
    where wm.workspace_id = ooda_runs.workspace_id
      and wm.user_id = (select auth.uid())
  )
);

create policy "ooda_runs_insert_member"
on public.ooda_runs for insert
to authenticated
with check (
  created_by = (select auth.uid())
  and exists (
    select 1 from public.workspace_members wm
    where wm.workspace_id = ooda_runs.workspace_id
      and wm.user_id = (select auth.uid())
      and wm.member_role in ('owner', 'admin', 'member')
  )
);

create table if not exists public.ooda_tasks (
  id uuid primary key default gen_random_uuid(),
  run_id uuid not null references public.ooda_runs(id) on delete cascade,
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  title text not null,
  builder_role text not null,
  reviewer_role text not null,
  status text not null default 'pending'
    check (status in ('pending', 'in_progress', 'in_review', 'rework', 'awaiting_approval', 'done', 'escalated')),
  rework_iteration_count smallint not null default 0
    check (rework_iteration_count between 0 and 3),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  -- Enforces Hub Guardrail: Builder must NEVER self-review
  constraint chk_no_self_review check (builder_role <> reviewer_role)
);

create index if not exists idx_ooda_tasks_run_status
  on public.ooda_tasks (run_id, status);

alter table public.ooda_tasks enable row level security;

create policy "ooda_tasks_select_member"
on public.ooda_tasks for select
to authenticated
using (
  exists (
    select 1 from public.workspace_members wm
    where wm.workspace_id = ooda_tasks.workspace_id
      and wm.user_id = (select auth.uid())
  )
);

create table if not exists public.handoff_events (
  id uuid primary key default gen_random_uuid(),
  run_id uuid not null references public.ooda_runs(id) on delete cascade,
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  from_role text not null,
  to_role text not null,
  summary text not null,
  created_at timestamptz not null default now()
);

create index if not exists idx_handoff_events_run_keyset
  on public.handoff_events (run_id, created_at desc, id desc);

alter table public.handoff_events enable row level security;

create policy "handoff_events_select_member"
on public.handoff_events for select
to authenticated
using (
  exists (
    select 1 from public.workspace_members wm
    where wm.workspace_id = handoff_events.workspace_id
      and wm.user_id = (select auth.uid())
  )
);

-- ============================================================================
-- 4. WORKSPACE ARTIFACTS (CANONICAL STORAGE PATHS ONLY, NO SIGNED URLS)
-- ============================================================================

create table if not exists public.workspace_artifacts (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  run_id uuid references public.ooda_runs(id) on delete set null,
  created_by_role text not null,
  bucket_id text not null
    check (bucket_id in ('private-workspace-artifacts', 'public-avatar-packs', 'public-office-props')),
  storage_path text not null unique,
  original_filename text not null,
  mime_type text not null,
  size_bytes bigint not null check (size_bytes > 0),
  sha256 text,
  deleted_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists idx_workspace_artifacts_active
  on public.workspace_artifacts (workspace_id, created_at desc)
  where deleted_at is null;

alter table public.workspace_artifacts enable row level security;

create policy "workspace_artifacts_select_member"
on public.workspace_artifacts for select
to authenticated
using (
  deleted_at is null
  and exists (
    select 1 from public.workspace_members wm
    where wm.workspace_id = workspace_artifacts.workspace_id
      and wm.user_id = (select auth.uid())
  )
);

create policy "workspace_artifacts_insert_member"
on public.workspace_artifacts for insert
to authenticated
with check (
  exists (
    select 1 from public.workspace_members wm
    where wm.workspace_id = workspace_artifacts.workspace_id
      and wm.user_id = (select auth.uid())
      and wm.member_role in ('owner', 'admin', 'member')
  )
);

create view public.v_active_workspace_artifacts
with (security_invoker = true) as
select
  id,
  workspace_id,
  run_id,
  created_by_role,
  bucket_id,
  storage_path,
  original_filename,
  mime_type,
  size_bytes,
  created_at
from public.workspace_artifacts
where deleted_at is null;

-- ============================================================================
-- 5. SUPABASE STORAGE BUCKETS & OBJECT RLS POLICIES
-- ============================================================================

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  (
    'public-avatar-packs',
    'public-avatar-packs',
    true,
    31457280, -- 30 MiB for VRM / GLB / VRMA avatar assets
    array['model/gltf-binary', 'application/octet-stream', 'image/webp', 'image/png']
  ),
  (
    'public-office-props',
    'public-office-props',
    true,
    15728640, -- 15 MiB for Draco GLB furniture & WebP previews
    array['model/gltf-binary', 'application/octet-stream', 'image/webp', 'image/png', 'image/jpeg']
  ),
  (
    'private-workspace-artifacts',
    'private-workspace-artifacts',
    false,
    52428800, -- 50 MiB for private tenant documents, videos, exports, & custom avatars
    array[
      'application/pdf',
      'application/json',
      'text/markdown',
      'image/png',
      'image/jpeg',
      'image/webp',
      'video/mp4',
      'model/gltf-binary',
      'application/octet-stream'
    ]
  )
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

-- Storage RLS for private-workspace-artifacts scoped to <workspace_id>/...
-- Includes SELECT + INSERT + UPDATE (USING + WITH CHECK) so upsert: true works cleanly

create policy "ws_artifacts_obj_select"
on storage.objects for select
to authenticated
using (
  bucket_id = 'private-workspace-artifacts'
  and exists (
    select 1 from public.workspace_members wm
    where wm.workspace_id::text = (storage.foldername(name))[1]
      and wm.user_id = (select auth.uid())
  )
);

create policy "ws_artifacts_obj_insert"
on storage.objects for insert
to authenticated
with check (
  bucket_id = 'private-workspace-artifacts'
  and exists (
    select 1 from public.workspace_members wm
    where wm.workspace_id::text = (storage.foldername(name))[1]
      and wm.user_id = (select auth.uid())
      and wm.member_role in ('owner', 'admin', 'member')
  )
);

create policy "ws_artifacts_obj_update"
on storage.objects for update
to authenticated
using (
  bucket_id = 'private-workspace-artifacts'
  and exists (
    select 1 from public.workspace_members wm
    where wm.workspace_id::text = (storage.foldername(name))[1]
      and wm.user_id = (select auth.uid())
      and wm.member_role in ('owner', 'admin', 'member')
  )
)
with check (
  bucket_id = 'private-workspace-artifacts'
  and exists (
    select 1 from public.workspace_members wm
    where wm.workspace_id::text = (storage.foldername(name))[1]
      and wm.user_id = (select auth.uid())
      and wm.member_role in ('owner', 'admin', 'member')
  )
);

create policy "ws_artifacts_obj_delete"
on storage.objects for delete
to authenticated
using (
  bucket_id = 'private-workspace-artifacts'
  and exists (
    select 1 from public.workspace_members wm
    where wm.workspace_id::text = (storage.foldername(name))[1]
      and wm.user_id = (select auth.uid())
      and wm.member_role in ('owner', 'admin')
  )
);
