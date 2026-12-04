// Runs the migration in an in-memory Postgres (PGlite) with minimal Supabase
// stubs, then exercises RLS and the exam engine end to end.
// Usage: npm run test:db
import { PGlite } from "@electric-sql/pglite";
import { readFileSync, readdirSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const db = new PGlite();
let failures = 0;
const ok = (cond, msg) => { console.log(`${cond ? "✓" : "✗"} ${msg}`); if (!cond) failures++; };

const STUB = `
create role anon nologin; create role authenticated nologin; create role service_role nologin bypassrls;
create schema auth; create schema storage;
create table auth.users (id uuid primary key default gen_random_uuid(), email text, raw_user_meta_data jsonb default '{}');
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
create function auth.role() returns text language sql stable as $$ select current_setting('request.jwt.claim.role', true) $$;
create table storage.buckets (id text primary key, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]);
create table storage.objects (id uuid primary key default gen_random_uuid(), bucket_id text, name text);
alter table storage.objects enable row level security;
create function storage.foldername(name text) returns text[] language sql immutable as $$ select (string_to_array(name, '/'))[1:array_length(string_to_array(name, '/'),1)-1] $$;
`;

await db.exec(STUB);
for (const f of readdirSync(join(root, "supabase/migrations")).sort()) {
  await db.exec(readFileSync(join(root, "supabase/migrations", f), "utf8"));
  console.log(`applied ${f}`);
}
await db.exec(readFileSync(join(root, "supabase/seed.sql"), "utf8"));
await db.exec(`
grant usage on schema public, storage to anon, authenticated, service_role;
grant all on all tables in schema public to anon, authenticated, service_role;
grant all on all sequences in schema public to anon, authenticated, service_role;
grant all on all tables in schema storage to anon, authenticated, service_role;
`);

// --- helpers ---------------------------------------------------------
async function as(uid, fn) {
  await db.exec(`reset role; select set_config('request.jwt.claim.sub', '${uid ?? ""}', false);`);
  await db.exec(uid ? "set role authenticated" : "set role anon");
  try { return await fn(); } finally { await db.exec("reset role; select set_config('request.jwt.claim.sub', '', false);"); }
}
const q1 = async (sql, params) => (await db.query(sql, params)).rows;
async function expectError(promise, code, msg) {
  try { await promise; ok(false, `${msg} (no error)`); }
  catch (e) { ok(String(e.message).includes(code), `${msg} → ${e.message}`); }
}

// --- users -----------------------------------------------------------
const [admin] = await q1(`insert into auth.users (email, raw_user_meta_data) values ('admin@x.test', '{"full_name":"Admin User","phone":"01711111111"}') returning id`);
const [teacher] = await q1(`insert into auth.users (email, raw_user_meta_data) values ('t@x.test', '{"full_name":"Rahim Teacher"}') returning id`);
const [s1] = await q1(`insert into auth.users (email, raw_user_meta_data) values ('s1@x.test', '{"full_name":"করিম হাসান","phone":"01812345678","school_name":"ঢাকা স্কুল"}') returning id`);
const [s2] = await q1(`insert into auth.users (email, raw_user_meta_data) values ('s2@x.test', '{"full_name":"Nadia Islam","role":"admin"}') returning id`);
const profiles = await q1(`select id, role, display_name, phone from public.profiles order by email`);
ok(profiles.length === 4 && profiles.every((p) => p.role === "student"), "signup trigger creates student profiles (metadata role ignored)");

await db.exec(`update public.profiles set role = 'admin' where id = '${admin.id}'`); // SQL-editor style bootstrap
await as(admin.id, () => db.exec(`update public.profiles set role = 'teacher' where id = '${teacher.id}'`));
ok((await q1(`select role from profiles where id = $1`, [teacher.id]))[0].role === "teacher", "admin can promote a teacher");
await expectError(as(s1.id, () => db.exec(`update public.profiles set role = 'admin' where id = '${s1.id}'`)), "ROLE_CHANGE_FORBIDDEN", "student cannot escalate own role");

const subjects = await q1(`select id, slug from subjects order by sort_order`);
ok(subjects.length === 12, "seed: 12 subjects");
const math = subjects.find((s) => s.slug === "math").id;
const physics = subjects.find((s) => s.slug === "physics").id;

// teacher assignment & content permissions
await as(admin.id, () => db.exec(`insert into teacher_subjects values ('${teacher.id}', '${math}')`));
const [ch] = await as(teacher.id, () => q1(`insert into chapters (subject_id, chapter_number, title) values ($1, 1, 'Test chapter') returning id`, [math]));
ok(!!ch.id, "teacher can add chapter to assigned subject");
await expectError(as(teacher.id, () => q1(`insert into chapters (subject_id, chapter_number, title) values ($1, 1, 'x')`, [physics])), "row-level security", "teacher blocked on unassigned subject");
await expectError(as(s1.id, () => q1(`insert into chapters (subject_id, chapter_number, title) values ($1, 2, 'x')`, [math])), "row-level security", "student cannot add chapters");

// question bank
const [bank] = await as(teacher.id, () => q1(`insert into question_banks (subject_id, chapter_id, title) values ($1, $2, 'Bank') returning id`, [math, ch.id]));
const mk = (type, body, options, correct, topic) => as(teacher.id, () => q1(
  `insert into questions (bank_id, type, body, options, correct_options, topic, chapter_id, explanation) values ($1,$2,$3,$4,$5,$6,$7,'because') returning id`,
  [bank.id, type, body, JSON.stringify(options), JSON.stringify(correct), topic, ch.id]));
const opts = [{ id: "a", text: "1" }, { id: "b", text: "2" }, { id: "c", text: "3" }, { id: "d", text: "4" }];
const [qa] = await mk("mcq_single", "1+1?", opts, ["b"], "যোগ");
const [qb] = await mk("mcq_single", "2+2?", opts, ["d"], "যোগ");
const [qc] = await mk("mcq_multi", "even?", opts, ["b", "d"], "জোড়");
const [qd] = await mk("descriptive", "Explain", [], [], "ব্যাখ্যা");
await expectError(mk("mcq_single", "bad", opts, ["z"], "x"), "CORRECT_OPTION_NOT_IN_OPTIONS", "invalid correct option rejected");
const sub = await q1(`select subject_id from questions where id = $1`, [qa.id]);
ok(sub[0].subject_id === math, "question subject synced from bank");

// exam
const [exam] = await as(teacher.id, () => q1(
  `insert into exams (title, category, subject_id, chapter_id, duration_minutes, negative_marking, max_attempts, is_published)
   values ('Chapter test', 'chapter', $1, $2, 10, 0.25, 1, true) returning id`, [math, ch.id]));
await as(teacher.id, () => db.exec(`insert into exam_questions (exam_id, question_id, marks, sort_order) values
  ('${exam.id}', '${qa.id}', 1, 1), ('${exam.id}', '${qb.id}', 1, 2), ('${exam.id}', '${qc.id}', 2, 3), ('${exam.id}', '${qd.id}', 5, 4)`));
const [ex] = await q1(`select question_count, total_marks from exams where id = $1`, [exam.id]);
ok(ex.question_count === 4 && Number(ex.total_marks) === 9, "exam totals maintained by trigger");

// student cannot read questions/keys
const leak = await as(s1.id, () => q1(`select * from questions`));
ok(leak.length === 0, "student cannot select questions table");
const leak2 = await as(s1.id, () => q1(`select * from exam_questions`));
ok(leak2.length === 0, "student cannot select exam_questions");
const anonEx = await as(null, () => q1(`select id from exams`));
ok(anonEx.length === 1, "published exam visible publicly");

// attempt
const [{ start_exam: att }] = await as(s1.id, () => q1(`select public.start_exam($1)`, [exam.id]));
const [{ start_exam: att2 }] = await as(s1.id, () => q1(`select public.start_exam($1)`, [exam.id]));
ok(att === att2, "starting again resumes the same attempt");
const [{ get_attempt_questions: payload }] = await as(s1.id, () => q1(`select public.get_attempt_questions($1)`, [att]));
ok(payload.questions.length === 4, "attempt returns 4 questions");
ok(!JSON.stringify(payload).includes("correct_options") && !JSON.stringify(payload).includes("because"), "no answer keys/explanations in attempt payload");
await expectError(as(s2.id, () => q1(`select public.get_attempt_questions($1)`, [att])), "ATTEMPT_NOT_FOUND", "other student cannot open attempt");
await expectError(as(s1.id, () => q1(`select public.finalize_attempt($1)`, [att])), "permission denied", "finalize_attempt not callable by clients");
await expectError(as(s1.id, () => db.exec(`update exam_attempts set deadline = now() + interval '1 day' where id = '${att}'`)).then(async () => {
  const [r] = await q1(`select deadline > now() + interval '1 hour' as extended from exam_attempts where id = $1`, [att]);
  if (r.extended) throw new Error("deadline was extended"); throw new Error("no-op as expected");
}), "no-op as expected", "student cannot extend deadline (RLS blocks update)");

await as(s1.id, () => q1(`select public.save_answer($1, $2, '["b"]'::jsonb, null, false)`, [att, qa.id]));
await as(s1.id, () => q1(`select public.save_answer($1, $2, '["a"]'::jsonb, null, true)`, [att, qb.id]));
const answers = [
  { question_id: qc.id, selected: ["d", "b"] },
  { question_id: qd.id, text: "An explanation", selected: [] },
];
const [{ submit_exam: sres }] = await as(s1.id, () => q1(`select public.submit_exam($1, $2::jsonb)`, [att, JSON.stringify(answers)]));
ok(sres.status === "submitted", "submission with descriptive answer waits for review");
const [{ submit_exam: sres2 }] = await as(s1.id, () => q1(`select public.submit_exam($1, null)`, [att]));
ok(sres2.status === "submitted" && (await q1(`select count(*)::int n from results where attempt_id = $1`, [att]))[0].n === 1, "duplicate submit is idempotent");
await expectError(as(s1.id, () => q1(`select public.save_answer($1, $2, '["a"]'::jsonb, null, false)`, [att, qa.id])), "ATTEMPT_CLOSED", "cannot change answers after submit");
await expectError(as(s1.id, () => q1(`select public.start_exam($1)`, [exam.id])), "MAX_ATTEMPTS_REACHED", "max attempts enforced");

const [r1] = await q1(`select * from results where attempt_id = $1`, [att]);
ok(Number(r1.obtained_marks) === 2.75 && r1.correct_count === 2 && r1.incorrect_count === 1 && r1.pending_review_count === 1, `auto-grading: 1 + 2 - 0.25 = 2.75 (got ${r1.obtained_marks})`);
const hidden = await as(s1.id, () => q1(`select * from results`));
ok(hidden.length === 0, "unpublished (pending) result hidden from student");
const [{ get_attempt_review: pend }] = await as(s1.id, () => q1(`select public.get_attempt_review($1)`, [att]));
ok(pend.published === false && !JSON.stringify(pend).includes("correct_options"), "review hides details until published");

await expectError(as(s2.id, () => q1(`select public.review_answer($1, $2, 3, 'ok')`, [att, qd.id])), "FORBIDDEN", "student cannot grade");
await expectError(as(teacher.id, () => q1(`select public.review_answer($1, $2, 9, 'ok')`, [att, qd.id])), "INVALID_MARKS", "marks above max rejected");
await as(teacher.id, () => q1(`select public.review_answer($1, $2, 4, 'ভালো')`, [att, qd.id]));
const [r2] = await q1(`select * from results where attempt_id = $1`, [att]);
ok(Number(r2.obtained_marks) === 6.75 && r2.is_final && r2.is_published, `after review: 6.75 final & published (got ${r2.obtained_marks})`);
const [{ get_attempt_review: rev }] = await as(s1.id, () => q1(`select public.get_attempt_review($1)`, [att]));
ok(rev.published && rev.show_keys && rev.questions[0].correct_options, "student sees keys after publish (immediate visibility)");

const perf = await as(s1.id, () => q1(`select * from public.my_topic_performance()`));
ok(perf.length === 2, `topic performance rows: ${perf.map((p) => `${p.topic}:${p.accuracy}%`).join(", ")}`);
const lb = await as(s2.id, () => q1(`select * from public.get_leaderboard('weekly', 10)`));
ok(lb.length === 1 && lb[0].display_name === "করিম" && !lb[0].is_me, "leaderboard shows first-name display only");
await as(admin.id, () => db.exec(`update site_settings set value = 'false' where key = 'leaderboard_enabled'`));
await expectError(as(s2.id, () => q1(`select * from public.get_leaderboard('weekly', 10)`)), "LEADERBOARD_DISABLED", "leaderboard can be disabled");

// expiry & auto-submit
const [exam2] = await as(admin.id, () => q1(`insert into exams (title, category, subject_id, duration_minutes, is_published, max_attempts) values ('Timed', 'practice', $1, 1, true, 3) returning id`, [math]));
await as(admin.id, () => db.exec(`insert into exam_questions (exam_id, question_id) values ('${exam2.id}', '${qa.id}')`));
const [{ start_exam: att3 }] = await as(s2.id, () => q1(`select public.start_exam($1)`, [exam2.id]));
await db.exec(`update exam_attempts set started_at = now() - interval '5 minutes', deadline = now() - interval '2 minutes' where id = '${att3}'`);
await expectError(as(s2.id, () => q1(`select public.save_answer($1, $2, '["b"]'::jsonb, null, false)`, [att3, qa.id])), "TIME_UP", "late save rejected server-side");
const [{ close_expired_attempts: closed }] = await as(s2.id, () => q1(`select public.close_expired_attempts()`));
const [a3] = await q1(`select status, auto_submitted from exam_attempts where id = $1`, [att3]);
ok(closed === 1 && a3.status === "graded" && a3.auto_submitted, "expired attempt auto-submitted and graded");

const stats = await as(null, () => q1(`select public.public_stats() s`));
ok(stats[0].s.students === 2 && stats[0].s.subjects === 12, `public stats: ${JSON.stringify(stats[0].s)}`);
const [ov] = await as(teacher.id, () => q1(`select public.admin_overview() o`));
ok(ov.o.students === 2, "admin_overview works for staff");
await expectError(as(s1.id, () => q1(`select public.admin_overview()`)), "FORBIDDEN", "admin_overview blocked for students");
await expectError(as(s1.id, () => q1(`select public.check_rate_limit('x', 1, 60)`)), "permission denied", "rate limiter not callable by clients");

// storage policies
await as(teacher.id, () => db.exec(`insert into storage.objects (bucket_id, name) values ('materials', '${math}/file.pdf')`));
ok(true, "teacher can upload into own subject folder");
await expectError(as(teacher.id, () => db.exec(`insert into storage.objects (bucket_id, name) values ('materials', '${physics}/file.pdf')`)), "row-level security", "teacher blocked from other subject folder");

console.log(failures ? `\n${failures} check(s) FAILED` : "\nAll database checks passed.");
process.exit(failures ? 1 : 0);
