-- Agentic Office OS - P3-04 Deploy Parity: Storage Orphan Cleanup Queue
-- Object removal in Supabase Storage MUST execute via a private/Edge worker calling
-- supabase.storage.from(bucket).remove(paths). Never execute SQL DELETE against storage.objects.

create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

create table if not exists private.storage_cleanup_jobs (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  bucket_id text not null,
  storage_path text not null,
  status text not null default 'pending' check (status in ('pending', 'processing', 'completed', 'failed')),
  attempt_count integer not null default 0,
  last_error text,
  created_at timestamptz not null default now(),
  processed_at timestamptz
);

create index if not exists idx_private_storage_cleanup_pending
  on private.storage_cleanup_jobs (status, created_at)
  where status = 'pending';

create index if not exists idx_private_storage_cleanup_workspace
  on private.storage_cleanup_jobs (workspace_id, created_at desc);

alter table private.storage_cleanup_jobs enable row level security;
revoke all on table private.storage_cleanup_jobs from public, anon, authenticated;

create or replace function private.enqueue_workspace_artifact_cleanup()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if old.deleted_at is null and new.deleted_at is not null then
    insert into private.storage_cleanup_jobs (workspace_id, bucket_id, storage_path)
    values (new.workspace_id, new.bucket_id, new.storage_path);
  end if;
  return new;
end;
$$;

revoke all on function private.enqueue_workspace_artifact_cleanup() from public, anon, authenticated;

drop trigger if exists trg_enqueue_workspace_artifact_cleanup on public.workspace_artifacts;
create trigger trg_enqueue_workspace_artifact_cleanup
  after update of deleted_at on public.workspace_artifacts
  for each row
  execute function private.enqueue_workspace_artifact_cleanup();
