import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { EmptyState, PageHeader } from "@/components/ui/misc";
import { SubjectIcon } from "@/components/site/subject-icon";
import { SubjectForm } from "@/components/admin/forms";
import { requireStaff } from "@/lib/auth";
import { db } from "@/lib/db";
import { createSubject } from "@/lib/actions/admin";
import { SUBJECT_GROUPS } from "@/lib/constants";
import { bn } from "@/lib/utils";

export const metadata = { title: "বিষয় ও অধ্যায়" };

export default async function AdminSubjects() {
  const { profile, user } = await requireStaff();
  const supabase = await db();
  let q = supabase.from("subjects").select("id, name, slug, icon, student_group, is_published, sort_order, chapters(count)").order("sort_order");
  if (profile.role === "teacher") {
    const { data: ts } = await supabase.from("teacher_subjects").select("subject_id").eq("teacher_id", user.id);
    q = q.in("id", (ts ?? []).map((t) => t.subject_id).concat("00000000-0000-0000-0000-000000000000"));
  }
  const { data: subjects } = await q;
  return (
    <div>
      <PageHeader title="বিষয় ও অধ্যায়" description="শিক্ষাক্রম অনুযায়ী বিষয় ও অধ্যায় সাজান। অধ্যায়ের নাম পাঠ্যবই মিলিয়ে লিখুন।" />
      <div className="grid gap-6 xl:grid-cols-[1fr_420px]">
        <div>
          {!subjects?.length ? <EmptyState title={profile.role === "teacher" ? "আপনাকে এখনো কোনো বিষয় বরাদ্দ দেওয়া হয়নি" : "কোনো বিষয় নেই"} description={profile.role === "teacher" ? "অ্যাডমিনকে বিষয় বরাদ্দ দিতে বলুন।" : undefined} /> : (
            <ul className="space-y-2">
              {(subjects as any[]).map((s) => (
                <li key={s.id}><Link href={`/admin/subjects/${s.id}`}><Card className="card-hover flex items-center gap-4 p-4">
                  <div className="rounded-xl bg-brand-soft p-2.5 text-brand"><SubjectIcon name={s.icon} className="size-5" /></div>
                  <div className="flex-1"><p className="font-semibold">{s.name}</p><p className="text-xs text-ink-soft">/{s.slug} · {SUBJECT_GROUPS[s.student_group]} · {bn(s.chapters?.[0]?.count ?? 0)}টি অধ্যায়</p></div>
                  {!s.is_published && <Badge variant="outline">অপ্রকাশিত</Badge>}
                  <ChevronRight className="size-5 text-ink-soft" />
                </Card></Link></li>
              ))}
            </ul>
          )}
        </div>
        {profile.role === "admin" && (
          <Card className="h-fit"><CardHeader><CardTitle>নতুন বিষয় যোগ করুন</CardTitle></CardHeader><CardContent><SubjectForm action={createSubject} submitLabel="বিষয় যোগ করুন" reset /></CardContent></Card>
        )}
      </div>
    </div>
  );
}
