begin;
alter table public.awards drop constraint awards_lesson_check;
alter table public.awards add constraint awards_lesson_check check(lesson between 0 and 999999);
create table public.audit_logs(
 id uuid primary key default gen_random_uuid(),actor uuid references auth.users on delete set null,
 subject uuid not null,action text not null,created_at timestamptz not null default now()
);
alter table public.audit_logs enable row level security;
revoke all on public.audit_logs from public,anon,authenticated;
grant select on public.audit_logs to authenticated;
create policy view_admin on public.audit_logs for select to authenticated using(public.is_staff_admin());
create function public.audit_content() returns trigger language plpgsql security definer set search_path='' as $$
begin
 insert into public.audit_logs(actor,subject,action) values(auth.uid(),new.id,tg_table_name||' '||tg_op);
 return new;
end $$;
create trigger material_events after insert or update on public.materials for each row execute function public.audit_content();
create trigger role_events after update of role on public.profiles for each row execute function public.audit_content();
create function public.set_student_role(target uuid, new_role text) returns void language plpgsql security definer set search_path='' as $$
begin
 if not public.is_staff_admin() or new_role not in ('student','instructor') or target=auth.uid() then raise exception 'not allowed';end if;
 update public.profiles set role=new_role,updated_at=now() where id=target and role<>'admin';
 if not found then raise exception 'not editable'; end if;
end $$;
revoke all on function public.set_student_role(uuid,text) from public,anon;
grant execute on function public.set_student_role(uuid,text) to authenticated;
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('learning-backups','learning-backups',false,524288,array['application/json']) on conflict(id) do nothing;
create policy own_archive_read on storage.objects for select to authenticated using(bucket_id='learning-backups' and (storage.foldername(name))[1]=auth.uid()::text);
create policy own_archive_write on storage.objects for insert to authenticated with check(bucket_id='learning-backups' and (storage.foldername(name))[1]=auth.uid()::text);
create policy own_archive_update on storage.objects for update to authenticated using(bucket_id='learning-backups' and (storage.foldername(name))[1]=auth.uid()::text) with check(bucket_id='learning-backups' and (storage.foldername(name))[1]=auth.uid()::text);
commit;
