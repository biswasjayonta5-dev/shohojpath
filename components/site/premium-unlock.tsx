import Link from "next/link";
import { KeyRound, MessageCircle } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/form";
import { ActionForm, SubmitButton, FieldError } from "@/components/action-form";
import { unlockPremiumWithPassword } from "@/lib/actions/premium";
import { cn } from "@/lib/utils";

const FACEBOOK_URL = "https://facebook.com/jayoverse";

/**
 * Password unlock for one premium book. The password is given to the
 * student by Jayonta (e.g. after payment arranged over Facebook);
 * entering it here opens this book for this account only.
 */
export function PremiumUnlock({
  materialId,
  passwordSet,
  loggedIn,
}: {
  materialId: string;
  passwordSet: boolean;
  loggedIn: boolean;
}) {
  if (!passwordSet) {
    return (
      <>
        <p className="mx-auto mt-2 max-w-md text-sm text-ink-muted">
          Premium পাসওয়ার্ড শীঘ্রই আসছে। ততক্ষণে এই বইটি পেতে আমাদের Facebook পেজে মেসেজ করো,
          বিস্তারিত জানিয়ে দেওয়া হবে।
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <a href={FACEBOOK_URL} target="_blank" rel="noopener noreferrer" className={buttonVariants({ size: "lg" })}>
            <MessageCircle /> Premium পেতে মেসেজ করো
          </a>
          <Link href="/premium" className={buttonVariants({ size: "lg", variant: "outline" })}>
            সব Premium বই দেখো
          </Link>
        </div>
      </>
    );
  }

  return (
    <div className="mx-auto mt-6 max-w-md text-left">
      <div className="rounded-2xl border border-brand-100 bg-brand-soft/60 px-5 py-4">
        <p className="flex items-center gap-2 font-semibold text-ink">
          <KeyRound className="size-5 text-amber-500" /> পাসওয়ার্ড দিয়ে বইটি খুলো
        </p>
        <p className="mt-1 text-sm text-ink-muted">
          Premium পাসওয়ার্ড থাকলে নিচে লিখলেই বইটি তোমার অ্যাকাউন্টে খুলে যাবে।
          পাসওয়ার্ড না থাকলে আমাদের Facebook পেজে মেসেজ করো।
        </p>
      </div>

      {loggedIn ? (
        <ActionForm action={unlockPremiumWithPassword.bind(null, materialId)} className="mt-4 space-y-3">
          <Field label="Premium পাসওয়ার্ড" htmlFor="password">
            <Input id="password" name="password" type="password" autoComplete="off"
              placeholder="পাসওয়ার্ডটি লেখো" required dir="ltr" className="text-left" />
            <FieldError name="password" />
          </Field>
          <SubmitButton className="w-full" size="lg">
            <KeyRound /> পাসওয়ার্ড দিয়ে আনলক করো
          </SubmitButton>
        </ActionForm>
      ) : (
        <div className="mt-4 text-center">
          <Link
            href={`/login?next=${encodeURIComponent(`/materials/${materialId}`)}`}
            className={cn(buttonVariants({ size: "lg" }), "w-full")}
          >
            লগইন করে পাসওয়ার্ড দাও
          </Link>
          <p className="mt-2 text-sm text-ink-muted">
            অ্যাকাউন্ট না থাকলে{" "}
            <Link href="/register" className="font-semibold text-brand hover:underline">ফ্রি রেজিস্ট্রেশন করো</Link>
            — আনলকের পর বইটি তোমার অ্যাকাউন্টেই খুলবে।
          </p>
        </div>
      )}
      <p className="mt-4 text-center text-sm text-ink-muted">
        পাসওয়ার্ড পেতে{" "}
        <a href={FACEBOOK_URL} target="_blank" rel="noopener noreferrer" className="font-semibold text-brand hover:underline">
          Facebook পেজে মেসেজ করো
        </a>
      </p>
    </div>
  );
}
