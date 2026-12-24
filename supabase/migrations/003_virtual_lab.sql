begin;
-- 組み込み教材のIDは1〜99。追加教材は100以上。回答を含む定義とセッション本体はサーバー専用。
create table public.lab_rooms(
 id integer primary key check(id between 100 and 9999),
 definition jsonb not null check(jsonb_typeof(definition)='object' and (definition->>'id')::int=id),
 created_at timestamptz not null default now(),updated_at timestamptz not null default now()
);
create table public.lab_sessions(
 id uuid primary key default gen_random_uuid(),owner uuid not null references auth.users on delete cascade,
 room_id integer not null check(room_id between 1 and 9999),state jsonb not null check(jsonb_typeof(state)='object'),
 version integer not null check(version>0),done integer not null check(done between 0 and 30),
 earned integer not null check(earned between 0 and 15000),created_at timestamptz not null default now(),updated_at timestamptz not null default now(),
 unique(owner,room_id)
);
create index lab_session_activity on public.lab_sessions(owner,updated_at desc);
create table public.lab_rewards(
 id uuid primary key default gen_random_uuid(),session_id uuid not null references public.lab_sessions on delete cascade,
 task_no int not null check(task_no between 1 and 30),xp int not null check(xp between 1 and 500),created_at timestamptz not null default now(),unique(session_id,task_no)
);
alter table public.lab_rooms enable row level security;
alter table public.lab_sessions enable row level security;
alter table public.lab_rewards enable row level security;
revoke all on public.lab_rooms,public.lab_sessions,public.lab_rewards from public,anon,authenticated;
grant all on public.lab_rooms,public.lab_sessions,public.lab_rewards to service_role;
create function public.lab_award() returns trigger language plpgsql set search_path='' as $$
declare previous_xp int:=0;
begin
 if tg_op='UPDATE' then previous_xp:=old.earned; end if;
 if new.earned>previous_xp then
 insert into public.lab_rewards(session_id,task_no,xp) values(new.id,new.done,new.earned-previous_xp) on conflict do nothing;
 end if;
 return new;
end $$;
create trigger lab_earn after insert or update on public.lab_sessions for each row execute function public.lab_award();
create or replace view public.ranking as select md5(owner::text) as owner,sum(xp) as total from
(select owner,xp from public.awards union all select s.owner,r.xp from public.lab_rewards r join public.lab_sessions s on s.id=r.session_id) scores group by owner;
commit;
