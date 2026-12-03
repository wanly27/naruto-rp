-- Add the new staff roles. Existing "admin" values remain supported as a legacy alias.
alter type public.app_role add value if not exists 'rp_curator';
alter type public.app_role add value if not exists 'curator';

-- Ticket permissions include RP Curator; management permissions do not.
create or replace function public.has_ticket_staff_role()
returns boolean language sql stable security definer
set search_path = public
as $$
  select public.current_app_role()::text in ('rp_curator','moderator','admin','curator','developer','owner');
$$;

create or replace function public.has_staff_role()
returns boolean language sql stable security definer
set search_path = public
as $$
  select public.current_app_role()::text in ('moderator','admin','curator','developer','owner');
$$;

-- Rebuild ticket policies to include ticket-only staff while preserving player ownership.
do $$
declare p record;
begin
  for p in
    select policyname, tablename from pg_policies
    where schemaname='public' and tablename in ('tickets','ticket_messages')
  loop
    execute format('drop policy if exists %I on public.%I',p.policyname,p.tablename);
  end loop;
end $$;

create policy "ticket_select_owner_or_ticket_staff"
on public.tickets for select to authenticated
using (user_id=(select auth.uid()) or (select public.has_ticket_staff_role()));

create policy "ticket_insert_owner"
on public.tickets for insert to authenticated
with check (user_id=(select auth.uid()));

create policy "ticket_update_ticket_staff"
on public.tickets for update to authenticated
using ((select public.has_ticket_staff_role()))
with check ((select public.has_ticket_staff_role()));

create policy "ticket_messages_select_owner_or_ticket_staff"
on public.ticket_messages for select to authenticated
using (exists(select 1 from public.tickets t where t.id=ticket_id and (t.user_id=(select auth.uid()) or (select public.has_ticket_staff_role()))));

create policy "ticket_messages_insert_owner_or_ticket_staff"
on public.ticket_messages for insert to authenticated
with check (author_id=(select auth.uid()) and exists(select 1 from public.tickets t where t.id=ticket_id and (t.user_id=(select auth.uid()) or (select public.has_ticket_staff_role()))));

-- RP Curator may read/upload ticket attachments but cannot access other storage objects.
drop policy if exists "ticket attachments readable by ticket participants" on storage.objects;
create policy "ticket attachments readable by ticket participants"
on storage.objects for select to authenticated
using (bucket_id='ticket-attachments' and exists(select 1 from public.tickets t where t.id::text=(storage.foldername(name))[1] and (t.user_id=auth.uid() or public.has_ticket_staff_role())));

drop policy if exists "ticket participants upload attachments" on storage.objects;
create policy "ticket participants upload attachments"
on storage.objects for insert to authenticated
with check (bucket_id='ticket-attachments' and (storage.foldername(name))[2]=auth.uid()::text and exists(select 1 from public.tickets t where t.id::text=(storage.foldername(name))[1] and (t.user_id=auth.uid() or public.has_ticket_staff_role())));
