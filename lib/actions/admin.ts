"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { fail, done, zodFieldErrors, type ActionState } from "@/lib/action-state";
import { dbErrorMessage } from "@/lib/constants";
import { dhakaLocalToIso } from "@/lib/utils";

// Every action re-checks the role server-side; RLS enforces the rest.
async function staff(adminOnly = false) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login?next=/admin");
  const { data: p } = await supabase.from("profiles").select("role").eq("id", user.id).single();
  const ok = adminOnly ? p?.role === "admin" : p?.role === "admin" || p?.role === "teacher";
  if (!ok) redirect("/dashboard");
  return { supabase, user, role: p!.role as "admin" | "teacher" };
}

const uuid = z.string().uuid();
const optUuid = z.preprocess((v) => (v === "" || v === null ? null : v), z.string().uuid().nullable());
const bool = z.preprocess((v) => v === "on" || v === "true" || v === true, z.boolean());
const text = (max: number) => z.preprocess((v) => (typeof v === "string" && v.trim() === "" ? null : typeof v === "string" ? v.trim() : v), z.string().max(max).nullable());
const parse = <T extends z.ZodTypeAny>(schema: T, fd: FormData) => schema.safeParse(Object.fromEntries(fd));
const invalid = (issues: z.ZodIssue[]) => fail("ফর্মের তথ্যগুলো আবার দেখো।", zodFieldErrors(issues));

// ---------------------------------------------------------------- subjects
const subjectSchema = z.object({
  name: z.string().trim().min(1, "বিষয়ের নাম লেখো").max(120),
  slug: z.string().trim().toLowerCase().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, "শুধু ইংরেজি ছোট হাতের অক্ষর, সংখ্যা ও হাইফেন (যেমন: higher-math)"),
  code: text(20),
  description: text(1000),
  student_group: z.enum(["common", "science", "humanities", "business", "optional"]),
  icon: z.string().max(30).default("book"),
  sort_order: z.coerce.number().int().min(0).max(999).default(0),
  is_published: bool,
});

export async function createSubject(_: ActionState, fd: FormData): Promise<ActionState> {
  const { supabase } = await staff(true);
  const p = parse(subjectSchema, fd);
  if (!p.success) return invalid(p.error.issues);
  const { error } = await supabase.from("subjects").insert(p.data);
  if (error) return fail(error.message.includes("duplicate") ? "এই slug আগে থেকেই আছে।" : dbErrorMessage(error.message));
  revalidatePath("/admin/subjects");
  revalidatePath("/subjects");
  return done("বিষয় যোগ হয়েছে।");
}

export async function updateSubject(id: string, _: ActionState, fd: FormData): Promise<ActionState> {
  const { supabase } = await staff();
  const p = parse(subjectSchema, fd);
  if (!p.success) return invalid(p.error.issues);
  const { error } = await supabase.from("subjects").update({ ...p.data, updated_at: new Date().toISOString() }).eq("id", id);
  if (error) return fail(dbErrorMessage(error.message));
  revalidatePath(`/admin/subjects/${id}`);
  revalidatePath("/subjects", "layout");
  return done("বিষয় হালনাগাদ হয়েছে।");
}

export async function deleteSubject(id: string, _: ActionState, _fd: FormData): Promise<ActionState> {
  const { supabase } = await staff(true);
  const { error } = await supabase.from("subjects").delete().eq("id", id);
  if (error) return fail(dbErrorMessage(error.message));
  revalidatePath("/admin/subjects");
  redirect("/admin/subjects");
}

// ---------------------------------------------------------------- chapters
const chapterSchema = z.object({
  chapter_number: z.coerce.number().int().min(0, "সঠিক নম্বর দাও").max(999),
  title: z.string().trim().min(1, "অধ্যায়ের নাম লেখো").max(200),
  summary: text(1000),
  objectives: text(4000),
  is_published: bool,
});

export async function createChapter(subjectId: string, _: ActionState, fd: FormData): Promise<ActionState> {
  const { supabase } = await staff();
  const p = parse(chapterSchema, fd);
  if (!p.success) return invalid(p.error.issues);
  const { error } = await supabase.from("chapters").insert({ ...p.data, subject_id: subjectId });
  if (error) return fail(error.message.includes("duplicate") ? "এই নম্বরের অধ্যায় আগে থেকেই আছে।" : dbErrorMessage(error.message));
  revalidatePath(`/admin/subjects/${subjectId}`);
  revalidatePath("/subjects", "layout");
  return done("অধ্যায় যোগ হয়েছে।");
}

export async function updateChapter(id: string, _: ActionState, fd: FormData): Promise<ActionState> {
  const { supabase } = await staff();
  const p = parse(chapterSchema, fd);
  if (!p.success) return invalid(p.error.issues);
  const { error } = await supabase.from("chapters").update({ ...p.data, updated_at: new Date().toISOString() }).eq("id", id);
  if (error) return fail(error.message.includes("duplicate") ? "এই নম্বরের অধ্যায় আগে থেকেই আছে।" : dbErrorMessage(error.message));
  revalidatePath(`/admin/chapters/${id}`);
  revalidatePath("/subjects", "layout");
  return done("অধ্যায় হালনাগাদ হয়েছে।");
}

export async function deleteChapter(id: string, subjectId: string, _: ActionState, _fd: FormData): Promise<ActionState> {
  const { supabase } = await staff();
  const { error } = await supabase.from("chapters").delete().eq("id", id);
  if (error) return fail(dbErrorMessage(error.message));
  revalidatePath("/subjects", "layout");
  redirect(`/admin/subjects/${subjectId}`);
}

const sectionSchema = z.object({
  kind: z.enum(["explanation", "concept", "example", "short_question", "creative_question"]),
  title: z.string().trim().min(1, "শিরোনাম লেখো").max(200),
  body: z.string().max(20000).default(""),
  sort_order: z.coerce.number().int().min(0).max(9999).default(0),
});

export async function saveSection(chapterId: string, sectionId: string | null, _: ActionState, fd: FormData): Promise<ActionState> {
  const { supabase } = await staff();
  const p = parse(sectionSchema, fd);
  if (!p.success) return invalid(p.error.issues);
  const { error } = sectionId
    ? await supabase.from("chapter_sections").update(p.data).eq("id", sectionId)
    : await supabase.from("chapter_sections").insert({ ...p.data, chapter_id: chapterId });
  if (error) return fail(dbErrorMessage(error.message));
  revalidatePath(`/admin/chapters/${chapterId}`);
  revalidatePath("/subjects", "layout");
  return done(sectionId ? "অংশ হালনাগাদ হয়েছে।" : "নতুন অংশ যোগ হয়েছে।");
}

export async function deleteSection(id: string, chapterId: string, _: ActionState, _fd: FormData): Promise<ActionState> {
  const { supabase } = await staff();
  const { error } = await supabase.from("chapter_sections").delete().eq("id", id);
  if (error) return fail(dbErrorMessage(error.message));
  revalidatePath(`/admin/chapters/${chapterId}`);
  return done("অংশ মুছে ফেলা হয়েছে।");
}

// ---------------------------------------------------------------- materials
const ALLOWED_MIME = [
  "application/pdf", "image/png", "image/jpeg", "image/webp",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/vnd.openxmlformats-officedocument.presentationml.presentation",
] as const;

const materialSchema = z.object({
  subject_id: uuid,
  chapter_id: optUuid,
  title: z.string().trim().min(1, "শিরোনাম লেখো").max(200),
  description: text(1000),
  file_path: z.string().min(1).max(500),
  file_name: z.string().min(1).max(255),
  mime_type: z.enum(ALLOWED_MIME),
  file_size: z.coerce.number().int().positive().max(25 * 1024 * 1024),
  is_important: bool,
  is_premium: bool,
});

/** Called after the browser has uploaded the file directly to Supabase Storage. */
export async function createMaterialRecord(fd: FormData): Promise<ActionState> {
  const { supabase, user } = await staff();
  const p = parse(materialSchema, fd);
  if (!p.success) return invalid(p.error.issues);
  if (!p.data.file_path.startsWith(`${p.data.subject_id}/`) || p.data.file_path.includes("..")) return fail("ফাইলের পথ সঠিক নয়।");
  const { error } = await supabase.from("study_materials").insert({ ...p.data, uploaded_by: user.id });
  if (error) {
    await supabase.storage.from("materials").remove([p.data.file_path]);
    return fail(dbErrorMessage(error.message));
  }
  revalidatePath("/admin/materials");
  revalidatePath("/materials");
  revalidatePath("/premium");
  return done("নোট আপলোড হয়েছে।");
}

export async function updateMaterial(id: string, _: ActionState, fd: FormData): Promise<ActionState> {
  const { supabase } = await staff();
  const p = parse(z.object({ title: z.string().trim().min(1).max(200), description: text(1000), chapter_id: optUuid, is_important: bool, is_premium: bool, is_published: bool, premium_price: z.preprocess((v) => (typeof v === "string" && v.trim() === "" ? null : v), z.coerce.number().positive().max(100000).nullable()).optional() }), fd);
  if (!p.success) return invalid(p.error.issues);
  const { error } = await supabase.from("study_materials").update(p.data).eq("id", id);
  if (error) return fail(dbErrorMessage(error.message));
  revalidatePath("/admin/materials");
  revalidatePath("/materials");
  revalidatePath("/premium");
  return done("নোট হালনাগাদ হয়েছে।");
}

export async function deleteMaterial(id: string, _: ActionState, _fd: FormData): Promise<ActionState> {
  const { supabase } = await staff();
  const { data: m } = await supabase.from("study_materials").select("file_path").eq("id", id).single();
  if (!m) return fail("নোট পাওয়া যায়নি।");
  const { error } = await supabase.from("study_materials").delete().eq("id", id);
  if (error) return fail(dbErrorMessage(error.message));
  await supabase.storage.from("materials").remove([m.file_path]);
  revalidatePath("/admin/materials");
  revalidatePath("/materials");
  revalidatePath("/premium");
  return done("নোট মুছে ফেলা হয়েছে।");
}

// ---------------------------------------------------------------- question banks
const bankSchema = z.object({ subject_id: uuid, chapter_id: optUuid, title: z.string().trim().min(1, "নাম লেখো").max(200), description: text(1000) });

export async function createBank(_: ActionState, fd: FormData): Promise<ActionState> {
  const { supabase, user } = await staff();
  const p = parse(bankSchema, fd);
  if (!p.success) return invalid(p.error.issues);
  const { data, error } = await supabase.from("question_banks").insert({ ...p.data, created_by: user.id }).select("id").single();
  if (error) return fail(dbErrorMessage(error.message));
  redirect(`/admin/questions/${data.id}`);
}

export async function deleteBank(id: string, _: ActionState, _fd: FormData): Promise<ActionState> {
  const { supabase } = await staff();
  const { error } = await supabase.from("question_banks").delete().eq("id", id);
  if (error) return fail(error.message.includes("foreign key") ? "এই ব্যাংকের প্রশ্ন কোনো পরীক্ষায় ব্যবহৃত হচ্ছে।" : dbErrorMessage(error.message));
  revalidatePath("/admin/questions");
  redirect("/admin/questions");
}

const questionSchema = z.object({
  type: z.enum(["mcq_single", "mcq_multi", "short", "descriptive"]),
  body: z.string().trim().min(1, "প্রশ্ন লেখো").max(10000),
  options: z.string().transform((s, ctx) => {
    try { return z.array(z.object({ id: z.string().min(1).max(4), text: z.string().trim().min(1, "খালি অপশন রাখা যাবে না").max(1000) })).max(8).parse(JSON.parse(s || "[]")); }
    catch { ctx.addIssue({ code: "custom", message: "প্রতিটি অপশন পূরণ করো" }); return z.NEVER; }
  }),
  correct_options: z.string().transform((s) => { try { return z.array(z.string()).parse(JSON.parse(s || "[]")); } catch { return []; } }),
  chapter_id: optUuid,
  topic: text(120),
  difficulty: z.enum(["easy", "medium", "hard"]),
  default_marks: z.coerce.number().positive("নম্বর ০-এর বেশি হতে হবে").max(100),
  explanation: text(5000),
  model_answer: text(10000),
}).superRefine((d, ctx) => {
  if (d.type === "mcq_single" || d.type === "mcq_multi") {
    if (d.options.length < 2) ctx.addIssue({ code: "custom", path: ["options"], message: "কমপক্ষে ২টি অপশন দাও" });
    if (d.correct_options.length < 1) ctx.addIssue({ code: "custom", path: ["correct_options"], message: "সঠিক উত্তর চিহ্নিত করো" });
    if (d.type === "mcq_single" && d.correct_options.length > 1) ctx.addIssue({ code: "custom", path: ["correct_options"], message: "একটি মাত্র সঠিক উত্তর বেছে নাও" });
  }
});

export async function saveQuestion(bankId: string, questionId: string | null, _: ActionState, fd: FormData): Promise<ActionState> {
  const { supabase, user } = await staff();
  const p = parse(questionSchema, fd);
  if (!p.success) return invalid(p.error.issues);
  const row = { ...p.data, bank_id: bankId };
  const { error } = questionId
    ? await supabase.from("questions").update(row).eq("id", questionId)
    : await supabase.from("questions").insert({ ...row, created_by: user.id });
  if (error) return fail(dbErrorMessage(error.message));
  revalidatePath(`/admin/questions/${bankId}`);
  if (questionId) redirect(`/admin/questions/${bankId}`);
  return done("প্রশ্ন যোগ হয়েছে।");
}

export async function deleteQuestion(id: string, bankId: string, _: ActionState, _fd: FormData): Promise<ActionState> {
  const { supabase } = await staff();
  const { error } = await supabase.from("questions").delete().eq("id", id);
  if (error) return fail(dbErrorMessage(error.message));
  revalidatePath(`/admin/questions/${bankId}`);
  return done("প্রশ্ন মুছে ফেলা হয়েছে।");
}

// ---------------------------------------------------------------- exams
const examSchema = z.object({
  title: z.string().trim().min(1, "পরীক্ষার নাম লেখো").max(200),
  description: text(2000),
  instructions: text(5000),
  category: z.enum(["chapter", "subject", "model_test", "weekly", "practice", "mock_ssc"]),
  subject_id: optUuid,
  chapter_id: optUuid,
  duration_minutes: z.coerce.number().int().min(1, "কমপক্ষে ১ মিনিট").max(600),
  negative_marking: z.coerce.number().min(0).max(100).default(0),
  pass_percentage: z.coerce.number().min(0).max(100).default(33),
  starts_at: z.string().optional().transform((v) => dhakaLocalToIso(v)),
  ends_at: z.string().optional().transform((v) => dhakaLocalToIso(v)),
  max_attempts: z.coerce.number().int().min(1).max(100).default(1),
  answer_visibility: z.enum(["immediate", "after_end", "never"]),
  auto_publish_results: bool,
  shuffle_questions: bool,
  is_published: bool,
}).refine((d) => !d.starts_at || !d.ends_at || d.ends_at > d.starts_at, { path: ["ends_at"], message: "শেষের সময় শুরুর পরে হতে হবে" });

export async function createExam(_: ActionState, fd: FormData): Promise<ActionState> {
  const { supabase, user, role } = await staff();
  const p = parse(examSchema, fd);
  if (!p.success) return invalid(p.error.issues);
  if (role === "teacher" && !p.data.subject_id) return fail("শিক্ষকদের জন্য বিষয় নির্বাচন বাধ্যতামূলক।", { subject_id: "বিষয় বেছে নাও" });
  const { data, error } = await supabase.from("exams").insert({ ...p.data, is_published: false, created_by: user.id }).select("id").single();
  if (error) return fail(dbErrorMessage(error.message));
  redirect(`/admin/exams/${data.id}?created=1`);
}

export async function updateExam(id: string, _: ActionState, fd: FormData): Promise<ActionState> {
  const { supabase } = await staff();
  const p = parse(examSchema, fd);
  if (!p.success) return invalid(p.error.issues);
  const { data: ex } = await supabase.from("exams").select("question_count").eq("id", id).single();
  if (p.data.is_published && !ex?.question_count) return fail("প্রশ্ন ছাড়া পরীক্ষা প্রকাশ করা যাবে না।");
  const { error } = await supabase.from("exams").update({ ...p.data, updated_at: new Date().toISOString() }).eq("id", id);
  if (error) return fail(dbErrorMessage(error.message));
  revalidatePath(`/admin/exams/${id}`);
  revalidatePath("/exams", "layout");
  return done("পরীক্ষার সেটিংস সংরক্ষিত হয়েছে।");
}

export async function deleteExam(id: string, _: ActionState, _fd: FormData): Promise<ActionState> {
  const { supabase } = await staff();
  const { error } = await supabase.from("exams").delete().eq("id", id);
  if (error) return fail(dbErrorMessage(error.message));
  revalidatePath("/admin/exams");
  redirect("/admin/exams");
}

export async function addExamQuestions(examId: string, _: ActionState, fd: FormData): Promise<ActionState> {
  const { supabase } = await staff();
  const ids = fd.getAll("question_ids").map(String).filter((v) => uuid.safeParse(v).success);
  if (!ids.length) return fail("অন্তত একটি প্রশ্ন বেছে নাও।");
  const started = await supabase.from("exam_attempts").select("id", { count: "exact", head: true }).eq("exam_id", examId);
  if ((started.count ?? 0) > 0) return fail("শিক্ষার্থীরা পরীক্ষা শুরু করার পর প্রশ্ন পরিবর্তন করা যাবে না।");
  const { data: qs } = await supabase.from("questions").select("id, default_marks").in("id", ids);
  const { data: last } = await supabase.from("exam_questions").select("sort_order").eq("exam_id", examId).order("sort_order", { ascending: false }).limit(1);
  let order = (last?.[0]?.sort_order ?? 0) + 1;
  const rows = (qs ?? []).map((q) => ({ exam_id: examId, question_id: q.id, marks: q.default_marks, sort_order: order++ }));
  const { error } = await supabase.from("exam_questions").upsert(rows, { onConflict: "exam_id,question_id", ignoreDuplicates: true });
  if (error) return fail(dbErrorMessage(error.message));
  revalidatePath(`/admin/exams/${examId}`);
  return done(`${rows.length}টি প্রশ্ন যোগ হয়েছে।`);
}

export async function updateExamQuestion(examId: string, questionId: string, _: ActionState, fd: FormData): Promise<ActionState> {
  const { supabase } = await staff();
  const p = parse(z.object({ marks: z.coerce.number().positive().max(100), sort_order: z.coerce.number().int().min(0).max(9999) }), fd);
  if (!p.success) return fail("নম্বর ও ক্রম সঠিকভাবে দাও।");
  const started = await supabase.from("exam_attempts").select("id", { count: "exact", head: true }).eq("exam_id", examId);
  if ((started.count ?? 0) > 0) return fail("শিক্ষার্থীরা পরীক্ষা শুরু করার পর নম্বর পরিবর্তন করা যাবে না।");
  const { error } = await supabase.from("exam_questions").update(p.data).eq("exam_id", examId).eq("question_id", questionId);
  if (error) return fail(dbErrorMessage(error.message));
  revalidatePath(`/admin/exams/${examId}`);
  return done("হালনাগাদ হয়েছে।");
}

export async function removeExamQuestion(examId: string, questionId: string, _: ActionState, _fd: FormData): Promise<ActionState> {
  const { supabase } = await staff();
  const started = await supabase.from("exam_attempts").select("id", { count: "exact", head: true }).eq("exam_id", examId);
  if ((started.count ?? 0) > 0) return fail("শিক্ষার্থীরা পরীক্ষা শুরু করার পর প্রশ্ন সরানো যাবে না।");
  const { error } = await supabase.from("exam_questions").delete().eq("exam_id", examId).eq("question_id", questionId);
  if (error) return fail(dbErrorMessage(error.message));
  revalidatePath(`/admin/exams/${examId}`);
  return done("প্রশ্ন সরানো হয়েছে।");
}

export async function setResultsPublished(examId: string, published: boolean, _: ActionState, _fd: FormData): Promise<ActionState> {
  const { supabase } = await staff();
  const { error } = await supabase.rpc("set_exam_results_published", { p_exam_id: examId, p_published: published });
  if (error) return fail(dbErrorMessage(error.message));
  revalidatePath(`/admin/exams/${examId}`);
  return done(published ? "ফলাফল প্রকাশিত হয়েছে।" : "ফলাফল লুকানো হয়েছে।");
}

// ---------------------------------------------------------------- reviews
export async function gradeAnswer(attemptId: string, questionId: string, _: ActionState, fd: FormData): Promise<ActionState> {
  const { supabase } = await staff();
  const p = parse(z.object({ marks: z.coerce.number().min(0, "নম্বর ০ বা বেশি"), feedback: text(2000) }), fd);
  if (!p.success) return invalid(p.error.issues);
  const { error } = await supabase.rpc("review_answer", { p_attempt_id: attemptId, p_question_id: questionId, p_marks: p.data.marks, p_feedback: p.data.feedback });
  if (error) return fail(dbErrorMessage(error.message));
  revalidatePath("/admin/reviews");
  return done("মূল্যায়ন সংরক্ষিত হয়েছে।");
}

// ---------------------------------------------------------------- users
export async function setUserRole(userId: string, _: ActionState, fd: FormData): Promise<ActionState> {
  const { supabase } = await staff(true);
  const role = z.enum(["student", "teacher", "admin"]).safeParse(fd.get("role"));
  if (!role.success) return fail("সঠিক ভূমিকা বেছে নাও।");
  const { error } = await supabase.from("profiles").update({ role: role.data }).eq("id", userId);
  if (error) return fail(dbErrorMessage(error.message));
  if (role.data === "student") await supabase.from("teacher_subjects").delete().eq("teacher_id", userId);
  revalidatePath("/admin/students");
  return done("ভূমিকা পরিবর্তন হয়েছে।");
}

export async function setTeacherSubjects(teacherId: string, _: ActionState, fd: FormData): Promise<ActionState> {
  const { supabase } = await staff(true);
  const ids = fd.getAll("subject_ids").map(String).filter((v) => uuid.safeParse(v).success);
  const del = await supabase.from("teacher_subjects").delete().eq("teacher_id", teacherId);
  if (del.error) return fail(dbErrorMessage(del.error.message));
  if (ids.length) {
    const { error } = await supabase.from("teacher_subjects").insert(ids.map((subject_id) => ({ teacher_id: teacherId, subject_id })));
    if (error) return fail(dbErrorMessage(error.message));
  }
  revalidatePath("/admin/students");
  return done("শিক্ষকের বিষয় হালনাগাদ হয়েছে।");
}

// ---------------------------------------------------------------- announcements
const announcementSchema = z.object({ title: z.string().trim().min(1, "শিরোনাম লেখো").max(200), body: z.string().max(20000).default(""), is_pinned: bool, is_published: bool });

export async function saveAnnouncement(id: string | null, _: ActionState, fd: FormData): Promise<ActionState> {
  const { supabase, user } = await staff();
  const p = parse(announcementSchema, fd);
  if (!p.success) return invalid(p.error.issues);
  const { error } = id
    ? await supabase.from("announcements").update(p.data).eq("id", id)
    : await supabase.from("announcements").insert({ ...p.data, created_by: user.id });
  if (error) return fail(dbErrorMessage(error.message));
  revalidatePath("/admin/announcements");
  revalidatePath("/notices");
  revalidatePath("/");
  return done(id ? "নোটিশ হালনাগাদ হয়েছে।" : "নোটিশ প্রকাশিত হয়েছে।");
}

export async function deleteAnnouncement(id: string, _: ActionState, _fd: FormData): Promise<ActionState> {
  const { supabase } = await staff();
  const { error } = await supabase.from("announcements").delete().eq("id", id);
  if (error) return fail(dbErrorMessage(error.message));
  revalidatePath("/admin/announcements");
  revalidatePath("/notices");
  return done("নোটিশ মুছে ফেলা হয়েছে।");
}

// ---------------------------------------------------------------- settings
export async function setLeaderboardEnabled(enabled: boolean, _: ActionState, _fd: FormData): Promise<ActionState> {
  const { supabase } = await staff(true);
  const { error } = await supabase.from("site_settings").upsert({ key: "leaderboard_enabled", value: enabled, updated_at: new Date().toISOString() });
  if (error) return fail(dbErrorMessage(error.message));
  revalidatePath("/admin/settings");
  revalidatePath("/leaderboard");
  return done(enabled ? "লিডারবোর্ড চালু হয়েছে।" : "লিডারবোর্ড বন্ধ হয়েছে।");
}

export async function moderateTestimonial(id: string, action: "approve" | "unapprove" | "delete", _: ActionState, _fd: FormData): Promise<ActionState> {
  const { supabase } = await staff(true);
  const { error } = action === "delete"
    ? await supabase.from("testimonials").delete().eq("id", id)
    : await supabase.from("testimonials").update({ is_approved: action === "approve" }).eq("id", id);
  if (error) return fail(dbErrorMessage(error.message));
  revalidatePath("/admin/settings");
  revalidatePath("/");
  return done("হালনাগাদ হয়েছে।");
}
