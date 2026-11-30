-- Naruto RP / Supabase schema
create extension if not exists pgcrypto;

do $$ begin
  create type public.app_role as enum ('player','moderator','admin','developer','owner');
exception when duplicate_object then null; end $$;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  username text not null unique check (char_length(username) between 3 and 24),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.user_roles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  role public.app_role not null default 'player',
  updated_at timestamptz not null default now()
);

create table if not exists public.rules_categories (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  sort_order integer not null default 0
);
create table if not exists public.rules (
  id uuid primary key default gen_random_uuid(),
  category_id uuid not null references public.rules_categories(id) on delete cascade,
  code text not null,
  title text not null,
  body text not null,
  sort_order integer not null default 0,
  updated_at timestamptz not null default now(),
  unique(category_id, code)
);

create table if not exists public.tickets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  subject text not null check (char_length(subject) between 4 and 120),
  category text not null default 'Вопрос',
  description text not null check (char_length(description) between 10 and 5000),
  evidence_url text,
  status text not null default 'open' check (status in ('open','in_progress','closed')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table if not exists public.ticket_messages (
  id uuid primary key default gen_random_uuid(),
  ticket_id uuid not null references public.tickets(id) on delete cascade,
  author_id uuid not null references auth.users(id) on delete cascade,
  body text not null check (char_length(body) between 1 and 5000),
  created_at timestamptz not null default now()
);

create table if not exists public.audit_logs (
  id bigint generated always as identity primary key,
  actor_id uuid references auth.users(id) on delete set null,
  action text not null,
  target_user_id uuid references auth.users(id) on delete set null,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create or replace function public.current_app_role()
returns public.app_role language sql stable security definer
set search_path = public
as $$
  select coalesce((select role from public.user_roles where user_id = auth.uid()), 'player'::public.app_role);
$$;

create or replace function public.has_staff_role()
returns boolean language sql stable security definer
set search_path = public
as $$
  select public.current_app_role() in ('moderator','admin','developer','owner');
$$;

create or replace function public.can_manage_roles()
returns boolean language sql stable security definer
set search_path = public
as $$
  select public.current_app_role() = 'owner';
$$;

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer
set search_path = public
as $$
declare chosen_name text;
begin
  chosen_name := coalesce(nullif(new.raw_user_meta_data->>'username',''), 'shinobi_' || left(new.id::text, 8));
  insert into public.profiles(id, username) values (new.id, left(chosen_name,24))
  on conflict (id) do nothing;
  insert into public.user_roles(user_id, role) values (new.id, 'player')
  on conflict (user_id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
for each row execute procedure public.handle_new_user();

create or replace function public.assign_user_role(target_user_id uuid, new_role public.app_role)
returns void language plpgsql security definer
set search_path = public
as $$
begin
  if auth.uid() is null or public.current_app_role() <> 'owner' then
    raise exception 'Only the owner can assign roles';
  end if;
  insert into public.user_roles(user_id, role, updated_at)
  values (target_user_id, new_role, now())
  on conflict (user_id) do update set role = excluded.role, updated_at = now();
  insert into public.audit_logs(actor_id, action, target_user_id, details)
  values (auth.uid(), 'role_changed', target_user_id, jsonb_build_object('role', new_role));
end;
$$;

alter table public.profiles enable row level security;
alter table public.user_roles enable row level security;
alter table public.rules_categories enable row level security;
alter table public.rules enable row level security;
alter table public.tickets enable row level security;
alter table public.ticket_messages enable row level security;
alter table public.audit_logs enable row level security;

drop policy if exists "profiles readable by authenticated" on public.profiles;
create policy "profiles readable by authenticated" on public.profiles for select to authenticated using (true);
drop policy if exists "users update own profile" on public.profiles;
create policy "users update own profile" on public.profiles for update to authenticated using (id = auth.uid()) with check (id = auth.uid());

drop policy if exists "roles readable by authenticated" on public.user_roles;
create policy "roles readable by authenticated" on public.user_roles for select to authenticated using (true);
-- No client insert/update/delete policy for user_roles. Only the owner RPC can change roles.

drop policy if exists "rules readable by everyone" on public.rules_categories;
create policy "rules readable by everyone" on public.rules_categories for select using (true);
drop policy if exists "rules categories staff manage" on public.rules_categories;
create policy "rules categories staff manage" on public.rules_categories for all to authenticated
using (public.has_staff_role()) with check (public.has_staff_role());

drop policy if exists "rules public read" on public.rules;
create policy "rules public read" on public.rules for select using (true);
drop policy if exists "rules staff manage" on public.rules;
create policy "rules staff manage" on public.rules for all to authenticated
using (public.has_staff_role()) with check (public.has_staff_role());

drop policy if exists "users read own tickets or staff read all" on public.tickets;
create policy "users read own tickets or staff read all" on public.tickets for select to authenticated
using (user_id = auth.uid() or public.has_staff_role());
drop policy if exists "users create own tickets" on public.tickets;
create policy "users create own tickets" on public.tickets for insert to authenticated
with check (user_id = auth.uid());
drop policy if exists "staff update tickets" on public.tickets;
create policy "staff update tickets" on public.tickets for update to authenticated
using (public.has_staff_role()) with check (public.has_staff_role());

drop policy if exists "ticket messages readable by ticket owner or staff" on public.ticket_messages;
create policy "ticket messages readable by ticket owner or staff" on public.ticket_messages for select to authenticated
using (exists(select 1 from public.tickets t where t.id = ticket_id and (t.user_id = auth.uid() or public.has_staff_role())));
drop policy if exists "ticket owner or staff add messages" on public.ticket_messages;
create policy "ticket owner or staff add messages" on public.ticket_messages for insert to authenticated
with check (author_id = auth.uid() and exists(select 1 from public.tickets t where t.id = ticket_id and (t.user_id = auth.uid() or public.has_staff_role())));

drop policy if exists "owner read audit logs" on public.audit_logs;
create policy "owner read audit logs" on public.audit_logs for select to authenticated using (public.current_app_role() = 'owner');
-- Audit rows are written by trusted database functions; no direct client writes.
