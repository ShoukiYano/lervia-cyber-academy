begin;
create table public.profiles(
 id uuid primary key references auth.users on delete cascade,
 role text not null default 'student' check(role in ('student','instructor','admin')),
 created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create function public.new_student() returns trigger language plpgsql security definer set search_path='' as $$
begin insert into public.profiles(id) values(new.id); return new; end $$;
create trigger init_student after insert on auth.users for each row execute function public.new_student();
insert into public.profiles(id) select id from auth.users;
create table public.awards(
 id uuid primary key default gen_random_uuid(),owner uuid not null references auth.users on delete cascade,
 lesson int not null check(lesson between 0 and 39),xp int not null check(xp in(50,100,200,400,800,1500)),
 created_at timestamptz not null default now(),unique(owner,lesson)
);
create table public.materials(
 id uuid primary key default gen_random_uuid(), title text unique not null check(length(title) between 1 and 100),
 kind text not null check(kind in ('用語','コマンド','ミッション','CTF','チャプター','コース')),
 body text not null check(length(body) between 1 and 12000),published boolean not null default false,
 created_at timestamptz not null default now(),updated_at timestamptz not null default now()
);
create table public.progress(
 owner uuid primary key references auth.users on delete cascade, data jsonb not null default '{}',
 updated_at timestamptz not null default now(),created_at timestamptz not null default now()
);
alter table public.profiles enable row level security;
alter table public.awards enable row level security;
alter table public.materials enable row level security;
alter table public.progress enable row level security;
revoke all on public.profiles,public.awards,public.materials,public.progress from anon,authenticated;
grant select on public.profiles,public.awards to authenticated;
grant select,insert,update on public.materials,public.progress to authenticated;
grant all on public.profiles,public.awards,public.materials,public.progress to service_role;
create function public.is_staff_admin() returns boolean language sql stable security definer set search_path='' as $$
select exists(select 1 from public.profiles where id=auth.uid() and role='admin') $$;
create policy personal on public.profiles for select to authenticated using(id=auth.uid() or public.is_staff_admin());
create policy scores on public.awards for select to authenticated using(owner=auth.uid() or public.is_staff_admin());
create policy self on public.progress to authenticated using(owner=auth.uid()) with check(owner=auth.uid());
create policy visible on public.materials for select to authenticated using(published);
create policy edit on public.materials to authenticated using(public.is_staff_admin()) with check(public.is_staff_admin());
create view public.ranking as select md5(owner::text) as owner,sum(xp) as total from public.awards group by owner;
revoke all on public.ranking from public,anon,authenticated;
grant select on public.ranking to authenticated;
commit;
