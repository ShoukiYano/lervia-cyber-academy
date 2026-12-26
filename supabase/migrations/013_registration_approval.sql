begin;

-- Registration approval requests managed by administrators (OK / NO workflow)
create table if not exists public.registration_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete set null,
  email text not null check (length(trim(email)) between 3 and 254),
  display_name text not null check (length(trim(display_name)) between 1 and 50),
  note text not null default '' check (length(note) <= 300),
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  requested_ip text not null default 'unknown',
  created_at timestamptz not null default now(),
  reviewed_by uuid references auth.users(id) on delete set null,
  reviewed_at timestamptz,
  review_note text not null default '' check (length(review_note) <= 300)
);

-- Allow only one pending request per email address; re-application is allowed after rejection
create unique index if not exists registration_requests_pending_email_idx
  on public.registration_requests (lower(email))
  where status = 'pending';

create index if not exists registration_requests_status_created_idx
  on public.registration_requests (status, created_at desc);

alter table public.registration_requests enable row level security;

revoke all on public.registration_requests from public, anon, authenticated;
grant all on public.registration_requests to service_role;

commit;
