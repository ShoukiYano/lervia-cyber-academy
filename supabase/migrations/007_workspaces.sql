begin;
create table public.academy_spaces(
 id uuid primary key default gen_random_uuid(),
 kind text not null check(kind in ('Teams','Enterprise')),
 name text not null check(length(trim(name)) between 1 and 64),
 invite uuid not null unique default gen_random_uuid(),
 task text not null default 'Genesis' check(length(task) between 1 and 40),
 created_at timestamptz default now()
);
create table public.academy_members(
 space uuid references public.academy_spaces on delete cascade,
 person uuid references auth.users on delete cascade,
 role text not null check(role in ('Owner','Leader','Member','Viewer')),
 primary key(space,person)
);
create index academy_member_lookup on public.academy_members(person,space);
create table public.academy_notes(
 id uuid primary key default gen_random_uuid(),
 space uuid not null, person uuid not null,
 body text not null check(length(trim(body)) between 1 and 800),
 created_at timestamptz not null default now(),
 foreign key(space,person) references public.academy_members(space,person) on delete cascade
);
create index academy_note_lookup on public.academy_notes(space,created_at desc);
alter table public.academy_spaces enable row level security;
alter table public.academy_members enable row level security;
alter table public.academy_notes enable row level security;
revoke all on public.academy_spaces,public.academy_members,public.academy_notes from public,anon,authenticated;
create function public.academy_workspace(mode text,category text,sid uuid default null,entry text default '',target uuid default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare actor uuid:=auth.uid(); access_role text; result jsonb;
begin
 if actor is null then raise exception 'authentication required'; end if;
 if mode='create' then
  insert into public.academy_spaces(kind,name) values(category,entry) returning id into sid;
  insert into public.academy_members values(sid,actor,'Owner');
 elsif mode='join' then
  select id into strict sid from public.academy_spaces where invite=entry::uuid and kind=category for update;
  insert into public.academy_members values(sid,actor,'Member') on conflict do nothing;
 end if;
 if sid is not null then
  select m.role into strict access_role from public.academy_members m join public.academy_spaces s on s.id=m.space where m.space=sid and m.person=actor and s.kind=category for update of s;
  if mode='note' and access_role in ('Owner','Leader','Member') then
   insert into public.academy_notes(space,person,body) values(sid,actor,entry);
  elsif mode='assign' and access_role in ('Owner','Leader') then
   update public.academy_spaces set task=entry where id=sid;
  elsif mode='role' and access_role='Owner' and entry in ('Member','Leader','Viewer') then
   update public.academy_members set role=entry where space=sid and person=target and role<>'Owner';
  elsif mode='rotate' and access_role='Owner' then
   update public.academy_spaces set invite=gen_random_uuid() where id=sid;
  elsif mode not in ('create','join','read') then raise exception 'denied';
  end if;
 end if;
 select jsonb_build_object('spaces',coalesce(jsonb_agg(jsonb_build_object('id',s.id,'name',s.name) order by s.created_at),'[]'::jsonb)) into result
 from public.academy_spaces s join public.academy_members m on s.id=m.space where m.person=actor and s.kind=category;
 if sid is null then return result; end if;
 return result || (select jsonb_build_object('id',s.id,'role',access_role,'name',s.name,'task',s.task,
 'invite',case when access_role='Owner' then s.invite end,
 'members',(select jsonb_agg(jsonb_build_object('person',m.person,'role',m.role,
 'done',(a.state->'runs'->s.task->>'done') is not null,'best',a.state->'runs'->s.task->'best') order by m.person)
 from public.academy_members m left join public.academy_v2 a on a.owner=m.person where m.space=s.id),
 'notes',(select coalesce(jsonb_agg(n),'[]'::jsonb) from (select person,created_at,body from public.academy_notes where space=s.id order by created_at desc limit 50) n))
 from public.academy_spaces s where s.id=sid);
end $$;
revoke all on function public.academy_workspace(text,text,uuid,text,uuid) from public,anon;
grant execute on function public.academy_workspace(text,text,uuid,text,uuid) to authenticated;
commit;
