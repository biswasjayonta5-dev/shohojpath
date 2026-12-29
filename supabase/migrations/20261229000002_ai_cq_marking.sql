-- AI marking for CQ (creative question) answers.
-- student_answers gains ai_* columns; marking is claimed/completed only by the
-- server (service role) so a student can never write their own AI marks.
-- Teacher marks (reviewed_by) always win over AI marks in the total.

alter table public.student_answers
  add column if not exists ai_status text not null default 'none'
    check (ai_status in ('none','pending','marking','done','failed','blank')),
  add column if not exists ai_marks numeric,
  add column if not exists ai_feedback text,
  add column if not exists ai_part_marks jsonb,
  add column if not exists ai_confidence numeric,
  add column if not exists ai_flagged boolean not null default false,
  add column if not exists ai_model text,
  add column if not exists ai_attempts integer not null default 0,
  add column if not exists ai_error text,
  add column if not exists ai_started_at timestamptz,
  add column if not exists ai_marked_at timestamptz;

create index if not exists student_answers_ai_status_idx
  on public.student_answers (ai_status) where ai_status in ('pending','marking','failed');

-- Backfill answers submitted before AI marking existed.
update public.student_answers a set ai_status = 'pending'
from public.questions q
where q.id = a.question_id and q.type not in ('mcq_single','mcq_multi')
  and a.needs_review and a.ai_status = 'none';

update public.student_answers a
set ai_status = 'blank', ai_marks = 0,
    ai_feedback = 'উত্তর দেওয়া হয়নি, তাই এই CQ-তে ০ নম্বর। পরের বার ক, খ, গ, ঘ — প্রতিটি অংশের উত্তর লিখে বা খাতার ছবি তুলে জমা দিও।'
from public.questions q, public.exam_attempts t
where q.id = a.question_id and t.id = a.attempt_id
  and q.type not in ('mcq_single','mcq_multi')
  and t.status <> 'in_progress'
  and not a.needs_review and a.reviewed_by is null
  and coalesce(a.marks_awarded, 0) = 0
  and coalesce(length(trim(a.text_answer)), 0) = 0
  and jsonb_array_length(coalesce(a.answer_images, '[]'::jsonb)) = 0
  and a.ai_status = 'none';

-- Claim one CQ answer for AI marking (service role only).
-- p_is_staff/p_force come from the verified server session, never the client body alone.
create or replace function public.claim_ai_marking(
  p_attempt_id uuid, p_question_id uuid, p_actor uuid,
  p_is_staff boolean default false, p_force boolean default false)
returns jsonb
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  v_att public.exam_attempts;
  v_ans public.student_answers;
  v_type text;
  v_cap int;
begin
  select * into v_att from public.exam_attempts where id = p_attempt_id;
  if not found then return jsonb_build_object('status', 'not_found'); end if;
  if v_att.status = 'in_progress' then return jsonb_build_object('status', 'not_submitted'); end if;
  if v_att.user_id <> p_actor and not p_is_staff then
    return jsonb_build_object('status', 'forbidden');
  end if;
  select type into v_type from public.questions where id = p_question_id;
  if v_type is null or v_type in ('mcq_single','mcq_multi') then
    return jsonb_build_object('status', 'not_cq');
  end if;
  select * into v_ans from public.student_answers
    where attempt_id = p_attempt_id and question_id = p_question_id for update;
  if not found then return jsonb_build_object('status', 'not_found'); end if;

  if coalesce(length(trim(v_ans.text_answer)), 0) = 0
     and jsonb_array_length(coalesce(v_ans.answer_images, '[]'::jsonb)) = 0 then
    update public.student_answers set
      ai_status = 'blank', ai_marks = 0,
      ai_feedback = 'উত্তর দেওয়া হয়নি, তাই এই CQ-তে ০ নম্বর। পরের বার ক, খ, গ, ঘ — প্রতিটি অংশের উত্তর লিখে বা খাতার ছবি তুলে জমা দিও।',
      marks_awarded = case when reviewed_by is null then 0 else marks_awarded end,
      needs_review = case when reviewed_by is null then false else needs_review end
    where attempt_id = p_attempt_id and question_id = p_question_id;
    perform public.recalculate_result(p_attempt_id);
    return jsonb_build_object('status', 'blank', 'ai_attempts', v_ans.ai_attempts);
  end if;

  if v_ans.ai_status = 'marking' and v_ans.ai_started_at > now() - interval '3 minutes'
     and not (p_is_staff and p_force) then
    return jsonb_build_object('status', 'busy', 'ai_attempts', v_ans.ai_attempts);
  end if;
  if v_ans.reviewed_by is not null and not (p_is_staff and p_force) then
    return jsonb_build_object('status', 'teacher', 'ai_attempts', v_ans.ai_attempts);
  end if;
  if v_ans.ai_status = 'done' and not (p_is_staff and p_force) then
    return jsonb_build_object('status', 'done', 'ai_attempts', v_ans.ai_attempts);
  end if;
  v_cap := case when p_is_staff and p_force then 10 else 2 end;
  if v_ans.ai_attempts >= v_cap then
    return jsonb_build_object('status', 'limit', 'ai_attempts', v_ans.ai_attempts);
  end if;

  update public.student_answers set
    ai_status = 'marking', ai_attempts = ai_attempts + 1,
    ai_started_at = now(), ai_error = null
  where attempt_id = p_attempt_id and question_id = p_question_id;
  return jsonb_build_object('status', 'claimed', 'ai_attempts', v_ans.ai_attempts + 1);
end;
$function$;

create or replace function public.complete_ai_marking(
  p_attempt_id uuid, p_question_id uuid, p_marks numeric, p_feedback text,
  p_parts jsonb, p_confidence numeric, p_model text, p_flagged boolean)
returns boolean
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  v_att public.exam_attempts;
  v_max numeric;
begin
  select * into v_att from public.exam_attempts where id = p_attempt_id;
  if not found then return false; end if;
  select marks into v_max from public.exam_questions
    where exam_id = v_att.exam_id and question_id = p_question_id;
  if v_max is null or p_marks is null or p_marks < 0 or p_marks > v_max then
    return false;
  end if;
  update public.student_answers set
    ai_status = 'done', ai_marks = p_marks,
    ai_feedback = left(p_feedback, 4000),
    ai_part_marks = p_parts,
    ai_confidence = least(1, greatest(0, coalesce(p_confidence, 0))),
    ai_flagged = coalesce(p_flagged, false),
    ai_model = left(p_model, 80), ai_error = null, ai_marked_at = now(),
    marks_awarded = case when reviewed_by is null then p_marks else marks_awarded end,
    needs_review = case when reviewed_by is null then false else needs_review end,
    is_correct = case when reviewed_by is not null then is_correct
                      when p_marks = v_max then true
                      when p_marks = 0 then false else null end
  where attempt_id = p_attempt_id and question_id = p_question_id
    and ai_status = 'marking';
  if not found then return false; end if;
  perform public.recalculate_result(p_attempt_id);
  return true;
end;
$function$;

create or replace function public.fail_ai_marking(
  p_attempt_id uuid, p_question_id uuid, p_error text)
returns boolean
language plpgsql
security definer
set search_path to 'public'
as $function$
begin
  update public.student_answers set
    ai_status = 'failed', ai_error = left(p_error, 500),
    needs_review = case when reviewed_by is null then true else needs_review end
  where attempt_id = p_attempt_id and question_id = p_question_id
    and ai_status = 'marking';
  if not found then return false; end if;
  perform public.recalculate_result(p_attempt_id);
  return true;
end;
$function$;

revoke execute on function public.claim_ai_marking(uuid, uuid, uuid, boolean, boolean) from public, anon, authenticated;
revoke execute on function public.complete_ai_marking(uuid, uuid, numeric, text, jsonb, numeric, text, boolean) from public, anon, authenticated;
revoke execute on function public.fail_ai_marking(uuid, uuid, text) from public, anon, authenticated;
grant execute on function public.claim_ai_marking(uuid, uuid, uuid, boolean, boolean) to service_role;
grant execute on function public.complete_ai_marking(uuid, uuid, numeric, text, jsonb, numeric, text, boolean) to service_role;
grant execute on function public.fail_ai_marking(uuid, uuid, text) to service_role;

-- finalize_attempt: blank CQ = 0 with feedback (no AI call); answered CQ -> ai pending.
create or replace function public.finalize_attempt(p_attempt_id uuid, p_auto boolean default false)
returns void
language plpgsql
security definer
set search_path to 'public'
as $function$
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
  if not found or v_att.status <> 'in_progress' then return; end if;
  select * into v_exam from public.exams where id = v_att.exam_id;
  for r in
    select eq.question_id, eq.marks, q.type, q.correct_options,
           a.selected_options, a.text_answer, a.answer_images
    from public.exam_questions eq
    join public.questions q on q.id = eq.question_id
    left join public.student_answers a on a.attempt_id = p_attempt_id and a.question_id = eq.question_id
    where eq.exam_id = v_att.exam_id
  loop
    v_total := v_total + r.marks;
    if r.type in ('mcq_single', 'mcq_multi') then
      v_answered := r.selected_options is not null and jsonb_array_length(r.selected_options) > 0;
      if not v_answered then
        v_unanswered := v_unanswered + 1; v_is_correct := null; v_marks := 0;
      else
        v_is_correct := (
          select coalesce(array_agg(x order by x), '{}') from jsonb_array_elements_text(r.selected_options) x
        ) = (
          select coalesce(array_agg(y order by y), '{}') from jsonb_array_elements_text(r.correct_options) y
        );
        if v_is_correct then v_correct := v_correct + 1; v_marks := r.marks;
        else v_incorrect := v_incorrect + 1; v_marks := -least(v_exam.negative_marking, r.marks);
        end if;
      end if;
      v_obtained := v_obtained + v_marks;
      insert into public.student_answers (attempt_id, question_id, is_correct, marks_awarded, needs_review)
      values (p_attempt_id, r.question_id, v_is_correct, v_marks, false)
      on conflict (attempt_id, question_id) do update
        set is_correct = excluded.is_correct, marks_awarded = excluded.marks_awarded, needs_review = false;
    else
      v_answered := (r.text_answer is not null and length(trim(r.text_answer)) > 0)
                 or (r.answer_images is not null and jsonb_array_length(r.answer_images) > 0);
      if not v_answered then
        v_unanswered := v_unanswered + 1;
        insert into public.student_answers (attempt_id, question_id, marks_awarded, needs_review, ai_status, ai_marks, ai_feedback)
        values (p_attempt_id, r.question_id, 0, false, 'blank', 0,
          'উত্তর দেওয়া হয়নি, তাই এই CQ-তে ০ নম্বর। পরের বার ক, খ, গ, ঘ — প্রতিটি অংশের উত্তর লিখে বা খাতার ছবি তুলে জমা দিও।')
        on conflict (attempt_id, question_id) do update
          set marks_awarded = 0, needs_review = false, ai_status = 'blank', ai_marks = 0,
              ai_feedback = excluded.ai_feedback;
      else
        v_pending := v_pending + 1;
        update public.student_answers
          set needs_review = true, marks_awarded = null,
              ai_status = case when ai_status = 'done' then ai_status else 'pending' end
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
    (v_exam.auto_publish_results or v_exam.results_published))
  on conflict (attempt_id) do update set
    total_marks = excluded.total_marks, obtained_marks = excluded.obtained_marks,
    percentage = excluded.percentage, correct_count = excluded.correct_count,
    incorrect_count = excluded.incorrect_count, unanswered_count = excluded.unanswered_count,
    pending_review_count = excluded.pending_review_count, time_spent_seconds = excluded.time_spent_seconds,
    is_final = excluded.is_final, is_published = excluded.is_published, updated_at = now();
end;
$function$;

-- Teacher override clears the AI flag; teacher marks win.
create or replace function public.review_answer(p_attempt_id uuid, p_question_id uuid, p_marks numeric, p_feedback text default null::text)
returns void
language plpgsql
security definer
set search_path to 'public'
as $function$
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
    reviewed_by = auth.uid(), reviewed_at = now(), ai_flagged = false,
    is_correct = case when p_marks = v_max then true when p_marks = 0 then false else null end
  where attempt_id = p_attempt_id and question_id = p_question_id;
  if not found then raise exception 'ANSWER_NOT_FOUND'; end if;

  perform public.recalculate_result(p_attempt_id);
end;
$function$;

-- get_attempt_review: expose AI marking fields.
CREATE OR REPLACE FUNCTION public.get_attempt_review(p_attempt_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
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
      'mcq_count', v_exam.mcq_count, 'cq_count', v_exam.cq_count,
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
        'answer_images', coalesce(a.answer_images, '[]'::jsonb),
        'is_correct', a.is_correct,
        'marks_awarded', a.marks_awarded,
        'needs_review', coalesce(a.needs_review, false),
        'feedback', a.feedback,
        'reviewed_by', a.reviewed_by,
        'ai_status', coalesce(a.ai_status, 'none'),
        'ai_marks', a.ai_marks,
        'ai_feedback', a.ai_feedback,
        'ai_part_marks', a.ai_part_marks,
        'ai_confidence', a.ai_confidence,
        'ai_flagged', coalesce(a.ai_flagged, false),
        'ai_attempts', coalesce(a.ai_attempts, 0),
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
$function$;
