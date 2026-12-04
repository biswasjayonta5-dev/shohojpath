import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import { LogoMark } from "@/components/site/logo";

export default function NotFound() {
  return (
    <main id="main" className="flex min-h-screen flex-col items-center justify-center bg-brand-soft px-4 text-center">
      <LogoMark className="size-14" />
      <p className="mt-6 text-6xl font-bold text-brand">৪০৪</p>
      <h1 className="mt-2 text-2xl font-bold">পেজটি খুঁজে পাওয়া যায়নি</h1>
      <p className="mt-2 text-ink-muted">লিংকটি ভুল হতে পারে অথবা পেজটি সরিয়ে ফেলা হয়েছে।</p>
      <Link href="/" className={`${buttonVariants()} mt-6`}>হোমপেজে ফিরে যাও</Link>
    </main>
  );
}
