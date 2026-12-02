-- Ticket workspace: staff assignment and image attachments
alter table public.tickets
  add column if not exists assigned_to uuid references auth.users(id) on delete set null;

alter table public.ticket_messages
  add column if not exists attachments jsonb not null default '[]'::jsonb;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('ticket-attachments', 'ticket-attachments', false, 5242880, array['image/jpeg','image/png','image/webp','image/gif'])
on conflict (id) do update set public = false, file_size_limit = 5242880,
  allowed_mime_types = array['image/jpeg','image/png','image/webp','image/gif'];

drop policy if exists "ticket attachments readable by ticket participants" on storage.objects;
create policy "ticket attachments readable by ticket participants"
on storage.objects for select to authenticated
using (
  bucket_id = 'ticket-attachments'
  and exists (
    select 1 from public.tickets t
    where t.id::text = (storage.foldername(name))[1]
      and (t.user_id = auth.uid() or public.has_staff_role())
  )
);

drop policy if exists "ticket participants upload attachments" on storage.objects;
create policy "ticket participants upload attachments"
on storage.objects for insert to authenticated
with check (
  bucket_id = 'ticket-attachments'
  and (storage.foldername(name))[2] = auth.uid()::text
  and exists (
    select 1 from public.tickets t
    where t.id::text = (storage.foldername(name))[1]
      and (t.user_id = auth.uid() or public.has_staff_role())
  )
);
