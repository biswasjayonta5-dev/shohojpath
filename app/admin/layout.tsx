import type { Metadata } from "next";
import { AdminNav } from "@/components/admin/admin-nav";
import { requireStaff } from "@/lib/auth";
import { db } from "@/lib/db";

export const metadata: Metadata = { title: { default: "অ্যাডমিন প্যানেল", template: "%s | অ্যাডমিন · JayoVerse" }, robots: { index: false } };

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const { profile } = await requireStaff();
  const supabase = await db();
  const [{ count }, { count: pendingPayments }] = await Promise.all([
    supabase.from("student_answers").select("attempt_id", { count: "exact", head: true }).eq("needs_review", true),
    profile.role === "admin"
      ? supabase.from("premium_payment_requests").select("id", { count: "exact", head: true }).eq("status", "pending")
      : Promise.resolve({ count: 0 }),
  ]);
  return (
    <div className="flex min-h-screen flex-col bg-brand-soft/40 lg:flex-row">
      <AdminNav role={profile.role as "admin" | "teacher"} name={profile.full_name || profile.email || ""} pendingReviews={count ?? 0} pendingPayments={pendingPayments ?? 0} />
      <main id="main" className="min-w-0 flex-1 p-4 md:p-8">{children}</main>
    </div>
  );
}
