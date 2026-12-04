import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ActionForm, SubmitButton } from "@/components/action-form";
import { DeleteButton } from "@/components/admin/common";
import { PageHeader } from "@/components/ui/misc";
import { requireAdmin } from "@/lib/auth";
import { db } from "@/lib/db";
import { moderateTestimonial, setLeaderboardEnabled } from "@/lib/actions/admin";
import { formatDate } from "@/lib/utils";

export const metadata = { title: "সেটিংস" };

export default async function Settings() {
  await requireAdmin();
  const supabase = await db();
  const [{ data: setting }, { data: testimonials }] = await Promise.all([
    supabase.from("site_settings").select("value").eq("key", "leaderboard_enabled").maybeSingle(),
    supabase.from("testimonials").select("*").order("created_at", { ascending: false }).limit(100),
  ]);
  const enabled = setting?.value !== false;
  return (
    <div className="max-w-4xl space-y-6">
      <PageHeader title="সেটিংস" />
      <Card>
        <CardHeader><CardTitle>লিডারবোর্ড</CardTitle><CardDescription>বন্ধ করলে শিক্ষার্থীরা লিডারবোর্ড দেখতে পাবে না।</CardDescription></CardHeader>
        <CardContent className="flex items-center gap-4">
          <Badge variant={enabled ? "default" : "outline"}>{enabled ? "চালু" : "বন্ধ"}</Badge>
          <ActionForm action={setLeaderboardEnabled.bind(null, !enabled)}><SubmitButton variant={enabled ? "outline" : "default"} size="sm">{enabled ? "বন্ধ করুন" : "চালু করুন"}</SubmitButton></ActionForm>
        </CardContent>
      </Card>
      <Card>
        <CardHeader><CardTitle>শিক্ষার্থীদের মতামত</CardTitle><CardDescription>শুধু অনুমোদিত মতামত হোমপেজে দেখানো হয়। কোনো মতামত বানিয়ে যোগ করা হয় না — শিক্ষার্থীরা প্রোফাইল থেকে জমা দেয়।</CardDescription></CardHeader>
        <CardContent>
          {!testimonials?.length ? <p className="text-sm text-ink-muted">এখনো কোনো মতামত জমা পড়েনি।</p> : (
            <ul className="divide-y divide-brand-100">
              {testimonials.map((t) => (
                <li key={t.id} className="py-4">
                  <div className="flex flex-wrap items-center gap-2 text-sm"><span className="font-semibold">{t.name}</span><span className="text-ink-soft">{t.school_name}</span><span className="text-xs text-ink-soft">{formatDate(t.created_at)}</span>{t.is_approved ? <Badge>অনুমোদিত</Badge> : <Badge variant="warning">অপেক্ষমাণ</Badge>}</div>
                  <p className="mt-1 text-ink-muted">{t.body}</p>
                  <div className="mt-2 flex gap-2">
                    <ActionForm action={moderateTestimonial.bind(null, t.id, t.is_approved ? "unapprove" : "approve")}><SubmitButton size="sm" variant={t.is_approved ? "outline" : "default"}>{t.is_approved ? "অনুমোদন বাতিল" : "অনুমোদন দিন"}</SubmitButton></ActionForm>
                    <DeleteButton action={moderateTestimonial.bind(null, t.id, "delete")} />
                  </div>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
