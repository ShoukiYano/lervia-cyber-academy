-- Changes contain only the receiving user ID, their own version and an opaque refresh marker.
begin;
create table public.academy_signals (
 owner uuid primary key references auth.users(id) on delete cascade,
 version bigint not null default 0,
 workspace_marker uuid
);
alter table public.academy_signals enable row level security;
revoke all on public.academy_signals from public,anon,authenticated;
grant select on public.academy_signals to authenticated;
create policy own_signals on public.academy_signals for select to authenticated using(owner=(select auth.uid()));

create function public.academy_notify() returns trigger language plpgsql security definer set search_path='' as $$
declare sid uuid; former uuid;
begin
 if tg_table_name='academy_v2' then
  insert into public.academy_signals(owner,version,workspace_marker)
  select members.person,case when members.person=new.owner then new.version else 0 end,
         case when members.person<>new.owner then gen_random_uuid() end
  from (
   select new.owner as person
   union
   select m.person from public.academy_members m join public.academy_members actor on actor.space=m.space
   join public.academy_spaces s on s.id=m.space
   where actor.person=new.owner and s.archived_at is null
   and (new.state->'history'->0->>'event') like '% XP%'
  ) members order by members.person
  on conflict(owner) do update set version=greatest(academy_signals.version,excluded.version),
     workspace_marker=coalesce(excluded.workspace_marker,academy_signals.workspace_marker);
  return new;
 end if;
 if tg_table_name='academy_spaces' then sid:=new.id;
 elsif tg_op='DELETE' then sid:=old.space; former:=old.person;
 else sid:=new.space; end if;
 insert into public.academy_signals(owner,workspace_marker)
 select u.id,gen_random_uuid() from auth.users u where u.id=former or u.id in
 (select m.person from public.academy_members m where m.space=sid)
 order by u.id on conflict(owner) do update set workspace_marker=excluded.workspace_marker;
 return null;
end $$;
revoke all on function public.academy_notify() from public,anon,authenticated;
create trigger progress_signal after insert or update on public.academy_v2 for each row execute function public.academy_notify();
create trigger team_signal after update on public.academy_spaces for each row execute function public.academy_notify();
create trigger roster_signal after insert or update or delete on public.academy_members for each row execute function public.academy_notify();
create trigger board_signal after insert on public.academy_notes for each row execute function public.academy_notify();
alter publication supabase_realtime add table public.academy_signals;
commit;
