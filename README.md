# Classroom — Student Management System

Beginner-friendly student management website built with **HTML, CSS, and vanilla JavaScript**, Supabase (Postgres + Auth), and Vercel.

## Features
- Email/password sign-up, sign-in, sign-out (Supabase Auth)
- Add, list, search, filter, edit, and delete student records
- Total students, active students, and department counts
- Mobile-friendly layout
- Row Level Security (RLS): users can only access their own students

## Set up the database
1. Create a **Free** Supabase project (region close to your users).
2. In Supabase SQL Editor, run `supabase/schema.sql`.
3. Under Project Settings → API (or API Keys), obtain the project URL and the **publishable** key.
4. Edit `config.js` in GitHub and set `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY`. These are safe in the browser only because RLS protects student data. **Never use a service_role/secret key in the frontend.**
5. Supabase Auth email confirmation is enabled by default; follow the sign-up verification email before signing in. Configure Supabase Auth URL settings with your Vercel domain if you want email links to redirect back to the app.

## Deploy
Connect this GitHub repository to Vercel Hobby (free). This is a static project: no build command and no installed packages needed. Each push to `main` triggers another production deployment.

## Git version control
Git remembers saved revisions (commits). GitHub hosts your repository.
- GitHub browser: open a file → pencil icon → edit → **Commit changes**.
- **Commits** tab: see history and changes.
- **Branches**: isolate new work from `main`.
- **Pull request**: review and merge a branch.
- Vercel rebuilds from every new commit on `main`.

## Files
- `index.html` — page structure
- `style.css` — visual design
- `main.js` — interactions, Supabase Auth and database requests
- `config.js` — public API configuration
- `supabase/schema.sql` — database and per-user security policies

## Notes
Use test data during initial setup. Student records may be sensitive; account owners should follow their institution's privacy rules and should not treat this starter as a production-grade university information system. Vercel Hobby is intended for personal, non-commercial use and is subject to platform limits.
