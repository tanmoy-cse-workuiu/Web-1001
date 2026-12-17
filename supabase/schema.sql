-- Run in Supabase SQL Editor. Each user can access only their own students.
create table if not exists public.students (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  student_id text not null check (length(trim(student_id)) between 1 and 30),
  full_name text not null check (length(trim(full_name)) between 1 and 120),
  email text check (email is null or length(email) <= 254),
  department text not null check (length(trim(department)) between 1 and 80),
  semester integer not null check (semester between 1 and 20),
  status text not null default 'active' check (status in ('active','inactive')),
  created_at timestamptz not null default now(),
  unique(owner_id, student_id)
);
create index if not exists students_owner_idx on public.students(owner_id);
alter table public.students enable row level security;
create policy "Students read own records" on public.students for select to authenticated using ((select auth.uid()) = owner_id);
create policy "Students create own records" on public.students for insert to authenticated with check ((select auth.uid()) = owner_id);
create policy "Students edit own records" on public.students for update to authenticated using ((select auth.uid()) = owner_id) with check ((select auth.uid()) = owner_id);
create policy "Students delete own records" on public.students for delete to authenticated using ((select auth.uid()) = owner_id);
