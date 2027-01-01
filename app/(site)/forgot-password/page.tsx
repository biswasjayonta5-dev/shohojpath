import Link from "next/link";
import type { Metadata } from "next";
import { AuthShell } from "@/components/auth/auth-shell";
import { ForgotForm } from "@/components/auth/auth-forms";

export const metadata: Metadata = { title: "পাসওয়ার্ড রিসেট", robots: { index: false } };

export default function ForgotPage() {
  return (
    <AuthShell title="পাসওয়ার্ড রিসেট (শুধু অ্যাডমিন)" subtitle="শিক্ষার্থীদের রিসেট লাগবে না — ইমেইল দিয়ে যেকোনো পাসওয়ার্ডেই লগইন হবে। অ্যাডমিন/শিক্ষকের ইমেইলে রিসেট লিংক পাঠানো হবে।" footer={<Link href="/login" className="font-semibold text-brand hover:underline">লগইনে ফিরে যাও</Link>}>
      <ForgotForm />
    </AuthShell>
  );
}
