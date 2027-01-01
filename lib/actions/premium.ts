"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { fail, done, zodFieldErrors, type ActionState } from "@/lib/action-state";

// Student unlocks one premium book with the global premium password.
// Verification, rate limiting and the entitlement grant all happen in
// the DB function; the password itself is never stored anywhere here.
export async function unlockPremiumWithPassword(materialId: string, _: ActionState, fd: FormData): Promise<ActionState> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect(`/login?next=${encodeURIComponent(`/materials/${materialId}`)}`);
  const p = z.object({
    password: z.string().min(1, "পাসওয়ার্ডটি লেখো").max(128),
  }).safeParse(Object.fromEntries(fd));
  if (!p.success) return fail("পাসওয়ার্ডটি লেখো।", zodFieldErrors(p.error.issues));
  const { data, error } = await supabase.rpc("unlock_premium_with_password", {
    p_material_id: materialId,
    p_password: p.data.password,
  });
  if (error) return fail("আনলক করা যায়নি। আবার চেষ্টা করো।");
  if (data === "unlocked" || data === "already_unlocked") {
    revalidatePath(`/materials/${materialId}`);
    revalidatePath("/premium");
    return done("বইটি খুলে গেছে! এখন পড়তে ও ডাউনলোড করতে পারবে।");
  }
  if (data === "locked") {
    return fail("অনেকবার ভুল পাসওয়ার্ড দেওয়া হয়েছে। ১৫ মিনিট পর আবার চেষ্টা করো।");
  }
  if (data === "not_set") {
    return fail("Premium পাসওয়ার্ড এখনো চালু হয়নি। Facebook পেজে মেসেজ করো।");
  }
  return fail("পাসওয়ার্ডটি ভুল। সঠিক পাসওয়ার্ড দিয়ে আবার চেষ্টা করো।");
}

async function requireAdminClient() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login?next=/admin/premium-password");
  const { data: p } = await supabase.from("profiles").select("role").eq("id", user.id).single();
  if (p?.role !== "admin") redirect("/dashboard");
  return supabase;
}

// Admin sets/changes the global premium password (hashed in the DB).
export async function setPremiumPassword(_: ActionState, fd: FormData): Promise<ActionState> {
  const supabase = await requireAdminClient();
  const p = z.object({
    password: z.string().min(4, "পাসওয়ার্ড কমপক্ষে ৪ অক্ষরের হতে হবে").max(128),
    confirm_password: z.string().min(1, "পাসওয়ার্ডটি আবার লেখো"),
  }).refine((v) => v.password === v.confirm_password, {
    message: "দুটি পাসওয়ার্ড মেলেনি",
    path: ["confirm_password"],
  }).safeParse(Object.fromEntries(fd));
  if (!p.success) return fail("তথ্যগুলো আবার দেখো।", zodFieldErrors(p.error.issues));
  const { error } = await supabase.rpc("set_premium_password", { p_password: p.data.password });
  if (error) return fail("পাসওয়ার্ড সংরক্ষণ করা যায়নি। আবার চেষ্টা করুন।");
  revalidatePath("/admin/premium-password");
  revalidatePath("/premium");
  return done("Premium পাসওয়ার্ড সংরক্ষণ হয়েছে। এই পাসওয়ার্ড শিক্ষার্থীকে দিলে সে Premium বই খুলতে পারবে।");
}

// Admin removes the password: new unlocks pause until a new one is set.
// Books already unlocked for a student stay unlocked.
export async function clearPremiumPassword(_: ActionState, _fd: FormData): Promise<ActionState> {
  const supabase = await requireAdminClient();
  const { error } = await supabase.rpc("clear_premium_password");
  if (error) return fail("পাসওয়ার্ড সরানো যায়নি। আবার চেষ্টা করুন।");
  revalidatePath("/admin/premium-password");
  revalidatePath("/premium");
  return done("Premium পাসওয়ার্ড সরিয়ে দেওয়া হয়েছে। নতুন পাসওয়ার্ড না বসানো পর্যন্ত কেউ নতুন করে আনলক করতে পারবে না।");
}
