import Link from "next/link";
import type { Metadata } from "next";
import { AuthShell } from "@/components/auth/auth-shell";
import { ForgotForm } from "@/components/auth/auth-forms";

export const metadata: Metadata = { title: "পাসওয়ার্ড রিসেট", robots: { index: false } };

export default function ForgotPage() {
  return (
    <AuthShell title="পাসওয়ার্ড ভুলে গেছ?" subtitle="তোমার ইমেইলে একটি রিসেট লিংক পাঠানো হবে" footer={<Link href="/login" className="font-semibold text-brand hover:underline">লগইনে ফিরে যাও</Link>}>
      <ForgotForm />
    </AuthShell>
  );
}
