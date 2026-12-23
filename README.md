# JayoVerse (formerly ShohojPath)

**শেখা হোক সহজ, প্রস্তুতি হোক সম্পূর্ণ।**
A Bengali-first online learning and examination platform for Class 10 / SSC students in Bangladesh.

Stack: Next.js 15 (App Router, TypeScript) · Tailwind CSS · Lucide icons · Supabase (Postgres, Auth, Storage, RLS) · Vercel.

---

## What's included

| Area | Features |
|---|---|
| Public site | Homepage (live DB stats, featured subjects, how-it-works, notices, approved testimonials only), subjects → chapters → chapter pages, exams list, notices, about / privacy / terms, global search, SEO metadata, sitemap, robots |
| Auth | Register (name, email, phone, school, password + confirm), login with **email or phone**, forgot/reset password, email verification, logout, profile editing, password change |
| Student | Dashboard (stats, score trend, weak topics, recent results, upcoming exams, subject progress, new notes), chapter progress tracking, notes & PDF viewer/download with search, filters, “important” marking and recently viewed, results with charts, leaderboard (weekly / monthly / overall) |
| Exams | Chapter / subject / model test / weekly / practice / mock SSC; countdown timer; question navigator; answered / unanswered / marked-for-review states; autosave; confirm before submit; auto-submit at time-out; single & multi-answer MCQ, short and descriptive questions |
| Grading | MCQ graded **in the database**; negative marking; teacher review for written answers; manual or automatic result publication; answer-key visibility (immediately / after exam ends / never) |
| Admin / teacher | Overview, subjects & chapters (with explanations, concepts, examples, short & creative Q&A), material uploads, question banks, exam builder & scheduling, written-answer review queue, performance reports, notices, users & roles, teacher ↔ subject assignment, leaderboard toggle, testimonial moderation |

### Security model
- **Row Level Security on every table.** Students read only their own attempts, answers, results, progress and bookmarks.
- **Students cannot query the `questions` table at all.** They get exam questions only through `get_attempt_questions()`, which never returns `correct_options`, explanations or model answers.
- **Exam timing is enforced server-side.** The deadline is stored when the attempt starts; `save_answer` rejects writes after deadline + 30 s grace; expired attempts are auto-finalised.
- **Duplicate submissions are impossible.** `submit_exam` is idempotent, and a partial unique index allows one open attempt per student per exam. `max_attempts` is enforced.
- **Roles are protected.** New users are always `student` (signup metadata is ignored). A trigger blocks role changes by non-admins and stops admins changing their own role.
- **Teachers manage only assigned subjects.** This covers content, question banks, exams and storage paths (`can_manage_subject`).
- Study files sit in a **private** storage bucket and are served through short-lived signed URLs.
- The service-role key is used only server-side (phone-login lookup and rate limiting) and never reaches the browser.
- DB-backed rate limits apply to login, registration and password reset. Supabase Auth's own limits also apply.
- Zod validation on every server action; security headers set in `next.config.ts`.

`npm run test:db` runs the migration in an in-memory Postgres (PGlite) and checks 40+ security and grading rules: RLS isolation, key secrecy, time limits, idempotent submit, negative marking, teacher review, leaderboard privacy and storage permissions.

---

## 1. Local setup

```bash
npm install
cp .env.example .env.local     # fill in values (see step 2)
npm run dev                    # http://localhost:3000
```

## 2. Supabase setup

1. Create a project at <https://supabase.com> (choose the Singapore/Mumbai region for Bangladesh).
2. **SQL Editor →** paste and run `supabase/migrations/20261204000001_init.sql`, then `supabase/seed.sql`.
   (Or with the CLI: `supabase link --project-ref <ref>` → `supabase db push`, then run the seed.)
3. **Project Settings → API:** copy the URL, `anon` key and `service_role` key into `.env.local`.
4. **Authentication → URL Configuration:**
   - Site URL: `http://localhost:3000` (later your Vercel URL)
   - Redirect URLs: `http://localhost:3000/auth/confirm`, `https://<your-app>.vercel.app/auth/confirm`
5. **Authentication → Email Templates:** the default templates work. To use the token-hash flow instead, change the links to
   `{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=email&next=/dashboard` (confirm signup) and
   `{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=recovery` (reset password).
6. Supabase's built-in email sender is rate-limited. For production, add custom SMTP under **Authentication → SMTP**.
7. Storage: the migration creates the private `materials` bucket and its policies. Nothing else to do.

> **Subjects & chapters:** the seed adds only the subject names from the project brief. **No chapter names are seeded.** Teachers add chapters from the admin panel after checking the current NCTB textbooks, so nothing about the curriculum is invented.

## 3. Create the first admin

1. Register normally on the site.
2. In the Supabase **SQL Editor** run:
   ```sql
   update public.profiles set role = 'admin' where email = 'you@example.com';
   ```
3. Log in again and open `/admin`. From **শিক্ষার্থী ও ভূমিকা** (Users & roles) you can promote teachers and assign them subjects.

## 4. Deploy to Vercel

1. Push this folder to a new GitHub repository (`.env*.local` is git-ignored — never commit keys).
2. On <https://vercel.com> choose **Add New → Project** and import the repo (the framework is detected as Next.js).
3. Add environment variables: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `NEXT_PUBLIC_SITE_URL=https://<app>.vercel.app`.
4. Deploy. Then add the Vercel URL to Supabase's Site URL and Redirect URLs (step 2.4).

## Environment variables

| Name | Where | Purpose |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | public | Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | public | Anon key (safe in browser; RLS protects data) |
| `SUPABASE_SERVICE_ROLE_KEY` | **server only** | Phone-number login lookup and rate limiting. Optional: without it, only email login works and DB rate limiting is skipped |
| `NEXT_PUBLIC_SITE_URL` | public | Base URL for auth email links and the sitemap |

## Project structure

```
app/
  (site)/            public + student pages (shared navbar/footer)
  admin/             protected admin/teacher panel
  auth/confirm/      email verification / recovery handler
components/          ui primitives, exam runner, charts, admin forms
lib/
  actions/           server actions (auth, student, admin)
  supabase/          browser / server / admin clients + middleware
supabase/
  migrations/        schema, RLS, exam engine functions, storage policies
  seed.sql           starter subjects
scripts/test-db.mjs  database security & grading tests (PGlite)
```

## Useful commands

```bash
npm run dev        # development server
npm run build      # production build
npm run typecheck  # TypeScript
npm run test:db    # database / RLS / exam-engine tests
```

## Notes & known limits
- Material uploads go **straight from the browser to Supabase Storage** (max 25 MB). This avoids Vercel's ~4.5 MB request-body limit; storage RLS still checks the teacher's subject.
- Expired attempts that a student never reopens are finalised the next time the student or a teacher loads a dashboard, results or admin page. For exact close-out you can schedule `select public.close_expired_attempts();` with **pg_cron** (run it as an admin user or adapt the function).
- Editing a question doesn't re-grade attempts already submitted.
- Account deletion needs the Supabase dashboard (Auth → Users); deleting the auth user cascades to all of that user's data.
- Replace the placeholder support email (`lib/constants.ts`) and the social links (`components/site/footer.tsx`), and have the privacy and terms pages reviewed before launch.
