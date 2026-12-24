-- The service route verifies the user and atomically replaces one version.
create table if not exists public.academy_v2 (
 owner uuid primary key references auth.users(id) on delete cascade,
 version bigint not null check(version > 0),
 state jsonb not null check(jsonb_typeof(state)='object')
);
alter table public.academy_v2 enable row level security;
revoke all on public.academy_v2 from public,anon,authenticated;
grant select,insert,update on public.academy_v2 to service_role;
