-- Existing Supabase project schema, preserved and extended in-place.
-- Do not run the original CREATE TABLE version: this project already uses student_no and name.
-- This file documents the non-destructive migration applied to project avvizxhdfzyfkmivzqhf.
alter table public.students add column if not exists semester integer not null default 1;
alter table public.students add column if not exists status text not null default 'active';
alter table public.students drop constraint if exists students_semester_range;
alter table public.students add constraint students_semester_range check (semester between 1 and 20);
alter table public.students drop constraint if exists students_status_allowed;
alter table public.students add constraint students_status_allowed check (status in ('active','inactive'));
create unique index if not exists students_owner_student_no_unique_idx on public.students (owner_id, student_no);
create index if not exists students_owner_created_idx on public.students (owner_id, created_at desc);
-- Existing RLS policies students_select, students_insert, students_update, students_delete
-- restrict all four operations to authenticated users with auth.uid() = owner_id.
