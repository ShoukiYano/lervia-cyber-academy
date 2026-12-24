begin;

-- 1. Active login sessions & login history
create table if not exists public.login_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  ip text not null default 'unknown',
  user_agent text not null default '',
  device_label text not null default 'Unknown Device',
  created_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now(),
  revoked_at timestamptz,
  revoked_by uuid references auth.users(id) on delete set null
);
create index if not exists login_sessions_user_idx on public.login_sessions(user_id, last_seen_at desc);

-- 2. Enterprise / Educator task assignments
create table if not exists public.admin_assignments (
  id uuid primary key default gen_random_uuid(),
  target_user uuid references auth.users(id) on delete cascade,
  cohort text not null default '全体' check (length(trim(cohort)) between 1 and 80),
  lesson_id int not null check (lesson_id >= 0),
  title text not null check (length(trim(title)) between 1 and 120),
  due_at timestamptz,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);
create index if not exists admin_assignments_created_idx on public.admin_assignments(created_at desc);

-- 3. Enterprise SSO (SAML 2.0 / OIDC) provider configurations
create table if not exists public.sso_providers (
  id uuid primary key default gen_random_uuid(),
  name text not null unique check (length(trim(name)) between 1 and 80),
  protocol text not null check (protocol in ('SAML', 'OIDC')),
  domain text not null check (length(trim(domain)) between 1 and 120),
  issuer_url text not null check (length(trim(issuer_url)) between 1 and 500),
  client_id text not null default '',
  metadata_url text not null default '',
  enabled boolean not null default false,
  updated_by uuid references auth.users(id) on delete set null,
  updated_at timestamptz not null default now()
);

-- 4. Anti-cheat & security anomaly alerts
create table if not exists public.security_alerts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete set null,
  kind text not null check (kind in ('FLAG_REUSE', 'BRUTE_FORCE', 'SPEED_ANOMALY', 'RATE_LIMIT')),
  severity text not null check (severity in ('low', 'medium', 'high')),
  detail text not null check (length(trim(detail)) between 1 and 500),
  evidence jsonb not null default '{}',
  status text not null default 'open' check (status in ('open', 'reviewed', 'dismissed', 'actioned')),
  created_at timestamptz not null default now(),
  resolved_by uuid references auth.users(id) on delete set null,
  resolved_at timestamptz,
  resolution_note text not null default ''
);
create index if not exists security_alerts_status_idx on public.security_alerts(status, created_at desc);

alter table public.login_sessions enable row level security;
alter table public.admin_assignments enable row level security;
alter table public.sso_providers enable row level security;
alter table public.security_alerts enable row level security;

revoke all on public.login_sessions, public.admin_assignments, public.sso_providers, public.security_alerts from public, anon, authenticated;
grant all on public.login_sessions, public.admin_assignments, public.sso_providers, public.security_alerts to service_role;

-- Admin-only RPC to forcefully invalidate Supabase auth sessions & refresh tokens for a target user
create or replace function public.admin_revoke_user_sessions(target uuid, actor uuid)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  removed integer := 0;
begin
  delete from auth.refresh_tokens where user_id = target::text;
  delete from auth.sessions where user_id = target;
  get diagnostics removed = row_count;

  update public.login_sessions
  set revoked_at = coalesce(revoked_at, now()),
      revoked_by = actor
  where user_id = target and revoked_at is null;

  return removed;
end $$;

revoke all on function public.admin_revoke_user_sessions(uuid, uuid) from public, anon, authenticated;
grant execute on function public.admin_revoke_user_sessions(uuid, uuid) to service_role;

commit;
