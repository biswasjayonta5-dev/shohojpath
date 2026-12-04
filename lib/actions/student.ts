"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { fail, done, zodFieldErrors, type ActionState } from "@/lib/action-state";
import { dbErrorMessage } from "@/lib/constants";

async function authed() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  return { supabase, user };
}

export async function setChapterProgress(chapterId: string, status: "in_progress" | "completed" | "reset", path: string, _prev: ActionState, _fd: FormData): Promise<ActionState> {
  const { supabase, user } = await authed();
  const { error } = status === "reset"
    ? await supabase.from("student_progress").delete().eq("user_id", user.id).eq("chapter_id", chapterId)
    : await supabase.from("student_progress").upsert({ user_id: user.id, chapter_id: chapterId, status, updated_at: new Date().toISOString() });
  if (error) return fail(dbErrorMessage(error.message));
  revalidatePath(path);
  return done(status === "completed" ? "অধ্যায়টি সম্পন্ন হিসেবে চিহ্নিত হয়েছে।" : "অগ্রগতি হালনাগাদ হয়েছে।");
}

export async function toggleBookmark(materialId: string, bookmarked: boolean, _prev: ActionState, _fd: FormData): Promise<ActionState> {
  const { supabase, user } = await authed();
  const { error } = bookmarked
    ? await supabase.from("material_bookmarks").delete().eq("user_id", user.id).eq("material_id", materialId)
    : await supabase.from("material_bookmarks").insert({ user_id: user.id, material_id: materialId });
  if (error) return fail(dbErrorMessage(error.message));
  revalidatePath("/materials");
  revalidatePath(`/materials/${materialId}`);
  return done(bookmarked ? "গুরুত্বপূর্ণ তালিকা থেকে সরানো হয়েছে।" : "গুরুত্বপূর্ণ হিসেবে চিহ্নিত হয়েছে।");
}

export async function startExamAction(examId: string, _prev: ActionState, _fd: FormData): Promise<ActionState> {
  const { supabase } = await authed();
  const { data, error } = await supabase.rpc("start_exam", { p_exam_id: examId });
  if (error) return fail(dbErrorMessage(error.message));
  redirect(`/exams/${examId}/attempt/${data}`);
}

const profileSchema = z.object({
  full_name: z.string().trim().min(3, "পূর্ণ নাম লেখো").max(120),
  display_name: z.string().trim().min(2, "কমপক্ষে ২ অক্ষর").max(40, "সর্বোচ্চ ৪০ অক্ষর"),
  school_name: z.string().trim().max(160).optional(),
  student_group: z.enum(["", "science", "humanities", "business"]).optional(),
  show_on_leaderboard: z.string().optional(),
});

export async function updateProfileAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const { supabase, user } = await authed();
  const parsed = profileSchema.safeParse(Object.fromEntries(fd));
  if (!parsed.success) return fail("ফর্মের তথ্যগুলো আবার দেখো।", zodFieldErrors(parsed.error.issues));
  const d = parsed.data;
  const { error } = await supabase.from("profiles").update({
    full_name: d.full_name,
    display_name: d.display_name,
    school_name: d.school_name || null,
    student_group: d.student_group || null,
    show_on_leaderboard: d.show_on_leaderboard === "on",
  }).eq("id", user.id);
  if (error) return fail(dbErrorMessage(error.message));
  revalidatePath("/", "layout");
  return done("প্রোফাইল হালনাগাদ হয়েছে।");
}

export async function changePasswordAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const { supabase } = await authed();
  const schema = z.object({ password: z.string().min(8, "কমপক্ষে ৮ অক্ষর").max(72), confirm: z.string() })
    .refine((v) => v.password === v.confirm, { path: ["confirm"], message: "দুটি পাসওয়ার্ড মিলছে না" });
  const parsed = schema.safeParse(Object.fromEntries(fd));
  if (!parsed.success) return fail("ফর্মের তথ্যগুলো আবার দেখো।", zodFieldErrors(parsed.error.issues));
  const { error } = await supabase.auth.updateUser({ password: parsed.data.password });
  if (error) return fail("পাসওয়ার্ড পরিবর্তন করা যায়নি।");
  return done("পাসওয়ার্ড পরিবর্তন হয়েছে।");
}

export async function submitTestimonialAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const { supabase, user } = await authed();
  const body = z.string().trim().min(10, "কমপক্ষে ১০ অক্ষর লেখো").max(600).safeParse(fd.get("body"));
  if (!body.success) return fail(body.error.issues[0].message, { body: body.error.issues[0].message });
  const { data: p } = await supabase.from("profiles").select("display_name, full_name, school_name").eq("id", user.id).single();
  const { error } = await supabase.from("testimonials").insert({
    user_id: user.id, name: p?.display_name || p?.full_name || "শিক্ষার্থী", school_name: p?.school_name, body: body.data,
  });
  if (error) return fail(dbErrorMessage(error.message));
  return done("ধন্যবাদ! অ্যাডমিন অনুমোদন করলে তোমার মতামত হোমপেজে দেখা যাবে।");
}
