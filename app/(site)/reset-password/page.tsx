import Link from "next/link";
import type { Metadata } from "next";
import { AuthShell } from "@/components/auth/auth-shell";
import { ResetForm } from "@/components/auth/auth-forms";
import { getSession } from "@/lib/auth";

export const metadata: Metadata = { title: "নতুন পাসওয়ার্ড", robots: { index: false } };

export default async function ResetPage() {
  const { user } = await getSession();
  return (
    <AuthShell title="নতুন পাসওয়ার্ড দাও">
      {user ? <ResetForm /> : (
        <p className="text-center text-ink-muted">রিসেট লিংকের মেয়াদ শেষ হয়েছে বা লিংকটি সঠিক নয়। <Link href="/forgot-password" className="font-semibold text-brand">আবার অনুরোধ করো</Link>।</p>
      )}
    </AuthShell>
  );
}
