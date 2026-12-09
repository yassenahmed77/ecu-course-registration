-- =====================================================================
-- ECU Course Registration System — 1_schema.sql
-- Run this FIRST in Supabase → SQL Editor → New query → Run.
-- Data stores from the DFD:
--   D1 Accounts & Academic Records  -> profiles
--   D2 Course Offerings & Rules     -> courses, sections, registration_periods, app_settings
--   D3 Enrollment Records           -> enrollments
--   Audit log (information requirement) -> audit_log
-- =====================================================================

-- ---------- D1: Accounts & Academic Records ----------
create table if not exists public.profiles (
  id                uuid primary key default gen_random_uuid(),  -- same id as auth.users for real accounts
  email             text unique not null,
  full_name         text not null,
  role              text not null default 'student' check (role in ('student', 'staff')),
  program           text default 'Computer Science',
  level             int  default 1,
  completed_courses text[] not null default '{}',   -- course codes the student has passed
  credit_limit      int  not null default 18,       -- max credit hours per semester
  active            boolean not null default true
);
alter table public.profiles add column if not exists student_code text unique;  -- university ID, e.g. 692501150

-- ---------- D2: Course Offerings & Rules ----------
create table if not exists public.courses (
  code          text primary key,                   -- e.g. 'CSC 1100'
  title         text not null,
  credit_hours  int  not null check (credit_hours > 0),
  prerequisites text[] not null default '{}',       -- list of course codes
  department    text not null,
  description   text default ''
);

create table if not exists public.sections (
  id          text primary key,                     -- e.g. 'CSC 1100-01'
  course_code text not null references public.courses(code) on delete cascade,
  semester    text not null,
  instructor  text not null,
  days        text[] not null,                      -- e.g. {Sat,Mon}  (Sat, Sun, Mon, Tue, Wed, Thu)
  start_time  time not null,
  end_time    time not null,
  room        text not null,
  capacity    int  not null check (capacity > 0),
  status      text not null default 'published' check (status in ('draft', 'published', 'inactive')),
  check (start_time < end_time)
);

create table if not exists public.registration_periods (
  semester           text primary key,              -- e.g. 'Spring 2027'
  registration_open  date not null,
  registration_close date not null,
  drop_deadline      date not null,
  check (registration_open <= registration_close)
);

-- One-row settings table. demo_today lets staff "move time" during the presentation.
create table if not exists public.app_settings (
  id               int primary key default 1 check (id = 1),
  current_semester text not null,
  demo_today       date                              -- null = use the real date
);

-- ---------- D3: Enrollment Records ----------
create table if not exists public.enrollments (
  id          bigint generated always as identity primary key,
  student_id  uuid not null references public.profiles(id) on delete cascade,
  section_id  text not null references public.sections(id) on delete cascade,
  status      text not null default 'enrolled' check (status in ('enrolled', 'dropped')),
  created_at  timestamptz not null default now(),
  dropped_at  timestamptz
);
-- A student cannot hold the same section twice
create unique index if not exists one_active_enrollment_per_section
  on public.enrollments (student_id, section_id) where status = 'enrolled';

-- ---------- Audit log ----------
create table if not exists public.audit_log (
  id        bigint generated always as identity primary key,
  at        timestamptz not null default now(),
  actor_id  uuid,
  actor_email text,
  action    text not null,                           -- LOGIN, REGISTER, REGISTER_REJECTED, DROP, COURSE_SAVE, SECTION_SAVE, PERIOD_SAVE ...
  details   text default ''
);

-- ---------- Seats view (counts only, no student names) ----------
-- Students need to see how many seats are taken, but must not read other students' enrollments.
-- This view runs with the owner's rights, so it can count all rows while exposing only numbers.
create or replace view public.section_seats as
select s.id as section_id,
       s.capacity,
       count(e.id) filter (where e.status = 'enrolled')::int as taken
from public.sections s
left join public.enrollments e on e.section_id = s.id
group by s.id, s.capacity;

-- ---------- Last line of defence: never exceed capacity ----------
create or replace function public.check_capacity()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  cap   int;
  taken int;
begin
  if new.status <> 'enrolled' then return new; end if;
  -- lock the section row so two students can't take the last seat at the same time
  select capacity into cap from sections where id = new.section_id for update;
  select count(*) into taken from enrollments
   where section_id = new.section_id and status = 'enrolled'
     and (tg_op = 'INSERT' or id <> new.id);
  if taken >= cap then
    raise exception 'Section % is full', new.section_id;
  end if;
  return new;
end $$;

drop trigger if exists enrollments_capacity on public.enrollments;
create trigger enrollments_capacity
  before insert or update of status on public.enrollments
  for each row execute function public.check_capacity();

-- ---------- Create a profile automatically for every new auth user ----------
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, email, full_name)
  values (new.id, new.email, coalesce(new.raw_user_meta_data->>'full_name', split_part(new.email, '@', 1)))
  on conflict (email) do update set id = excluded.id;
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------- Role helper ----------
create or replace function public.is_staff()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from profiles where id = auth.uid() and role = 'staff' and active);
$$;

-- ---------- Row Level Security (role-based access, FR-01) ----------
alter table public.profiles             enable row level security;
alter table public.courses              enable row level security;
alter table public.sections             enable row level security;
alter table public.registration_periods enable row level security;
alter table public.app_settings         enable row level security;
alter table public.enrollments          enable row level security;
alter table public.audit_log            enable row level security;

-- profiles: you see yourself; staff see everyone and can edit
drop policy if exists profiles_read  on public.profiles;
drop policy if exists profiles_staff on public.profiles;
create policy profiles_read  on public.profiles for select to authenticated using (id = auth.uid() or public.is_staff());
create policy profiles_staff on public.profiles for update to authenticated using (public.is_staff()) with check (public.is_staff());

-- catalog tables: every logged-in user can read, only staff can change
do $$
declare t text;
begin
  foreach t in array array['courses', 'sections', 'registration_periods', 'app_settings'] loop
    execute format('drop policy if exists %1$s_read  on public.%1$s', t);
    execute format('drop policy if exists %1$s_staff on public.%1$s', t);
    execute format('create policy %1$s_read  on public.%1$s for select to authenticated using (true)', t);
    execute format('create policy %1$s_staff on public.%1$s for all to authenticated using (public.is_staff()) with check (public.is_staff())', t);
  end loop;
end $$;

-- enrollments: students read / add / drop their own rows; staff see all
drop policy if exists enr_read   on public.enrollments;
drop policy if exists enr_insert on public.enrollments;
drop policy if exists enr_update on public.enrollments;
create policy enr_read   on public.enrollments for select to authenticated using (student_id = auth.uid() or public.is_staff());
create policy enr_insert on public.enrollments for insert to authenticated with check (student_id = auth.uid());
create policy enr_update on public.enrollments for update to authenticated using (student_id = auth.uid() or public.is_staff()) with check (student_id = auth.uid() or public.is_staff());

-- audit log: anyone logged in can write their own entries, only staff can read
drop policy if exists audit_insert on public.audit_log;
drop policy if exists audit_read   on public.audit_log;
create policy audit_insert on public.audit_log for insert to authenticated with check (actor_id = auth.uid());
create policy audit_read   on public.audit_log for select to authenticated using (public.is_staff());

grant select on public.section_seats to authenticated;
