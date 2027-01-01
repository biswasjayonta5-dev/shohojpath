import { Crown, KeyRound, ShieldCheck, Trash2 } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Field, Input } from "@/components/ui/form";
import { PageHeader } from "@/components/ui/misc";
import { ActionForm, SubmitButton, FieldError } from "@/components/action-form";
import { requireAdmin } from "@/lib/auth";
import { db } from "@/lib/db";
import { setPremiumPassword, clearPremiumPassword } from "@/lib/actions/premium";
import { formatDate } from "@/lib/utils";

export const metadata = { title: "Premium পাসওয়ার্ড" };

export default async function AdminPremiumPassword() {
  await requireAdmin();
  const supabase = await db();
  const { data } = await supabase.rpc("premium_password_status");
  const status = (Array.isArray(data) ? data[0] : data) as
    | { is_set: boolean; updated_at: string | null }
    | null
    | undefined;
  const isSet = Boolean(status?.is_set);

  return (
    <div className="max-w-3xl space-y-6">
      <PageHeader
        title="Premium পাসওয়ার্ড"
        description="একটি পাসওয়ার্ড সব Premium PDF বইয়ের জন্য। টাকা পেয়ে শিক্ষার্থীকে এই পাসওয়ার্ডটি দিলে সে বইয়ের পেজে পাসওয়ার্ড লিখলেই বইটি তার অ্যাকাউন্টে খুলে যাবে।"
      />

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2"><KeyRound className="size-5" /> পাসওয়ার্ড বসান / বদলান</CardTitle>
          <CardDescription>
            পাসওয়ার্ডটি নিরাপদভাবে (হ্যাশ করে) সংরক্ষণ হয় — এখানে বা কোথাও আসল পাসওয়ার্ড দেখা যাবে না।
            ভুলে গেলে নতুন পাসওয়ার্ড বসালেই হবে; পুরোনো পাসওয়ার্ড তখন আর কাজ করবে না।
            যেসব বই শিক্ষার্থীরা আগেই খুলেছে, সেগুলো খোলাই থাকবে।
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="mb-4">
            {isSet ? (
              <Badge><ShieldCheck className="size-3.5" /> পাসওয়ার্ড চালু আছে{status?.updated_at ? ` — শেষ বদল: ${formatDate(status.updated_at, true)}` : ""}</Badge>
            ) : (
              <Badge variant="warning">এখনো পাসওয়ার্ড বসানো হয়নি — শিক্ষার্থীরা “শীঘ্রই আসছে / মেসেজ করো” দেখছে</Badge>
            )}
          </div>
          <ActionForm action={setPremiumPassword} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="নতুন Premium পাসওয়ার্ড" htmlFor="password" hint="কমপক্ষে ৪ অক্ষর।">
                <Input id="password" name="password" type="password" autoComplete="new-password" required dir="ltr" className="text-left" />
                <FieldError name="password" />
              </Field>
              <Field label="পাসওয়ার্ডটি আবার লিখুন" htmlFor="confirm_password">
                <Input id="confirm_password" name="confirm_password" type="password" autoComplete="new-password" required dir="ltr" className="text-left" />
                <FieldError name="confirm_password" />
              </Field>
            </div>
            <SubmitButton><KeyRound /> পাসওয়ার্ড সংরক্ষণ করুন</SubmitButton>
          </ActionForm>
          {isSet && (
            <ActionForm action={clearPremiumPassword} className="mt-6 border-t border-brand-100 pt-4"
              confirmMessage="পাসওয়ার্ড সরিয়ে দিলে নতুন করে কেউ Premium বই খুলতে পারবে না (আগে খোলা বই খোলাই থাকবে)। নিশ্চিত?">
              <SubmitButton variant="outline"><Trash2 /> পাসওয়ার্ড সরিয়ে দিন</SubmitButton>
            </ActionForm>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2"><Crown className="size-5 text-amber-500" /> কীভাবে কাজ করে</CardTitle>
        </CardHeader>
        <CardContent>
          <ol className="list-decimal space-y-1.5 pl-5 text-sm text-ink-muted">
            <li>শিক্ষার্থী Premium বইয়ে ক্লিক করলে লক করা পেজ দেখবে, পাসওয়ার্ডের ঘরসহ।</li>
            <li>টাকা পাওয়ার পর আপনি তাকে এই পাসওয়ার্ডটি জানিয়ে দেবেন (যেমন Facebook মেসেজে)।</li>
            <li>সে লগইন করে পাসওয়ার্ড লিখলেই ওই বইটি শুধু তার অ্যাকাউন্টে খুলে যাবে — পড়া ও ডাউনলোড দুটোই।</li>
            <li>ভুল পাসওয়ার্ড ৫ বার দিলে ১৫ মিনিটের জন্য চেষ্টা বন্ধ থাকবে।</li>
            <li>পাসওয়ার্ড ছড়িয়ে গেছে মনে হলে এখান থেকে বদলে দিন — পুরোনোটা সঙ্গে সঙ্গে অকেজো হয়ে যাবে।</li>
          </ol>
        </CardContent>
      </Card>
    </div>
  );
}
