"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { fail, done, zodFieldErrors, type ActionState } from "@/lib/action-state";

// Student submits bKash payment proof; amount is computed in the DB RPC,
// never trusted from the client.
export async function submitPremiumPayment(materialId: string, _: ActionState, fd: FormData): Promise<ActionState> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect(`/login?next=${encodeURIComponent(`/materials/${materialId}`)}`);
  const p = z.object({
    sender_number: z.string().trim().regex(/^01[3-9][0-9]{8}$/, "সঠিক ১১ ডিজিটের বিকাশ নম্বর লেখো (01 দিয়ে শুরু)"),
    trx_id: z.string().trim().max(40).optional().default(""),
  }).safeParse(Object.fromEntries(fd));
  if (!p.success) return fail("তথ্যগুলো আবার দেখো।", zodFieldErrors(p.error.issues));
  const { error } = await supabase.rpc("submit_premium_payment", {
    p_material_id: materialId,
    p_sender_number: p.data.sender_number,
    p_trx_id: p.data.trx_id || null,
  });
  if (error) {
    const m = error.message;
    if (m.includes("ALREADY_PENDING")) return fail("তোমার আগের অনুরোধটি এখনো যাচাই করা হচ্ছে। অনুমোদন হলেই বইটি খুলে যাবে।");
    if (m.includes("ALREADY_UNLOCKED")) return fail("এই বইটি তোমার জন্য ইতিমধ্যে খোলা আছে।");
    if (m.includes("PRICE_NOT_SET") || m.includes("BKASH_NOT_SET")) return fail("Premium পেমেন্ট এখনো চালু হয়নি। Facebook পেজে মেসেজ করো।");
    if (m.includes("INVALID_NUMBER")) return fail("সঠিক ১১ ডিজিটের বিকাশ নম্বর লেখো (01 দিয়ে শুরু)।");
    return fail("অনুরোধ পাঠানো যায়নি। আবার চেষ্টা করো।");
  }
  revalidatePath(`/materials/${materialId}`);
  revalidatePath("/premium");
  return done("অনুরোধ পাঠানো হয়েছে! টাকা যাচাই করে অনুমোদন দিলেই বইটি তোমার জন্য খুলে যাবে।");
}

async function requireAdminClient() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login?next=/admin/payments");
  const { data: p } = await supabase.from("profiles").select("role").eq("id", user.id).single();
  if (p?.role !== "admin") redirect("/dashboard");
  return supabase;
}

export async function savePremiumSettings(_: ActionState, fd: FormData): Promise<ActionState> {
  const supabase = await requireAdminClient();
  const p = z.object({
    default_price: z.preprocess(
      (v) => (typeof v === "string" && v.trim() === "" ? null : v),
      z.coerce.number().positive("দাম ০-এর বেশি হতে হবে").max(100000).nullable(),
    ),
    bkash_number: z.preprocess(
      (v) => (typeof v === "string" && v.trim() === "" ? null : typeof v === "string" ? v.trim() : v),
      z.string().regex(/^01[3-9][0-9]{8}$/, "সঠিক ১১ ডিজিটের বিকাশ নম্বর লেখো").nullable(),
    ),
    instructions: z.preprocess(
      (v) => (typeof v === "string" && v.trim() === "" ? null : typeof v === "string" ? v.trim() : v),
      z.string().max(2000).nullable(),
    ),
  }).safeParse(Object.fromEntries(fd));
  if (!p.success) return fail("তথ্যগুলো আবার দেখো।", zodFieldErrors(p.error.issues));
  const now = new Date().toISOString();
  const rows = [
    { key: "premium_default_price", value: p.data.default_price, updated_at: now },
    { key: "premium_bkash_number", value: p.data.bkash_number, updated_at: now },
    { key: "premium_instructions", value: p.data.instructions, updated_at: now },
  ];
  const { error } = await supabase.from("site_settings").upsert(rows);
  if (error) return fail("সংরক্ষণ করা যায়নি। আবার চেষ্টা করুন।");
  revalidatePath("/admin/payments");
  revalidatePath("/premium");
  return done("Premium পেমেন্ট সেটিংস সংরক্ষণ হয়েছে।");
}

export async function reviewPremiumPayment(requestId: string, approve: boolean, _: ActionState, _fd: FormData): Promise<ActionState> {
  const supabase = await requireAdminClient();
  const { error } = await supabase.rpc("review_premium_payment", {
    p_request_id: requestId,
    p_approve: approve,
  });
  if (error) {
    if (error.message.includes("ALREADY_REVIEWED")) return fail("এই অনুরোধটি আগেই যাচাই করা হয়েছে।");
    return fail("কাজটি করা যায়নি। আবার চেষ্টা করুন।");
  }
  revalidatePath("/admin/payments");
  revalidatePath("/premium");
  return done(approve ? "অনুমোদন হয়েছে — বইটি শিক্ষার্থীর জন্য খুলে গেছে।" : "অনুরোধটি বাতিল করা হয়েছে।");
}
