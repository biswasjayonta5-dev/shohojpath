import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { cookies } from "next/headers";

export type Profile = {
  id: string;
  full_name: string;
  display_name: string | null;
  email: string | null;
  phone: string | null;
  school_name: string | null;
  student_group: string | null;
  role: "student" | "teacher" | "admin";
  show_on_leaderboard: boolean;
  created_at: string;
};

export function supabaseConfigured() {
  return Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY);
}

export const getSession = cache(async () => {
  await connection();
  if (!supabaseConfigured()) return { user: null, profile: null as Profile | null };
  const cookieStore = await cookies();
  if (!cookieStore.getAll().some((c) => c.name.startsWith("sb-"))) return { user: null, profile: null as Profile | null };
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { user: null, profile: null as Profile | null };
  const { data: profile } = await supabase.from("profiles").select("*").eq("id", user.id).maybeSingle();
  return { user, profile: (profile as Profile | null) ?? null };
});

export async function requireUser(next = "/dashboard") {
  const s = await getSession();
  if (!s.user || !s.profile) redirect(`/login?next=${encodeURIComponent(next)}`);
  return { user: s.user, profile: s.profile };
}

export async function requireStaff() {
  const s = await requireUser("/admin");
  if (s.profile.role !== "admin" && s.profile.role !== "teacher") redirect("/dashboard");
  return s;
}

export async function requireAdmin() {
  const s = await requireUser("/admin");
  if (s.profile.role !== "admin") redirect("/admin");
  return s;
}
