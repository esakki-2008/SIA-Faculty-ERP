-- Academic record (workshops, research papers, subjects taught)
-- Run ONCE in Supabase: SQL Editor -> New query -> paste this file -> Run.
-- Safe to run again: it only creates what is missing and replaces its own policies.

create table if not exists public.records (
  id         text primary key,
  data       jsonb not null,
  owner      text references public.profiles(id) on delete cascade,
  owner2     text,
  created_at timestamptz not null default now()
);

create index if not exists records_owner_idx on public.records (owner);

alter table public.records enable row level security;

drop policy if exists records_select       on public.records;
drop policy if exists records_faculty_ins  on public.records;
drop policy if exists records_faculty_upd  on public.records;
drop policy if exists records_faculty_del  on public.records;
drop policy if exists records_admin_all    on public.records;

-- Who can READ: the faculty member, their HOD (own programmes), the principal and the admin.
create policy records_select on public.records
  for select to authenticated
  using (app_private.can_see(owner));

-- Who can WRITE: a faculty member, only their own rows.
create policy records_faculty_ins on public.records
  for insert to authenticated
  with check (
    app_private.my_role() = 'faculty'
    and owner = app_private.my_profile_id()
    and data ->> 'faculty' = owner
  );

create policy records_faculty_upd on public.records
  for update to authenticated
  using (app_private.my_role() = 'faculty' and owner = app_private.my_profile_id())
  with check (
    app_private.my_role() = 'faculty'
    and owner = app_private.my_profile_id()
    and data ->> 'faculty' = owner
  );

create policy records_faculty_del on public.records
  for delete to authenticated
  using (app_private.my_role() = 'faculty' and owner = app_private.my_profile_id());

-- Admin can clean up anything.
create policy records_admin_all on public.records
  for all to authenticated
  using (app_private.my_role() = 'admin')
  with check (app_private.my_role() = 'admin');
