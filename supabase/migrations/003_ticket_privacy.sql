-- Enforce strict ticket privacy even if older permissive policies exist.
-- Remove every existing policy on these two tables; permissive policies combine with OR.
do $$
declare p record;
begin
  for p in
    select policyname, tablename
    from pg_policies
    where schemaname = 'public'
      and tablename in ('tickets', 'ticket_messages')
  loop
    execute format('drop policy if exists %I on public.%I', p.policyname, p.tablename);
  end loop;
end
$$;

alter table public.tickets enable row level security;
alter table public.ticket_messages enable row level security;

-- Players can read only their own tickets. Staff can read all tickets.
create policy "ticket_select_owner_or_staff"
on public.tickets for select to authenticated
using (user_id = (select auth.uid()) or (select public.has_staff_role()));

-- A player can create a ticket only for their own account.
create policy "ticket_insert_owner"
on public.tickets for insert to authenticated
with check (user_id = (select auth.uid()));

-- Only staff may update tickets (status / assignment).
create policy "ticket_update_staff"
on public.tickets for update to authenticated
using ((select public.has_staff_role()))
with check ((select public.has_staff_role()));

-- Messages inherit visibility from the parent ticket.
create policy "ticket_messages_select_owner_or_staff"
on public.ticket_messages for select to authenticated
using (
  exists (
    select 1
    from public.tickets t
    where t.id = ticket_id
      and (t.user_id = (select auth.uid()) or (select public.has_staff_role()))
  )
);

create policy "ticket_messages_insert_owner_or_staff"
on public.ticket_messages for insert to authenticated
with check (
  author_id = (select auth.uid())
  and exists (
    select 1
    from public.tickets t
    where t.id = ticket_id
      and (t.user_id = (select auth.uid()) or (select public.has_staff_role()))
  )
);
