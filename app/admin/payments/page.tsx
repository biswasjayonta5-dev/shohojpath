import { BadgeCheck, Crown, Wallet, XCircle } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Field, Input, Textarea } from "@/components/ui/form";
import { EmptyState, PageHeader } from "@/components/ui/misc";
import { ActionForm, SubmitButton, FieldError } from "@/components/action-form";
import { requireAdmin } from "@/lib/auth";
import { db } from "@/lib/db";
import { getPremiumSettings } from "@/lib/premium";
import { reviewPremiumPayment, savePremiumSettings } from "@/lib/actions/premium";
import { bn, formatDate } from "@/lib/utils";

export const metadata = { title: "Premium পেমেন্ট" };

const STATUS: Record<string, { label: string; variant: "warning" | "default" | "outline" }> = {
  pending: { label: "অপেক্ষমাণ", variant: "warning" },
  approved: { label: "অনুমোদিত", variant: "default" },
  rejected: { label: "বাতিল", variant: "outline" },
};

export default async function AdminPayments() {
  await requireAdmin();
  const supabase = await db();
  const settings = await getPremiumSettings(supabase);
  const { data: requests } = await supabase
    .from("premium_payment_requests")
    .select("id, amount, sender_number, trx_id, status, created_at, reviewed_at, profiles!premium_payment_requests_user_id_fkey(full_name, email, phone), study_materials(title)")
    .order("created_at", { ascending: false })
    .limit(200);
  const rows = (requests ?? []) as any[];
  const pendingRows = rows.filter((r) => r.status === "pending");
  const doneRows = rows.filter((r) => r.status !== "pending");

  const row = (r: any) => (
    <li key={r.id} className="py-4">
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <span className="font-semibold">{r.profiles?.full_name || "নাম নেই"}</span>
        <span className="text-ink-soft" dir="ltr">{r.profiles?.email ?? ""}</span>
        <Badge variant={STATUS[r.status].variant}>{STATUS[r.status].label}</Badge>
        <span className="text-xs text-ink-soft">{formatDate(r.created_at, true)}</span>
      </div>
      <p className="mt-1 text-sm text-ink-muted">
        বই: <span className="font-medium text-ink">{r.study_materials?.title}</span> · পরিমাণ:{" "}
        <span className="font-semibold text-ink">৳{bn(r.amount)}</span>
      </p>
      <p className="mt-0.5 text-sm text-ink-muted">
        পাঠানো নম্বর: <span className="font-semibold text-ink" dir="ltr">{r.sender_number}</span>
        {r.trx_id && <> · TrxID: <span className="font-semibold text-ink" dir="ltr">{r.trx_id}</span></>}
      </p>
      {r.status === "pending" && (
        <div className="mt-2 flex flex-wrap gap-2">
          <ActionForm action={reviewPremiumPayment.bind(null, r.id, true)}>
            <SubmitButton size="sm"><BadgeCheck /> টাকা পেয়েছি — অনুমোদন দিন</SubmitButton>
          </ActionForm>
          <ActionForm action={reviewPremiumPayment.bind(null, r.id, false)} confirmMessage="এই অনুরোধটি বাতিল করবেন?">
            <SubmitButton size="sm" variant="outline"><XCircle /> বাতিল করুন</SubmitButton>
          </ActionForm>
        </div>
      )}
    </li>
  );

  return (
    <div className="max-w-4xl space-y-6">
      <PageHeader
        title="Premium পেমেন্ট"
        description="শিক্ষার্থী বিকাশে Send Money করে নম্বর জানালে এখানে আসবে। বিকাশে টাকা মিলিয়ে অনুমোদন দিলেই বইটি ওই শিক্ষার্থীর অ্যাকাউন্টে খুলে যাবে।"
      />

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2"><Wallet className="size-5" /> দাম ও বিকাশ নম্বর</CardTitle>
          <CardDescription>
            এখানে দাম ও বিকাশ নম্বর বসালেই Premium পেজে কেনার অপশন চালু হবে। ফাঁকা রাখলে শিক্ষার্থীরা
            “শীঘ্রই আসছে / মেসেজ করো” দেখবে। কোনো বইয়ের আলাদা দাম চাইলে নোট ও PDF পেজে ওই বইয়ের পাশে দাম বসানো যাবে।
          </CardDescription>
        </CardHeader>
        <CardContent>
          <ActionForm action={savePremiumSettings} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="সব Premium বইয়ের সাধারণ দাম (৳)" htmlFor="default_price">
                <Input id="default_price" name="default_price" type="number" min="1" step="any" inputMode="decimal"
                  defaultValue={settings.defaultPrice ?? ""} placeholder="যেমন: ১০০" />
                <FieldError name="default_price" />
              </Field>
              <Field label="বিকাশ নম্বর (Send Money)" htmlFor="bkash_number">
                <Input id="bkash_number" name="bkash_number" inputMode="numeric" dir="ltr" className="text-left"
                  defaultValue={settings.bkashNumber ?? ""} placeholder="01XXXXXXXXX" />
                <FieldError name="bkash_number" />
              </Field>
            </div>
            <Field label="শিক্ষার্থীদের জন্য বাড়তি নির্দেশনা (ঐচ্ছিক)" htmlFor="instructions">
              <Textarea id="instructions" name="instructions" defaultValue={settings.instructions ?? ""}
                placeholder="যেমন: রেফারেন্সে তোমার নাম লিখো।" />
              <FieldError name="instructions" />
            </Field>
            <div className="flex flex-wrap items-center gap-3">
              <SubmitButton>সংরক্ষণ করুন</SubmitButton>
              {settings.ready && settings.defaultPrice ? (
                <Badge>চালু আছে — ৳{bn(settings.defaultPrice)} · <span dir="ltr">{settings.bkashNumber}</span></Badge>
              ) : (
                <Badge variant="warning">এখনো চালু হয়নি — দাম ও নম্বর বসান</Badge>
              )}
            </div>
          </ActionForm>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2"><Crown className="size-5 text-amber-500" /> অপেক্ষমাণ অনুরোধ ({bn(pendingRows.length)})</CardTitle>
          <CardDescription>বিকাশ অ্যাপে ওই নম্বর থেকে টাকা এসেছে কিনা মিলিয়ে তারপর অনুমোদন দিন।</CardDescription>
        </CardHeader>
        <CardContent>
          {!pendingRows.length ? (
            <EmptyState icon={Crown} title="কোনো অপেক্ষমাণ অনুরোধ নেই" description="শিক্ষার্থী টাকা পাঠিয়ে নম্বর জানালে এখানে দেখা যাবে।" />
          ) : (
            <ul className="divide-y divide-brand-100">{pendingRows.map(row)}</ul>
          )}
        </CardContent>
      </Card>

      {doneRows.length > 0 && (
        <Card>
          <CardHeader><CardTitle>আগের অনুরোধসমূহ</CardTitle></CardHeader>
          <CardContent>
            <ul className="divide-y divide-brand-100">{doneRows.slice(0, 50).map(row)}</ul>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
