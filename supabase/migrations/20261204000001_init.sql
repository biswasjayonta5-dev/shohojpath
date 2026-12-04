-- =====================================================================
-- সহজপাঠ (ShohojPath) — initial schema
-- Tables, constraints, indexes, Row Level Security, and the exam engine.
-- Run in Supabase SQL editor or with `supabase db push`.
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. Roles & profiles
-- ---------------------------------------------------------------------
create table public.roles (
  id text primary key check (id in ('student', 'teacher', 'admin')),
  name_bn text not null,
  description text
);

insert into public.roles (id, name_bn, description) values
  ('student', 'শিক্ষার্থী', 'Can study, take exams and see own results'),
  ('teacher', 'শিক্ষক', 'Can manage content and exams for assigned subjects'),
  ('admin', 'অ্যাডমিন', 'Full access to the platform');

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text not null default '' check (char_length(full_name) <= 120),
  display_name text check (char_length(display_name) <= 40),
  email text,
  phone text unique check (phone is null or phone ~ '^01[3-9][0-9]{8}$'),
  school_name text check (char_length(school_name) <= 160),
  student_group text check (student_group in ('science', 'humanities', 'business')),
  role text not null default 'student' references public.roles (id),
  show_on_leaderboard boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index profiles_role_idx on public.profiles (role);

-- Helper functions (security definer so they can be used inside RLS
-- policies without recursive policy evaluation).
create or replace function public.my_role()
returns text language sql stable security definer set search_path = public as $$
  select role from public.profiles where id = auth.uid()
$$;

create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select coalesce((select role = 'admin' from public.profiles where id = auth.uid()), false)
$$;

create or replace function public.is_staff()
returns boolean language sql stable security definer set search_path = public as $$
  select coalesce((select role in ('admin', 'teacher') from public.profiles where id = auth.uid()), false)
$$;

-- New auth user → profile row. Role is ALWAYS student; never trust metadata.
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  v_phone text := nullif(trim(new.raw_user_meta_data ->> 'phone'), '');
begin
  insert into public.profiles (id, full_name, email, phone, school_name, display_name)
  values (
    new.id,
    coalesce(left(new.raw_user_meta_data ->> 'full_name', 120), ''),
    new.email,
    v_phone,
    left(new.raw_user_meta_data ->> 'school_name', 160),
    left(split_part(coalesce(new.raw_user_meta_data ->> 'full_name', ''), ' ', 1), 40)
  );
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Guard sensitive profile columns.
create or replace function public.guard_profile_update()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  new.updated_at := now();
  new.email := old.email;          -- email changes go through Supabase Auth
  if new.role is distinct from old.role then
    -- auth.uid() is null for SQL editor / service role (initial admin setup).
    if auth.uid() is not null then
      if not public.is_admin() then
        raise exception 'ROLE_CHANGE_FORBIDDEN';
      end if;
      if old.id = auth.uid() then
        raise exception 'CANNOT_CHANGE_OWN_ROLE';
      end if;
    end if;
  end if;
  return new;
end;
$$;

create trigger profiles_guard
  before update on public.profiles
  for each row execute function public.guard_profile_update();

-- ---------------------------------------------------------------------
-- 2. Academic content
-- ---------------------------------------------------------------------
create table public.subjects (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 120),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  code text,
  description text,
  student_group text not null default 'common'
    check (student_group in ('common', 'science', 'humanities', 'business', 'optional')),
  icon text not null default 'book',
  sort_order int not null default 0,
  is_published boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index subjects_sort_idx on public.subjects (sort_order, name);

-- Teachers manage only the subjects an admin assigns to them.
create table public.teacher_subjects (
  teacher_id uuid not null references public.profiles (id) on delete cascade,
  subject_id uuid not null references public.subjects (id) on delete cascade,
  primary key (teacher_id, subject_id)
);
create index teacher_subjects_subject_idx on public.teacher_subjects (subject_id);

create or replace function public.can_manage_subject(p_subject_id uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select public.is_admin() or (
    p_subject_id is not null
    and public.my_role() = 'teacher'
    and exists (select 1 from public.teacher_subjects
                where teacher_id = auth.uid() and subject_id = p_subject_id)
  )
$$;

create table public.chapters (
  id uuid primary key default gen_random_uuid(),
  subject_id uuid not null references public.subjects (id) on delete cascade,
  chapter_number int not null check (chapter_number between 0 and 999),
  title text not null check (char_length(title) between 1 and 200),
  summary text,
  objectives text,           -- one objective per line
  is_published boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (subject_id, chapter_number)
);
create index chapters_subject_idx on public.chapters (subject_id, chapter_number);

create table public.chapter_sections (
  id uuid primary key default gen_random_uuid(),
  chapter_id uuid not null references public.chapters (id) on delete cascade,
  kind text not null check (kind in ('explanation', 'concept', 'example', 'short_question', 'creative_question')),
  title text not null check (char_length(title) between 1 and 200),
  body text not null default '',
  sort_order int not null default 0,
  created_at timestamptz not null default now()
);
create index chapter_sections_chapter_idx on public.chapter_sections (chapter_id, kind, sort_order);

create table public.study_materials (
  id uuid primary key default gen_random_uuid(),
  subject_id uuid not null references public.subjects (id) on delete cascade,
  chapter_id uuid references public.chapters (id) on delete set null,
  title text not null check (char_length(title) between 1 and 200),
  description text,
  file_path text not null unique,
  file_name text not null,
  mime_type text not null check (mime_type in (
    'application/pdf', 'image/png', 'image/jpeg', 'image/webp',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/vnd.openxmlformats-officedocument.presentationml.presentation')),
  file_size bigint not null check (file_size > 0 and file_size <= 26214400),
  is_important boolean not null default false,
  is_published boolean not null default true,
  uploaded_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now()
);
create index study_materials_subject_idx on public.study_materials (subject_id, chapter_id);
create index study_materials_created_idx on public.study_materials (created_at desc);

create table public.material_bookmarks (
  user_id uuid not null references public.profiles (id) on delete cascade,
  material_id uuid not null references public.study_materials (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, material_id)
);

create table public.material_views (
  user_id uuid not null references public.profiles (id) on delete cascade,
  material_id uuid not null references public.study_materials (id) on delete cascade,
  viewed_at timestamptz not null default now(),
  primary key (user_id, material_id)
);
create index material_views_recent_idx on public.material_views (user_id, viewed_at desc);

create table public.student_progress (
  user_id uuid not null references public.profiles (id) on delete cascade,
  chapter_id uuid not null references public.chapters (id) on delete cascade,
  status text not null default 'in_progress' check (status in ('in_progress', 'completed')),
  updated_at timestamptz not null default now(),
  primary key (user_id, chapter_id)
);

-- ---------------------------------------------------------------------
-- 3. Question bank
-- ---------------------------------------------------------------------
create table public.question_banks (
  id uuid primary key default gen_random_uuid(),
  subject_id uuid not null references public.subjects (id) on delete cascade,
  chapter_id uuid references public.chapters (id) on delete set null,
  title text not null check (char_length(title) between 1 and 200),
  description text,
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now()
);
create index question_banks_subject_idx on public.question_banks (subject_id);

create table public.questions (
  id uuid primary key default gen_random_uuid(),
  bank_id uuid not null references public.question_banks (id) on delete cascade,
  subject_id uuid not null references public.subjects (id) on delete cascade,
  chapter_id uuid references public.chapters (id) on delete set null,
  type text not null check (type in ('mcq_single', 'mcq_multi', 'short', 'descriptive')),
  body text not null check (char_length(body) between 1 and 10000),
  options jsonb not null default '[]'::jsonb,          -- [{ "id": "a", "text": "..." }]
  correct_options jsonb not null default '[]'::jsonb,  -- ["a"]   (never sent to students before submit)
  model_answer text,
  explanation text,
  topic text check (char_length(topic) <= 120),
  difficulty text not null default 'medium' check (difficulty in ('easy', 'medium', 'hard')),
  default_marks numeric(6,2) not null default 1 check (default_marks > 0),
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint questions_options_array check (jsonb_typeof(options) = 'array' and jsonb_typeof(correct_options) = 'array'),
  constraint questions_mcq_shape check (
    type not in ('mcq_single', 'mcq_multi')
    or (jsonb_array_length(options) between 2 and 8 and jsonb_array_length(correct_options) >= 1)
  ),
  constraint questions_single_one_answer check (type <> 'mcq_single' or jsonb_array_length(correct_options) = 1)
);
create index questions_bank_idx on public.questions (bank_id);
create index questions_subject_idx on public.questions (subject_id, chapter_id);

-- Keep subject in sync with the bank and verify correct options exist.
create or replace function public.questions_before_write()
returns trigger language plpgsql set search_path = public as $$
declare v_missing int;
begin
  select subject_id into new.subject_id from public.question_banks where id = new.bank_id;
  new.updated_at := now();
  if new.type in ('mcq_single', 'mcq_multi') then
    select count(*) into v_missing
    from jsonb_array_elements_text(new.correct_options) c
    where not exists (select 1 from jsonb_array_elements(new.options) o where o ->> 'id' = c);
    if v_missing > 0 then
      raise exception 'CORRECT_OPTION_NOT_IN_OPTIONS';
    end if;
  else
    new.options := '[]'::jsonb;
    new.correct_options := '[]'::jsonb;
  end if;
  return new;
end;
$$;

create trigger questions_before_write
  before insert or update on public.questions
  for each row execute function public.questions_before_write();

-- ---------------------------------------------------------------------
-- 4. Exams
-- ---------------------------------------------------------------------
create table public.exams (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(title) between 1 and 200),
  description text,
  instructions text,
  category text not null check (category in ('chapter', 'subject', 'model_test', 'weekly', 'practice', 'mock_ssc')),
  subject_id uuid references public.subjects (id) on delete set null,
  chapter_id uuid references public.chapters (id) on delete set null,
  duration_minutes int not null check (duration_minutes between 1 and 600),
  negative_marking numeric(6,2) not null default 0 check (negative_marking >= 0),  -- marks deducted per wrong MCQ
  pass_percentage numeric(5,2) not null default 33 check (pass_percentage between 0 and 100),
  starts_at timestamptz,
  ends_at timestamptz,
  max_attempts int not null default 1 check (max_attempts between 1 and 100),
  answer_visibility text not null default 'immediate' check (answer_visibility in ('immediate', 'after_end', 'never')),
  auto_publish_results boolean not null default true,
  results_published boolean not null default false,
  shuffle_questions boolean not null default false,
  is_published boolean not null default false,
  question_count int not null default 0,
  total_marks numeric(8,2) not null default 0,
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint exams_window check (ends_at is null or starts_at is null or ends_at > starts_at)
);
create index exams_published_idx on public.exams (is_published, starts_at);
create index exams_subject_idx on public.exams (subject_id);

create or replace function public.can_manage_exam(p_exam_id uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select public.is_admin() or exists (
    select 1 from public.exams e where e.id = p_exam_id and e.subject_id is not null
      and public.can_manage_subject(e.subject_id))
$$;

create table public.exam_questions (
  exam_id uuid not null references public.exams (id) on delete cascade,
  question_id uuid not null references public.questions (id) on delete cascade,
  marks numeric(6,2) not null default 1 check (marks > 0),
  sort_order int not null default 0,
  primary key (exam_id, question_id)
);
create index exam_questions_question_idx on public.exam_questions (question_id);

create or replace function public.refresh_exam_totals()
returns trigger language plpgsql security definer set search_path = public as $$
declare v_exam uuid := coalesce(new.exam_id, old.exam_id);
begin
  update public.exams e set
    question_count = (select count(*) from public.exam_questions where exam_id = v_exam),
    total_marks = coalesce((select sum(marks) from public.exam_questions where exam_id = v_exam), 0),
    updated_at = now()
  where e.id = v_exam;
  return null;
end;
$$;

create trigger exam_questions_totals
  after insert or update or delete on public.exam_questions
  for each row execute function public.refresh_exam_totals();

create table public.exam_attempts (
  id uuid primary key default gen_random_uuid(),
  exam_id uuid not null references public.exams (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  attempt_no int not null default 1,
  status text not null default 'in_progress' check (status in ('in_progress', 'submitted', 'graded')),
  question_order uuid[] not null default '{}',
  started_at timestamptz not null default now(),
  deadline timestamptz not null,
  submitted_at timestamptz,
  auto_submitted boolean not null default false,
  time_spent_seconds int,
  unique (exam_id, user_id, attempt_no)
);
create unique index exam_attempts_one_open on public.exam_attempts (exam_id, user_id) where status = 'in_progress';
create index exam_attempts_user_idx on public.exam_attempts (user_id, started_at desc);
create index exam_attempts_open_deadline_idx on public.exam_attempts (deadline) where status = 'in_progress';

create table public.student_answers (
  attempt_id uuid not null references public.exam_attempts (id) on delete cascade,
  question_id uuid not null references public.questions (id) on delete cascade,
  selected_options jsonb not null default '[]'::jsonb check (jsonb_typeof(selected_options) = 'array'),
  text_answer text check (char_length(text_answer) <= 10000),
  marked_for_review boolean not null default false,
  is_correct boolean,
  marks_awarded numeric(6,2),
  needs_review boolean not null default false,
  feedback text,
  reviewed_by uuid references public.profiles (id) on delete set null,
  reviewed_at timestamptz,
  updated_at timestamptz not null default now(),
  primary key (attempt_id, question_id)
);
create index student_answers_review_idx on public.student_answers (needs_review) where needs_review;

create table public.results (
  id uuid primary key default gen_random_uuid(),
  attempt_id uuid not null unique references public.exam_attempts (id) on delete cascade,
  exam_id uuid not null references public.exams (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  total_marks numeric(8,2) not null,
  obtained_marks numeric(8,2) not null,
  percentage numeric(5,2) not null,
  correct_count int not null default 0,
  incorrect_count int not null default 0,
  unanswered_count int not null default 0,
  pending_review_count int not null default 0,
  time_spent_seconds int,
  is_final boolean not null default false,
  is_published boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index results_user_idx on public.results (user_id, created_at desc);
create index results_exam_idx on public.results (exam_id);
create index results_leaderboard_idx on public.results (created_at) where is_published and is_final;

-- ---------------------------------------------------------------------
-- 5. Announcements, settings, testimonials, rate limits
-- ---------------------------------------------------------------------
create table public.announcements (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(title) between 1 and 200),
  body text not null default '',
  is_pinned boolean not null default false,
  is_published boolean not null default true,
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now()
);
create index announcements_recent_idx on public.announcements (is_published, is_pinned desc, created_at desc);

create table public.site_settings (
  key text primary key,
  value jsonb not null,
  updated_at timestamptz not null default now()
);
insert into public.site_settings (key, value) values ('leaderboard_enabled', 'true'::jsonb);

create table public.testimonials (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references public.profiles (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 80),
  school_name text check (char_length(school_name) <= 160),
  body text not null check (char_length(body) between 10 and 600),
  is_approved boolean not null default false,
  created_at timestamptz not null default now()
);

create table public.rate_limits (
  key text primary key,
  window_start timestamptz not null default now(),
  hits int not null default 0
);

-- Returns true if the action is allowed. Only callable with the service role.
create or replace function public.check_rate_limit(p_key text, p_max int, p_window_seconds int)
returns boolean language plpgsql security definer set search_path = public as $$
declare v_hits int;
begin
  insert into public.rate_limits as r (key, window_start, hits) values (p_key, now(), 1)
  on conflict (key) do update set
    hits = case when r.window_start < now() - make_interval(secs => p_window_seconds) then 1 else r.hits + 1 end,
    window_start = case when r.window_start < now() - make_interval(secs => p_window_seconds) then now() else r.window_start end
  returning hits into v_hits;
  return v_hits <= p_max;
end;
$$;

-- ---------------------------------------------------------------------
-- 6. Exam engine (all grading & timing enforced in the database)
-- ---------------------------------------------------------------------

-- Internal: grade an attempt and write the result. Not exposed to clients.
create or replace function public.finalize_attempt(p_attempt_id uuid, p_auto boolean default false)
returns void language plpgsql security definer set search_path = public as $$
declare
  v_att public.exam_attempts;
  v_exam public.exams;
  v_total numeric := 0;
  v_obtained numeric := 0;
  v_correct int := 0;
  v_incorrect int := 0;
  v_unanswered int := 0;
  v_pending int := 0;
  r record;
  v_answered boolean;
  v_is_correct boolean;
  v_marks numeric;
  v_spent int;
  v_final boolean;
begin
  select * into v_att from public.exam_attempts where id = p_attempt_id for update;
  if not found or v_att.status <> 'in_progress' then
    return;
  end if;
  select * into v_exam from public.exams where id = v_att.exam_id;

  for r in
    select eq.question_id, eq.marks, q.type, q.correct_options,
           a.selected_options, a.text_answer
    from public.exam_questions eq
    join public.questions q on q.id = eq.question_id
    left join public.student_answers a on a.attempt_id = p_attempt_id and a.question_id = eq.question_id
    where eq.exam_id = v_att.exam_id
  loop
    v_total := v_total + r.marks;
    if r.type in ('mcq_single', 'mcq_multi') then
      v_answered := r.selected_options is not null and jsonb_array_length(r.selected_options) > 0;
      if not v_answered then
        v_unanswered := v_unanswered + 1;
        v_is_correct := null;
        v_marks := 0;
      else
        v_is_correct := (
          select coalesce(array_agg(x order by x), '{}') from jsonb_array_elements_text(r.selected_options) x
        ) = (
          select coalesce(array_agg(y order by y), '{}') from jsonb_array_elements_text(r.correct_options) y
        );
        if v_is_correct then
          v_correct := v_correct + 1;
          v_marks := r.marks;
        else
          v_incorrect := v_incorrect + 1;
          v_marks := -least(v_exam.negative_marking, r.marks);
        end if;
      end if;
      v_obtained := v_obtained + v_marks;
      insert into public.student_answers (attempt_id, question_id, is_correct, marks_awarded, needs_review)
      values (p_attempt_id, r.question_id, v_is_correct, v_marks, false)
      on conflict (attempt_id, question_id) do update
        set is_correct = excluded.is_correct, marks_awarded = excluded.marks_awarded, needs_review = false;
    else
      v_answered := r.text_answer is not null and length(trim(r.text_answer)) > 0;
      if not v_answered then
        v_unanswered := v_unanswered + 1;
        insert into public.student_answers (attempt_id, question_id, marks_awarded, needs_review)
        values (p_attempt_id, r.question_id, 0, false)
        on conflict (attempt_id, question_id) do update set marks_awarded = 0, needs_review = false;
      else
        v_pending := v_pending + 1;
        update public.student_answers set needs_review = true, marks_awarded = null
        where attempt_id = p_attempt_id and question_id = r.question_id;
      end if;
    end if;
  end loop;

  v_spent := greatest(0, extract(epoch from (least(now(), v_att.deadline) - v_att.started_at))::int);
  v_final := v_pending = 0;
  v_obtained := greatest(v_obtained, 0);

  update public.exam_attempts set
    status = case when v_final then 'graded' else 'submitted' end,
    submitted_at = least(now(), deadline),
    auto_submitted = p_auto,
    time_spent_seconds = v_spent
  where id = p_attempt_id;

  insert into public.results (attempt_id, exam_id, user_id, total_marks, obtained_marks, percentage,
    correct_count, incorrect_count, unanswered_count, pending_review_count, time_spent_seconds, is_final, is_published)
  values (p_attempt_id, v_att.exam_id, v_att.user_id, v_total, v_obtained,
    case when v_total > 0 then round(v_obtained * 100 / v_total, 2) else 0 end,
    v_correct, v_incorrect, v_unanswered, v_pending, v_spent, v_final,
    v_final and (v_exam.auto_publish_results or v_exam.results_published));
end;
$$;

-- Close attempts whose time has run out (own attempts, or any for staff).
create or replace function public.close_expired_attempts()
returns int language plpgsql security definer set search_path = public as $$
declare r record; n int := 0;
begin
  for r in
    select id from public.exam_attempts
    where status = 'in_progress' and deadline + interval '30 seconds' < now()
      and (user_id = auth.uid() or public.is_staff())
  loop
    perform public.finalize_attempt(r.id, true);
    n := n + 1;
  end loop;
  return n;
end;
$$;

create or replace function public.start_exam(p_exam_id uuid)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  v_exam public.exams;
  v_open public.exam_attempts;
  v_done int;
  v_order uuid[];
  v_deadline timestamptz;
  v_id uuid;
begin
  if v_uid is null then raise exception 'AUTH_REQUIRED'; end if;
  select * into v_exam from public.exams where id = p_exam_id;
  if not found or not v_exam.is_published then raise exception 'EXAM_NOT_AVAILABLE'; end if;
  if v_exam.starts_at is not null and now() < v_exam.starts_at then raise exception 'EXAM_NOT_STARTED'; end if;
  if v_exam.ends_at is not null and now() >= v_exam.ends_at then raise exception 'EXAM_ENDED'; end if;
  if v_exam.question_count = 0 then raise exception 'EXAM_HAS_NO_QUESTIONS'; end if;

  -- Serialise concurrent starts for the same user/exam.
  perform pg_advisory_xact_lock(hashtext(v_uid::text || p_exam_id::text));

  select * into v_open from public.exam_attempts
  where exam_id = p_exam_id and user_id = v_uid and status = 'in_progress';
  if found then
    if now() <= v_open.deadline then
      return v_open.id;      -- resume
    end if;
    perform public.finalize_attempt(v_open.id, true);
  end if;

  select count(*) into v_done from public.exam_attempts where exam_id = p_exam_id and user_id = v_uid;
  if v_done >= v_exam.max_attempts then raise exception 'MAX_ATTEMPTS_REACHED'; end if;

  if v_exam.shuffle_questions then
    select array_agg(question_id order by random()) into v_order from public.exam_questions where exam_id = p_exam_id;
  else
    select array_agg(question_id order by sort_order, question_id) into v_order from public.exam_questions where exam_id = p_exam_id;
  end if;

  v_deadline := now() + make_interval(mins => v_exam.duration_minutes);
  if v_exam.ends_at is not null and v_exam.ends_at < v_deadline then
    v_deadline := v_exam.ends_at;
  end if;

  insert into public.exam_attempts (exam_id, user_id, attempt_no, question_order, deadline)
  values (p_exam_id, v_uid, v_done + 1, v_order, v_deadline)
  returning id into v_id;
  return v_id;
end;
$$;

-- Questions for an open attempt — WITHOUT answer keys.
create or replace function public.get_attempt_questions(p_attempt_id uuid)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_att public.exam_attempts;
  v_exam public.exams;
begin
  select * into v_att from public.exam_attempts where id = p_attempt_id and user_id = auth.uid();
  if not found then raise exception 'ATTEMPT_NOT_FOUND'; end if;
  if v_att.status = 'in_progress' and now() > v_att.deadline + interval '30 seconds' then
    perform public.finalize_attempt(p_attempt_id, true);
    select * into v_att from public.exam_attempts where id = p_attempt_id;
  end if;
  if v_att.status <> 'in_progress' then
    return jsonb_build_object('status', v_att.status);
  end if;
  select * into v_exam from public.exams where id = v_att.exam_id;

  return jsonb_build_object(
    'status', 'in_progress',
    'attempt_id', v_att.id,
    'server_now', now(),
    'deadline', v_att.deadline,
    'exam', jsonb_build_object('id', v_exam.id, 'title', v_exam.title, 'instructions', v_exam.instructions,
      'total_marks', v_exam.total_marks, 'duration_minutes', v_exam.duration_minutes,
      'negative_marking', v_exam.negative_marking),
    'questions', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', q.id, 'type', q.type, 'body', q.body, 'marks', eq.marks,
        'options', (select coalesce(jsonb_agg(jsonb_build_object('id', o ->> 'id', 'text', o ->> 'text')), '[]'::jsonb)
                    from jsonb_array_elements(q.options) o),
        'answer', case when a.question_id is null then null else jsonb_build_object(
          'selected', a.selected_options, 'text', a.text_answer, 'marked', a.marked_for_review) end
      ) order by ord.n)
      from unnest(v_att.question_order) with ordinality as ord(qid, n)
      join public.questions q on q.id = ord.qid
      join public.exam_questions eq on eq.exam_id = v_att.exam_id and eq.question_id = q.id
      left join public.student_answers a on a.attempt_id = v_att.id and a.question_id = q.id
    ), '[]'::jsonb)
  );
end;
$$;

-- Autosave one answer (server enforces deadline with 30s network grace).
create or replace function public.save_answer(
  p_attempt_id uuid, p_question_id uuid, p_selected jsonb default '[]'::jsonb,
  p_text text default null, p_marked boolean default false)
returns boolean language plpgsql security definer set search_path = public as $$
declare v_att public.exam_attempts;
begin
  select * into v_att from public.exam_attempts where id = p_attempt_id and user_id = auth.uid();
  if not found then raise exception 'ATTEMPT_NOT_FOUND'; end if;
  if v_att.status <> 'in_progress' then raise exception 'ATTEMPT_CLOSED'; end if;
  if now() > v_att.deadline + interval '30 seconds' then raise exception 'TIME_UP'; end if;
  if not (p_question_id = any (v_att.question_order)) then raise exception 'QUESTION_NOT_IN_EXAM'; end if;
  if p_selected is null or jsonb_typeof(p_selected) <> 'array' or jsonb_array_length(p_selected) > 8 then
    raise exception 'INVALID_SELECTION';
  end if;
  if p_text is not null and char_length(p_text) > 10000 then raise exception 'ANSWER_TOO_LONG'; end if;

  insert into public.student_answers (attempt_id, question_id, selected_options, text_answer, marked_for_review, updated_at)
  values (p_attempt_id, p_question_id, p_selected, p_text, coalesce(p_marked, false), now())
  on conflict (attempt_id, question_id) do update set
    selected_options = excluded.selected_options,
    text_answer = excluded.text_answer,
    marked_for_review = excluded.marked_for_review,
    updated_at = now();
  return true;
end;
$$;

-- Submit (idempotent — a second call never creates a second result).
-- p_answers: [{ "question_id": "...", "selected": ["a"], "text": "...", "marked": false }]
create or replace function public.submit_exam(p_attempt_id uuid, p_answers jsonb default null)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_att public.exam_attempts;
  a jsonb;
begin
  select * into v_att from public.exam_attempts where id = p_attempt_id and user_id = auth.uid() for update;
  if not found then raise exception 'ATTEMPT_NOT_FOUND'; end if;

  if v_att.status = 'in_progress' then
    if p_answers is not null and jsonb_typeof(p_answers) = 'array'
       and now() <= v_att.deadline + interval '30 seconds' then
      for a in select * from jsonb_array_elements(p_answers) loop
        if (a ->> 'question_id')::uuid = any (v_att.question_order) then
          insert into public.student_answers (attempt_id, question_id, selected_options, text_answer, marked_for_review)
          values (p_attempt_id, (a ->> 'question_id')::uuid,
                  case when jsonb_typeof(a -> 'selected') = 'array' then a -> 'selected' else '[]'::jsonb end,
                  left(a ->> 'text', 10000), coalesce((a ->> 'marked')::boolean, false))
          on conflict (attempt_id, question_id) do update set
            selected_options = excluded.selected_options,
            text_answer = excluded.text_answer,
            marked_for_review = excluded.marked_for_review,
            updated_at = now();
        end if;
      end loop;
    end if;
    perform public.finalize_attempt(p_attempt_id, now() > v_att.deadline);
  end if;

  select * into v_att from public.exam_attempts where id = p_attempt_id;
  return jsonb_build_object('attempt_id', v_att.id, 'status', v_att.status);
end;
$$;

-- Full review of a submitted attempt. Keys shown according to exam settings.
create or replace function public.get_attempt_review(p_attempt_id uuid)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_att public.exam_attempts;
  v_exam public.exams;
  v_res public.results;
  v_staff boolean;
  v_show_keys boolean;
begin
  select * into v_att from public.exam_attempts where id = p_attempt_id;
  if not found then raise exception 'ATTEMPT_NOT_FOUND'; end if;
  v_staff := public.can_manage_exam(v_att.exam_id);
  if v_att.user_id <> coalesce(auth.uid(), '00000000-0000-0000-0000-000000000000'::uuid) and not v_staff then
    raise exception 'ATTEMPT_NOT_FOUND';
  end if;
  if v_att.status = 'in_progress' then
    return jsonb_build_object('status', 'in_progress');
  end if;
  select * into v_exam from public.exams where id = v_att.exam_id;
  select * into v_res from public.results where attempt_id = p_attempt_id;

  if not v_staff and (v_res.id is null or not v_res.is_published) then
    return jsonb_build_object('status', v_att.status, 'published', false,
      'exam', jsonb_build_object('id', v_exam.id, 'title', v_exam.title),
      'pending_review', coalesce(v_res.pending_review_count, 0), 'submitted_at', v_att.submitted_at);
  end if;

  v_show_keys := v_staff or v_exam.answer_visibility = 'immediate'
    or (v_exam.answer_visibility = 'after_end' and (v_exam.ends_at is null or now() >= v_exam.ends_at));

  return jsonb_build_object(
    'status', v_att.status,
    'published', true,
    'show_keys', v_show_keys,
    'exam', jsonb_build_object('id', v_exam.id, 'title', v_exam.title, 'category', v_exam.category,
      'subject_id', v_exam.subject_id, 'pass_percentage', v_exam.pass_percentage,
      'negative_marking', v_exam.negative_marking, 'duration_minutes', v_exam.duration_minutes,
      'answer_visibility', v_exam.answer_visibility, 'ends_at', v_exam.ends_at),
    'attempt', jsonb_build_object('started_at', v_att.started_at, 'submitted_at', v_att.submitted_at,
      'auto_submitted', v_att.auto_submitted, 'attempt_no', v_att.attempt_no),
    'result', to_jsonb(v_res) - 'user_id',
    'questions', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', q.id, 'type', q.type, 'body', q.body, 'marks', eq.marks, 'topic', q.topic,
        'chapter_id', q.chapter_id, 'chapter_title', c.title, 'chapter_number', c.chapter_number,
        'subject_name', s.name, 'subject_slug', s.slug,
        'options', (select coalesce(jsonb_agg(jsonb_build_object('id', o ->> 'id', 'text', o ->> 'text')), '[]'::jsonb)
                    from jsonb_array_elements(q.options) o),
        'selected', coalesce(a.selected_options, '[]'::jsonb),
        'text_answer', a.text_answer,
        'is_correct', a.is_correct,
        'marks_awarded', a.marks_awarded,
        'needs_review', coalesce(a.needs_review, false),
        'feedback', a.feedback,
        'correct_options', case when v_show_keys then q.correct_options else null end,
        'explanation', case when v_show_keys then q.explanation else null end,
        'model_answer', case when v_show_keys then q.model_answer else null end
      ) order by ord.n)
      from unnest(v_att.question_order) with ordinality as ord(qid, n)
      join public.questions q on q.id = ord.qid
      join public.exam_questions eq on eq.exam_id = v_att.exam_id and eq.question_id = q.id
      left join public.chapters c on c.id = q.chapter_id
      left join public.subjects s on s.id = q.subject_id
      left join public.student_answers a on a.attempt_id = v_att.id and a.question_id = q.id
    ), '[]'::jsonb)
  );
end;
$$;

-- Recalculate a result after teacher review.
create or replace function public.recalculate_result(p_attempt_id uuid)
returns void language plpgsql security definer set search_path = public as $$
declare
  v_att public.exam_attempts;
  v_exam public.exams;
  v_pending int;
  v_obtained numeric;
  v_total numeric;
begin
  select * into v_att from public.exam_attempts where id = p_attempt_id;
  select * into v_exam from public.exams where id = v_att.exam_id;
  select count(*) filter (where needs_review), coalesce(sum(marks_awarded), 0)
    into v_pending, v_obtained
  from public.student_answers where attempt_id = p_attempt_id;
  select total_marks into v_total from public.results where attempt_id = p_attempt_id;
  v_obtained := greatest(v_obtained, 0);

  update public.results set
    obtained_marks = v_obtained,
    percentage = case when v_total > 0 then round(v_obtained * 100 / v_total, 2) else 0 end,
    pending_review_count = v_pending,
    is_final = v_pending = 0,
    is_published = (v_pending = 0) and (v_exam.auto_publish_results or v_exam.results_published),
    updated_at = now()
  where attempt_id = p_attempt_id;

  update public.exam_attempts set status = case when v_pending = 0 then 'graded' else 'submitted' end
  where id = p_attempt_id;
end;
$$;

create or replace function public.review_answer(p_attempt_id uuid, p_question_id uuid, p_marks numeric, p_feedback text default null)
returns void language plpgsql security definer set search_path = public as $$
declare
  v_att public.exam_attempts;
  v_max numeric;
begin
  select * into v_att from public.exam_attempts where id = p_attempt_id;
  if not found or not public.can_manage_exam(v_att.exam_id) then raise exception 'FORBIDDEN'; end if;
  if v_att.status = 'in_progress' then raise exception 'ATTEMPT_NOT_SUBMITTED'; end if;
  select marks into v_max from public.exam_questions where exam_id = v_att.exam_id and question_id = p_question_id;
  if v_max is null then raise exception 'QUESTION_NOT_IN_EXAM'; end if;
  if p_marks is null or p_marks < 0 or p_marks > v_max then raise exception 'INVALID_MARKS'; end if;

  update public.student_answers set
    marks_awarded = p_marks, needs_review = false, feedback = left(p_feedback, 2000),
    reviewed_by = auth.uid(), reviewed_at = now(),
    is_correct = case when p_marks = v_max then true when p_marks = 0 then false else null end
  where attempt_id = p_attempt_id and question_id = p_question_id;
  if not found then raise exception 'ANSWER_NOT_FOUND'; end if;

  perform public.recalculate_result(p_attempt_id);
end;
$$;

create or replace function public.set_exam_results_published(p_exam_id uuid, p_published boolean)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.can_manage_exam(p_exam_id) then raise exception 'FORBIDDEN'; end if;
  update public.exams set results_published = p_published, updated_at = now() where id = p_exam_id;
  update public.results set is_published = p_published and is_final, updated_at = now() where exam_id = p_exam_id;
end;
$$;

-- ---------------------------------------------------------------------
-- 7. Analytics & public stats
-- ---------------------------------------------------------------------
create or replace function public.public_stats()
returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'students', (select count(*) from public.profiles where role = 'student'),
    'subjects', (select count(*) from public.subjects where is_published),
    'questions', (select count(*) from public.questions),
    'exams_completed', (select count(*) from public.exam_attempts where status <> 'in_progress')
  )
$$;

-- Topic / chapter accuracy for the calling student (published results only).
create or replace function public.my_topic_performance()
returns table (subject_id uuid, subject_name text, chapter_id uuid, chapter_number int, chapter_title text,
               topic text, attempted bigint, correct bigint, accuracy numeric)
language sql stable security definer set search_path = public as $$
  select s.id, s.name, c.id, c.chapter_number, c.title, coalesce(q.topic, ''),
         count(*) filter (where a.is_correct is not null),
         count(*) filter (where a.is_correct),
         case when count(*) filter (where a.is_correct is not null) = 0 then null
              else round(100.0 * count(*) filter (where a.is_correct) / count(*) filter (where a.is_correct is not null), 1) end
  from public.results r
  join public.student_answers a on a.attempt_id = r.attempt_id
  join public.questions q on q.id = a.question_id
  join public.subjects s on s.id = q.subject_id
  left join public.chapters c on c.id = q.chapter_id
  where r.user_id = auth.uid() and r.is_published and q.type in ('mcq_single', 'mcq_multi')
  group by s.id, s.name, c.id, c.chapter_number, c.title, coalesce(q.topic, '')
$$;

create or replace function public.get_leaderboard(p_period text default 'weekly', p_limit int default 50)
returns table (rank bigint, display_name text, school_name text, points numeric, exams bigint, is_me boolean)
language plpgsql stable security definer set search_path = public as $$
declare v_since timestamptz;
begin
  if not public.is_staff() and coalesce((select value::text from public.site_settings where key = 'leaderboard_enabled'), 'true') <> 'true' then
    raise exception 'LEADERBOARD_DISABLED';
  end if;
  v_since := case p_period
    when 'weekly' then now() - interval '7 days'
    when 'monthly' then now() - interval '30 days'
    else '-infinity'::timestamptz end;
  return query
  with scores as (
    select r.user_id, sum(r.obtained_marks) as pts, count(*) as n
    from public.results r
    where r.is_published and r.is_final and r.created_at >= v_since
    group by r.user_id
  ), ranked as (
    select dense_rank() over (order by sc.pts desc) as rk, sc.user_id, sc.pts, sc.n
    from scores sc join public.profiles p on p.id = sc.user_id
    where p.show_on_leaderboard and p.role = 'student'
  )
  select rk.rk, coalesce(nullif(p.display_name, ''), 'শিক্ষার্থী'), p.school_name, rk.pts, rk.n, rk.user_id = auth.uid()
  from ranked rk join public.profiles p on p.id = rk.user_id
  where rk.rk <= greatest(1, least(p_limit, 200)) or rk.user_id = auth.uid()
  order by rk.rk, p.display_name;
end;
$$;

create or replace function public.admin_overview()
returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_staff() then raise exception 'FORBIDDEN'; end if;
  return jsonb_build_object(
    'students', (select count(*) from public.profiles where role = 'student'),
    'active_students', (select count(distinct u) from (
        select user_id u from public.exam_attempts where started_at > now() - interval '7 days'
        union select user_id from public.material_views where viewed_at > now() - interval '7 days') t),
    'subjects', (select count(*) from public.subjects),
    'chapters', (select count(*) from public.chapters),
    'materials', (select count(*) from public.study_materials),
    'exams', (select count(*) from public.exams),
    'questions', (select count(*) from public.questions),
    'pending_reviews', (select count(*) from public.student_answers where needs_review)
  );
end;
$$;

-- ---------------------------------------------------------------------
-- 8. Row Level Security
-- ---------------------------------------------------------------------
alter table public.roles enable row level security;
alter table public.profiles enable row level security;
alter table public.subjects enable row level security;
alter table public.teacher_subjects enable row level security;
alter table public.chapters enable row level security;
alter table public.chapter_sections enable row level security;
alter table public.study_materials enable row level security;
alter table public.material_bookmarks enable row level security;
alter table public.material_views enable row level security;
alter table public.student_progress enable row level security;
alter table public.question_banks enable row level security;
alter table public.questions enable row level security;
alter table public.exams enable row level security;
alter table public.exam_questions enable row level security;
alter table public.exam_attempts enable row level security;
alter table public.student_answers enable row level security;
alter table public.results enable row level security;
alter table public.announcements enable row level security;
alter table public.site_settings enable row level security;
alter table public.testimonials enable row level security;
alter table public.rate_limits enable row level security;   -- no policies: service role only

create policy roles_read on public.roles for select using (true);

create policy profiles_select on public.profiles for select using (id = auth.uid() or public.is_staff());
create policy profiles_update_self on public.profiles for update using (id = auth.uid()) with check (id = auth.uid());
create policy profiles_update_admin on public.profiles for update using (public.is_admin()) with check (public.is_admin());

create policy subjects_read on public.subjects for select using (is_published or public.is_staff());
create policy subjects_insert on public.subjects for insert with check (public.is_admin());
create policy subjects_update on public.subjects for update using (public.can_manage_subject(id)) with check (public.can_manage_subject(id));
create policy subjects_delete on public.subjects for delete using (public.is_admin());

create policy teacher_subjects_read on public.teacher_subjects for select using (teacher_id = auth.uid() or public.is_admin());
create policy teacher_subjects_admin on public.teacher_subjects for all using (public.is_admin()) with check (public.is_admin());

create policy chapters_read on public.chapters for select using (
  (is_published and exists (select 1 from public.subjects s where s.id = subject_id and s.is_published))
  or public.is_staff());
create policy chapters_write on public.chapters for all
  using (public.can_manage_subject(subject_id)) with check (public.can_manage_subject(subject_id));

create policy sections_read on public.chapter_sections for select using (
  exists (select 1 from public.chapters c join public.subjects s on s.id = c.subject_id
          where c.id = chapter_id and ((c.is_published and s.is_published) or public.is_staff())));
create policy sections_write on public.chapter_sections for all
  using (exists (select 1 from public.chapters c where c.id = chapter_id and public.can_manage_subject(c.subject_id)))
  with check (exists (select 1 from public.chapters c where c.id = chapter_id and public.can_manage_subject(c.subject_id)));

create policy materials_read on public.study_materials for select
  using (auth.uid() is not null and (is_published or public.can_manage_subject(subject_id)));
create policy materials_write on public.study_materials for all
  using (public.can_manage_subject(subject_id)) with check (public.can_manage_subject(subject_id));

create policy bookmarks_own on public.material_bookmarks for all using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy views_own on public.material_views for all using (user_id = auth.uid()) with check (user_id = auth.uid());

create policy progress_own on public.student_progress for all using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy progress_staff_read on public.student_progress for select using (public.is_staff());

create policy banks_staff on public.question_banks for all
  using (public.can_manage_subject(subject_id)) with check (public.can_manage_subject(subject_id));
-- Students have NO access to questions: they only see them through get_attempt_questions().
create policy questions_staff on public.questions for all
  using (public.can_manage_subject(subject_id))
  with check (exists (select 1 from public.question_banks b where b.id = bank_id and public.can_manage_subject(b.subject_id)));

create policy exams_read on public.exams for select using (is_published or public.can_manage_exam(id));
create policy exams_insert on public.exams for insert
  with check (public.is_admin() or (subject_id is not null and public.can_manage_subject(subject_id)));
create policy exams_update on public.exams for update using (public.can_manage_exam(id))
  with check (public.is_admin() or (subject_id is not null and public.can_manage_subject(subject_id)));
create policy exams_delete on public.exams for delete using (public.can_manage_exam(id));

create policy exam_questions_staff on public.exam_questions for all
  using (public.can_manage_exam(exam_id))
  with check (public.can_manage_exam(exam_id)
    and exists (select 1 from public.questions q where q.id = question_id and public.can_manage_subject(q.subject_id)));

-- Attempts/answers/results: read own (or staff for managed exams). Writes only via functions above.
create policy attempts_read on public.exam_attempts for select using (user_id = auth.uid() or public.can_manage_exam(exam_id));
create policy answers_read on public.student_answers for select using (
  exists (select 1 from public.exam_attempts t where t.id = attempt_id
          and (t.user_id = auth.uid() or public.can_manage_exam(t.exam_id))));
create policy results_read on public.results for select using ((user_id = auth.uid() and is_published) or public.can_manage_exam(exam_id));

create policy announcements_read on public.announcements for select using (is_published or public.is_staff());
create policy announcements_write on public.announcements for all using (public.is_staff()) with check (public.is_staff());

create policy settings_read on public.site_settings for select using (true);
create policy settings_write on public.site_settings for all using (public.is_admin()) with check (public.is_admin());

create policy testimonials_read on public.testimonials for select using (is_approved or user_id = auth.uid() or public.is_admin());
create policy testimonials_insert on public.testimonials for insert with check (user_id = auth.uid() and not is_approved);
create policy testimonials_admin on public.testimonials for all using (public.is_admin()) with check (public.is_admin());

-- ---------------------------------------------------------------------
-- 9. Function privileges
-- ---------------------------------------------------------------------
revoke execute on all functions in schema public from public, anon, authenticated;

grant execute on function public.my_role(), public.is_admin(), public.is_staff(),
  public.can_manage_subject(uuid), public.can_manage_exam(uuid) to anon, authenticated;
grant execute on function public.public_stats() to anon, authenticated;
grant execute on function public.start_exam(uuid), public.get_attempt_questions(uuid),
  public.save_answer(uuid, uuid, jsonb, text, boolean), public.submit_exam(uuid, jsonb),
  public.get_attempt_review(uuid), public.close_expired_attempts(),
  public.my_topic_performance(), public.get_leaderboard(text, int),
  public.review_answer(uuid, uuid, numeric, text), public.set_exam_results_published(uuid, boolean),
  public.admin_overview() to authenticated;
grant execute on function public.check_rate_limit(text, int, int) to service_role;
-- finalize_attempt / recalculate_result / trigger functions stay internal.

-- ---------------------------------------------------------------------
-- 10. Storage: private bucket for study materials
-- ---------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('materials', 'materials', false, 26214400, array[
  'application/pdf', 'image/png', 'image/jpeg', 'image/webp',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation'])
on conflict (id) do nothing;

-- Path convention: <subject_id>/<random>-<filename>
create policy materials_storage_read on storage.objects for select to authenticated
  using (bucket_id = 'materials');
create policy materials_storage_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'materials' and public.can_manage_subject(((storage.foldername(name))[1])::uuid));
create policy materials_storage_update on storage.objects for update to authenticated
  using (bucket_id = 'materials' and public.can_manage_subject(((storage.foldername(name))[1])::uuid));
create policy materials_storage_delete on storage.objects for delete to authenticated
  using (bucket_id = 'materials' and public.can_manage_subject(((storage.foldername(name))[1])::uuid));
