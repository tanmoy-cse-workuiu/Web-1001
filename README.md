# Classroom — Student Management System

Student-management website using **HTML, CSS, JavaScript**, Supabase (PostgreSQL + Auth), GitHub and Vercel Hobby.

## Deployed app
https://classroom-student-manager.vercel.app

## Current database
- Supabase project: `student-management-system`, region `ap-southeast-1` (Singapore), Free plan
- Database: `public.students` with `id, owner_id, student_no, name, email, department, cgpa, semester, status, created_at`
- Existing table and RLS policies preserved; semester/status columns added non-destructively.
- `supabase/schema.sql` documents the applied extension. Do NOT use an old table-creation script that names the columns `student_id` or `full_name`.

## Features
- Sign up / sign in / sign out with Supabase email-password authentication.
- Add, list, search, filter, edit and delete student records.
- Dashboard with total, active, and department counts.
- Per-user access: database-level Row Level Security limits all operations to the owner.
- Browser-visible `config.js` holds only the Supabase **publishable** key (not secret).
- Email verification may be required. Supabase authentication URL configuration should include the production site domain for verification links.

## Architecture
- `index.html`: markup
- `style.css`: responsive presentation
- `main.js`: browser behavior and Supabase API requests
- `config.js`: public client identifiers (NOT secret credentials)
- `supabase/schema.sql`: non-destructive extension of the existing database

## Git version control without installing software
Open this repository at https://github.com/tanmoy-cse-workuiu/Web-1001.
Click a file, click pencil to edit, then commit. Use History to review previous commits.
Create a branch for experiments and a pull request to merge reviewed changes to main.
Vercel GitHub auto-deploy requires a separate Vercel GitHub Login Connection;
until linked, this app has been deployed directly from the repository content.

## Free-tier caution
Vercel Hobby is intended for personal/non-commercial projects; services impose quotas.
Use fictional test students until you have checked institutional data-handling rules.
