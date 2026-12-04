import Link from "next/link";
import type { Metadata } from "next";
import { AuthShell } from "@/components/auth/auth-shell";
import { LoginForm } from "@/components/auth/auth-forms";

export const metadata: Metadata = { title: "লগইন", robots: { index: false } };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string; error?: string }> }) {
  const { next, error } = await searchParams;
  return (
    <AuthShell title="আবার স্বাগতম!" subtitle="তোমার অ্যাকাউন্টে লগইন করো" footer={<>অ্যাকাউন্ট নেই? <Link href="/register" className="font-semibold text-brand hover:underline">রেজিস্ট্রেশন করো</Link></>}>
      {error === "link" && <p className="mb-4 rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-800" role="alert">লিংকটির মেয়াদ শেষ বা সঠিক নয়। আবার চেষ্টা করো।</p>}
      <LoginForm next={next} />
    </AuthShell>
  );
}
