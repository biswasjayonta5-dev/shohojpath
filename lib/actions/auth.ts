"use server";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { fail, done, zodFieldErrors, type ActionState } from "@/lib/action-state";
import { safeNext, siteUrl } from "@/lib/utils";

const PHONE = /^01[3-9]\d{8}$/;

function normalizePhone(v: string) {
  const digits = v.replace(/[^\d]/g, "").replace(/^880/, "0").replace(/^88/, "");
  return digits.length === 10 && digits.startsWith("1") ? "0" + digits : digits;
}

/** DB-backed rate limit (requires service role key). Returns true when allowed. */
async function rateLimit(action: string, max: number, windowSeconds: number) {
  const admin = createAdminClient();
  if (!admin) return true;
  const h = await headers();
  const ip = (h.get("x-forwarded-for") ?? "").split(",")[0].trim() || h.get("x-real-ip") || "unknown";
  const { data, error } = await admin.rpc("check_rate_limit", { p_key: `${action}:${ip}`, p_max: max, p_window_seconds: windowSeconds });
  return error ? true : Boolean(data);
}

const registerSchema = z.object({
  full_name: z.string().trim().min(3, "পূর্ণ নাম লেখো (কমপক্ষে ৩ অক্ষর)").max(120),
  email: z.string().trim().toLowerCase().email("সঠিক ইমেইল ঠিকানা লেখো"),
  phone: z.string().optional().transform((v) => (v?.trim() ? normalizePhone(v) : "")).refine((v) => !v || PHONE.test(v), "সঠিক মোবাইল নম্বর লেখো (যেমন 01XXXXXXXXX)"),
  school_name: z.string().trim().max(160).optional().default(""),
  password: z.string().min(8, "পাসওয়ার্ড কমপক্ষে ৮ অক্ষরের হতে হবে").max(72)
    .regex(/[A-Za-z]/, "পাসওয়ার্ডে অন্তত একটি অক্ষর রাখো").regex(/\d/, "পাসওয়ার্ডে অন্তত একটি সংখ্যা রাখো"),
  confirm: z.string(),
}).refine((d) => d.password === d.confirm, { path: ["confirm"], message: "দুটি পাসওয়ার্ড মিলছে না" });

export async function registerAction(_: ActionState, formData: FormData): Promise<ActionState> {
  const parsed = registerSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return fail("ফর্মের তথ্যগুলো আবার দেখো।", zodFieldErrors(parsed.error.issues));
  if (!(await rateLimit("register", 5, 3600))) return fail("অনেকবার চেষ্টা করা হয়েছে। কিছুক্ষণ পর আবার চেষ্টা করো।");
  const { full_name, email, phone, school_name, password } = parsed.data;

  const admin = createAdminClient();
  if (admin) {
    const { data: taken } = phone ? await admin.from("profiles").select("id").eq("phone", phone).maybeSingle() : { data: null };
    if (taken) return fail("এই মোবাইল নম্বর দিয়ে আগেই অ্যাকাউন্ট খোলা হয়েছে।", { phone: "নম্বরটি ইতোমধ্যে ব্যবহৃত" });
  }

  const supabase = await createClient();
  // Email confirmation mail often never arrives (free SMTP limits/spam), so
  // create the account pre-confirmed via service role and log in at once.
  if (admin) {
    const { error: createError } = await admin.auth.admin.createUser({
      email, password, email_confirm: true,
      user_metadata: { full_name, phone: phone || undefined, school_name: school_name || undefined },
    });
    if (createError) {
      if (/already|exists/i.test(createError.message)) return fail("এই ইমেইল দিয়ে আগেই অ্যাকাউন্ট খোলা হয়েছে। লগইন করো।", { email: "ইমেইলটি ইতোমধ্যে ব্যবহৃত" });
      if (/database error/i.test(createError.message)) return fail("অ্যাকাউন্ট তৈরি করা যায়নি। মোবাইল নম্বরটি হয়তো আগেই ব্যবহৃত হয়েছে।");
      return fail("অ্যাকাউন্ট তৈরি করা যায়নি। আবার চেষ্টা করো।");
    }
    const { error: signInError } = await supabase.auth.signInWithPassword({ email, password });
    if (!signInError) redirect("/dashboard");
    return done("অ্যাকাউন্ট তৈরি হয়েছে! এখন লগইন করো।");
  }
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: { data: { full_name, phone, school_name }, emailRedirectTo: `${siteUrl()}/auth/confirm?next=/dashboard` },
  });
  if (error) {
    if (/already registered|already been registered/i.test(error.message)) return fail("এই ইমেইল দিয়ে আগেই অ্যাকাউন্ট খোলা হয়েছে।", { email: "ইমেইলটি ইতোমধ্যে ব্যবহৃত" });
    if (/database error/i.test(error.message)) return fail("অ্যাকাউন্ট তৈরি করা যায়নি। মোবাইল নম্বরটি হয়তো আগেই ব্যবহৃত হয়েছে।");
    return fail("অ্যাকাউন্ট তৈরি করা যায়নি। আবার চেষ্টা করো।");
  }
  if (data.session) redirect("/dashboard");
  return done("অ্যাকাউন্ট তৈরি হয়েছে! তোমার ইমেইলে পাঠানো লিংকে ক্লিক করে অ্যাকাউন্ট যাচাই করো।");
}

const loginSchema = z.object({
  identifier: z.string().trim().min(3, "ইমেইল বা মোবাইল নম্বর লেখো"),
  password: z.string().min(1, "পাসওয়ার্ড লেখো"),
  next: z.string().optional(),
});

export async function loginAction(_: ActionState, formData: FormData): Promise<ActionState> {
  const parsed = loginSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return fail("ফর্মের তথ্যগুলো আবার দেখো।", zodFieldErrors(parsed.error.issues));
  if (!(await rateLimit("login", 10, 600))) return fail("অনেকবার চেষ্টা করা হয়েছে। ১০ মিনিট পর আবার চেষ্টা করো।");
  const { identifier, password, next } = parsed.data;
  const generic = fail("ইমেইল/মোবাইল নম্বর অথবা পাসওয়ার্ড সঠিক নয়।");

  let email = identifier.toLowerCase();
  if (!identifier.includes("@")) {
    const phone = normalizePhone(identifier);
    if (!PHONE.test(phone)) return fail("সঠিক ইমেইল বা মোবাইল নম্বর লেখো।", { identifier: "সঠিক ইমেইল বা ০১ দিয়ে শুরু ১১ ডিজিটের নম্বর" });
    const admin = createAdminClient();
    if (!admin) return fail("মোবাইল নম্বর দিয়ে লগইন এখন চালু নেই। ইমেইল দিয়ে লগইন করো।");
    const { data } = await admin.from("profiles").select("email").eq("phone", phone).maybeSingle();
    if (!data?.email) return generic;
    email = data.email;
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) {
    if (/email not confirmed/i.test(error.message)) {
      // Students stuck waiting for a confirmation mail that never came:
      // confirm the account server-side and retry the login once.
      const admin = createAdminClient();
      if (admin) {
        const { data: prof } = await admin.from("profiles").select("id").eq("email", email).maybeSingle();
        if (prof?.id) {
          await admin.auth.admin.updateUserById(prof.id, { email_confirm: true });
          const { error: retryError } = await supabase.auth.signInWithPassword({ email, password });
          if (!retryError) redirect(safeNext(next));
        }
      }
      return fail("তোমার ইমেইল এখনো যাচাই করা হয়নি। আবার লগইন করে দেখো।");
    }
    return generic;
  }
  redirect(safeNext(next));
}

export async function forgotPasswordAction(_: ActionState, formData: FormData): Promise<ActionState> {
  const email = z.string().trim().toLowerCase().email().safeParse(formData.get("email"));
  if (!email.success) return fail("সঠিক ইমেইল ঠিকানা লেখো।", { email: "সঠিক ইমেইল ঠিকানা লেখো" });
  if (!(await rateLimit("forgot", 5, 3600))) return fail("অনেকবার চেষ্টা করা হয়েছে। পরে আবার চেষ্টা করো।");
  const supabase = await createClient();
  await supabase.auth.resetPasswordForEmail(email.data, { redirectTo: `${siteUrl()}/auth/confirm?next=/reset-password` });
  // Same message whether or not the account exists (prevents account enumeration).
  return done("এই ইমেইলে অ্যাকাউন্ট থাকলে পাসওয়ার্ড রিসেটের লিংক পাঠানো হয়েছে।");
}

export async function resetPasswordAction(_: ActionState, formData: FormData): Promise<ActionState> {
  const schema = z.object({
    password: z.string().min(8, "পাসওয়ার্ড কমপক্ষে ৮ অক্ষরের হতে হবে").max(72),
    confirm: z.string(),
  }).refine((d) => d.password === d.confirm, { path: ["confirm"], message: "দুটি পাসওয়ার্ড মিলছে না" });
  const parsed = schema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return fail("ফর্মের তথ্যগুলো আবার দেখো।", zodFieldErrors(parsed.error.issues));
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return fail("রিসেট লিংকের মেয়াদ শেষ। আবার রিসেটের অনুরোধ করো।");
  const { error } = await supabase.auth.updateUser({ password: parsed.data.password });
  if (error) return fail("পাসওয়ার্ড পরিবর্তন করা যায়নি। ভিন্ন একটি পাসওয়ার্ড দিয়ে চেষ্টা করো।");
  redirect("/dashboard?password=updated");
}

export async function signOutAction() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/");
}
