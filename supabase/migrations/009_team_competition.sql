begin;
create function public.academy_league(sid uuid, period_days integer)
returns table(player uuid, points bigint, solved bigint, elapsed_ms bigint)
language plpgsql stable security definer set search_path='' as $$
declare span_ms bigint:=period_days::bigint*86400000; current_ms bigint:=floor(extract(epoch from now())*1000);
begin
 if period_days is null or period_days not in (7,28) or not exists (
 select 1 from public.academy_members m join public.academy_spaces s on s.id=m.space
 where m.person=auth.uid() and s.kind='Teams' and m.space=sid and s.archived_at is null
 ) then raise exception 'denied'; end if;
 return query
 select m.person,sum((entry->>'points')::integer),count(*),sum((entry->>'ms')::bigint)::bigint
 from public.academy_members m join public.academy_v2 a on a.owner=m.person
 cross join lateral jsonb_array_elements(a.state->'races') entry
 where m.space=sid and (entry->>'at')::bigint between
 (current_ms-345600000)/span_ms*span_ms+345600000 and current_ms
 group by m.person order by 2 desc,3 desc,4 asc,m.person;
end $$;
revoke all on function public.academy_league(uuid,integer) from public,anon;
grant execute on function public.academy_league(uuid,integer) to authenticated;
commit;
