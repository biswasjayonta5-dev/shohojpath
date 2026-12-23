import type { Metadata } from "next";
import { KeyRound, MessageSquareQuote, UserCog } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox, Input, Label, Select, Textarea } from "@/components/ui/form";
import { PageHeader } from "@/components/ui/misc";
import { ActionForm, FieldError, SubmitButton } from "@/components/action-form";
import { requireUser } from "@/lib/auth";
import { changePasswordAction, submitTestimonialAction, updateProfileAction } from "@/lib/actions/student";
import { ROLES, STUDENT_GROUPS } from "@/lib/constants";
import { formatDate } from "@/lib/utils";

export const metadata: Metadata = { title: "প্রোফাইল" };

export default async function ProfilePage() {
  const { profile } = await requireUser("/profile");
  return (
    <div className="container max-w-3xl py-8">
      <PageHeader title="আমার প্রোফাইল" description={`${ROLES[profile.role]} · সদস্য ${formatDate(profile.created_at)} থেকে`} />
      <div className="space-y-6">
        <Card>
          <CardHeader><CardTitle className="flex items-center gap-2"><UserCog className="size-5 text-brand" /> ব্যক্তিগত তথ্য</CardTitle></CardHeader>
          <CardContent>
            <ActionForm action={updateProfileAction} className="grid gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2"><Label htmlFor="full_name">পূর্ণ নাম</Label><Input id="full_name" name="full_name" defaultValue={profile.full_name} required maxLength={120} /><FieldError name="full_name" /></div>
              <div><Label htmlFor="display_name">প্রদর্শন নাম (লিডারবোর্ডে)</Label><Input id="display_name" name="display_name" defaultValue={profile.display_name ?? ""} required maxLength={40} /><FieldError name="display_name" /></div>
              <div><Label htmlFor="student_group">বিভাগ</Label>
                <Select id="student_group" name="student_group" defaultValue={profile.student_group ?? ""}>
                  <option value="">নির্বাচন করো</option>
                  {Object.entries(STUDENT_GROUPS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                </Select>
              </div>
              <div className="sm:col-span-2"><Label htmlFor="school_name">স্কুলের নাম</Label><Input id="school_name" name="school_name" defaultValue={profile.school_name ?? ""} maxLength={160} /></div>
              <div><Label htmlFor="email">ইমেইল</Label><Input id="email" value={profile.email ?? ""} disabled readOnly /></div>
              <div><Label htmlFor="phone">মোবাইল</Label><Input id="phone" value={profile.phone ?? ""} disabled readOnly /></div>
              <Checkbox name="show_on_leaderboard" label="লিডারবোর্ডে আমার নাম দেখাও" defaultChecked={profile.show_on_leaderboard} className="sm:col-span-2" />
              <div className="sm:col-span-2"><SubmitButton pendingText="সংরক্ষণ হচ্ছে…">সংরক্ষণ করো</SubmitButton></div>
            </ActionForm>
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle className="flex items-center gap-2"><KeyRound className="size-5 text-brand" /> পাসওয়ার্ড পরিবর্তন</CardTitle></CardHeader>
          <CardContent>
            <ActionForm action={changePasswordAction} resetOnSuccess className="grid gap-4 sm:grid-cols-2">
              <div><Label htmlFor="password">নতুন পাসওয়ার্ড</Label><Input id="password" name="password" type="password" autoComplete="new-password" required minLength={8} maxLength={72} /><FieldError name="password" /></div>
              <div><Label htmlFor="confirm">নিশ্চিত করো</Label><Input id="confirm" name="confirm" type="password" autoComplete="new-password" required /><FieldError name="confirm" /></div>
              <div className="sm:col-span-2"><SubmitButton variant="outline">পাসওয়ার্ড পরিবর্তন</SubmitButton></div>
            </ActionForm>
          </CardContent>
        </Card>

        {profile.role === "student" && (
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2"><MessageSquareQuote className="size-5 text-brand" /> তোমার অভিজ্ঞতা জানাও</CardTitle>
              <CardDescription>অ্যাডমিন অনুমোদন করলে তোমার প্রদর্শন নাম ও স্কুলসহ মতামতটি হোমপেজে দেখানো হতে পারে।</CardDescription>
            </CardHeader>
            <CardContent>
              <ActionForm action={submitTestimonialAction} resetOnSuccess className="space-y-3">
                <Label htmlFor="body" className="sr-only">মতামত</Label>
                <Textarea id="body" name="body" required minLength={10} maxLength={600} placeholder="JayoVerse তোমার পড়াশোনায় কীভাবে সাহায্য করেছে?" />
                <FieldError name="body" />
                <SubmitButton variant="secondary">পাঠাও</SubmitButton>
              </ActionForm>
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}
