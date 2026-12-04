import Link from "next/link";
import type { Metadata } from "next";
import { AuthShell } from "@/components/auth/auth-shell";
import { RegisterForm } from "@/components/auth/auth-forms";

export const metadata: Metadata = { title: "রেজিস্ট্রেশন" };

export default function RegisterPage() {
  return (
    <AuthShell title="নতুন অ্যাকাউন্ট খোলো" subtitle="বিনামূল্যে রেজিস্ট্রেশন করে প্রস্তুতি শুরু করো" footer={<>আগেই অ্যাকাউন্ট আছে? <Link href="/login" className="font-semibold text-brand hover:underline">লগইন করো</Link></>}>
      <RegisterForm />
    </AuthShell>
  );
}
