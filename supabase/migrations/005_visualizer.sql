begin;
-- Store only the replay cursor, bookmarks, settings and exercise progress.
create table if not exists public.visualization_progress (
 owner uuid not null references auth.users(id) on delete cascade,
 scope text not null check(length(scope) between 1 and 240),
 progress jsonb not null check(jsonb_typeof(progress)='object' and octet_length(progress::text)<32000),
 updated_at timestamptz not null default now(),
 primary key(owner,scope)
);
alter table public.visualization_progress enable row level security;
revoke all on public.visualization_progress from public, anon, authenticated;
grant select,insert,update,delete on public.visualization_progress to authenticated;
drop policy if exists own_visualizer on public.visualization_progress;
create policy own_visualizer on public.visualization_progress for all to authenticated
 using ((select auth.uid()) = owner) with check ((select auth.uid()) = owner);
commit;
