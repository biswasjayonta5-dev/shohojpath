import Link from "next/link";
import { CheckCircle2, Clock, MessageCircle, XCircle } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/form";
import { ActionForm, SubmitButton, FieldError } from "@/components/action-form";
import { CopyButton } from "@/components/site/copy-button";
import { submitPremiumPayment } from "@/lib/actions/premium";
import { bn, cn } from "@/lib/utils";
import type { PremiumSettings } from "@/lib/premium";

const FACEBOOK_URL = "https://facebook.com/jayoverse";

/**
 * bKash Send Money checkout for one premium book.
 * Shows nothing price/number-like until the admin has set them.
 */
export function PremiumCheckout({
  materialId,
  price,
  settings,
  loggedIn,
  requestStatus,
}: {
  materialId: string;
  price: number | null;
  settings: PremiumSettings;
  loggedIn: boolean;
  requestStatus: "pending" | "approved" | "rejected" | null;
}) {
  if (requestStatus === "pending") {
    return (
      <div className="mx-auto mt-6 max-w-md rounded-2xl border border-amber-200 bg-amber-50 px-5 py-4 text-left">
        <p className="flex items-center gap-2 font-semibold text-amber-800">
          <Clock className="size-5" /> তোমার পেমেন্ট যাচাই করা হচ্ছে
        </p>
        <p className="mt-1 text-sm text-amber-800/80">
          টাকা পৌঁছেছে কিনা দেখে অনুমোদন দিলেই এই বইটি তোমার অ্যাকাউন্টে খুলে যাবে।
          অনুমোদনের পর এই পেজেই বইটি পড়তে ও ডাউনলোড করতে পারবে।
        </p>
      </div>
    );
  }

  if (!settings.ready || !price) {
    return (
      <>
        <p className="mx-auto mt-2 max-w-md text-sm text-ink-muted">
          Premium পেমেন্ট শীঘ্রই আসছে। ততক্ষণে এই বইটি পেতে আমাদের Facebook পেজে মেসেজ করো,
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
      {requestStatus === "rejected" && (
        <p className="mb-4 flex items-start gap-2 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          <XCircle className="mt-0.5 size-4 shrink-0" />
          আগের অনুরোধটি অনুমোদন করা যায়নি (টাকা মেলেনি)। সঠিক তথ্য দিয়ে আবার পাঠাতে পারো,
          অথবা Facebook পেজে মেসেজ করো।
        </p>
      )}
      <div className="rounded-2xl border border-brand-100 bg-brand-soft/60 px-5 py-4">
        <p className="text-sm text-ink-muted">এই বইটির দাম</p>
        <p className="text-3xl font-bold text-brand">৳{bn(price)}</p>
        <ol className="mt-3 list-decimal space-y-1.5 pl-5 text-sm text-ink-muted">
          <li>বিকাশ অ্যাপ থেকে <strong className="text-ink">Send Money</strong> করো এই নম্বরে:</li>
        </ol>
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <span className="rounded-xl bg-white px-3 py-2 text-lg font-bold tracking-wide text-ink" dir="ltr">
            {settings.bkashNumber}
          </span>
          <CopyButton text={settings.bkashNumber!} />
        </div>
        <ol className="mt-3 list-decimal space-y-1.5 pl-5 text-sm text-ink-muted" start={2}>
          <li>টাকা পাঠানোর পর নিচে তোমার বিকাশ নম্বরটি লিখে পাঠিয়ে দাও।</li>
          <li>আমরা যাচাই করে অনুমোদন দিলেই বইটি তোমার অ্যাকাউন্টে খুলে যাবে।</li>
        </ol>
        {settings.instructions && (
          <p className="mt-3 whitespace-pre-line text-sm text-ink-muted">{settings.instructions}</p>
        )}
      </div>

      {loggedIn ? (
        <ActionForm action={submitPremiumPayment.bind(null, materialId)} className="mt-4 space-y-3">
          <Field label="যে নম্বর থেকে টাকা পাঠিয়েছো" htmlFor="sender_number">
            <Input id="sender_number" name="sender_number" inputMode="numeric" autoComplete="tel"
              placeholder="01XXXXXXXXX" required dir="ltr" className="text-left" />
            <FieldError name="sender_number" />
          </Field>
          <Field label="TrxID (যদি থাকে)" htmlFor="trx_id" hint="বিকাশের মেসেজে পাওয়া Transaction ID — না থাকলেও চলবে।">
            <Input id="trx_id" name="trx_id" placeholder="যেমন: 9HX7K2LMNP" dir="ltr" className="text-left" />
            <FieldError name="trx_id" />
          </Field>
          <SubmitButton className="w-full" size="lg">
            <CheckCircle2 /> টাকা পাঠিয়েছি — যাচাইয়ের জন্য পাঠাও
          </SubmitButton>
        </ActionForm>
      ) : (
        <div className="mt-4 text-center">
          <Link
            href={`/login?next=${encodeURIComponent(`/materials/${materialId}`)}`}
            className={cn(buttonVariants({ size: "lg" }), "w-full")}
          >
            লগইন করে বইটি কিনো
          </Link>
          <p className="mt-2 text-sm text-ink-muted">
            অ্যাকাউন্ট না থাকলে{" "}
            <Link href="/register" className="font-semibold text-brand hover:underline">ফ্রি রেজিস্ট্রেশন করো</Link>
            — অনুমোদনের পর বইটি তোমার অ্যাকাউন্টেই খুলবে।
          </p>
        </div>
      )}
    </div>
  );
}
