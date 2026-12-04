import Link from "next/link";
import { ChevronRight, ClipboardList } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Label, Select, Textarea } from "@/components/ui/form";
import { EmptyState, PageHeader } from "@/components/ui/misc";
import { ActionForm, FieldError, SubmitButton } from "@/components/action-form";
import { requireStaff } from "@/lib/auth";
import { db } from "@/lib/db";
import { createBank } from "@/lib/actions/admin";
import { bn } from "@/lib/utils";

export const metadata = { title: "প্রশ্ন ব্যাংক" };

export default async function AdminBanks() {
  const { profile, user } = await requireStaff();
  const supabase = await db();
  let sq = supabase.from("subjects").select("id, name").order("sort_order");
  if (profile.role === "teacher") {
    const { data: ts } = await supabase.from("teacher_subjects").select("subject_id").eq("teacher_id", user.id);
    sq = sq.in("id", (ts ?? []).map((t) => t.subject_id).concat("00000000-0000-0000-0000-000000000000"));
  }
  const [{ data: subjects }, { data: banks }, { data: chapters }] = await Promise.all([
    sq,
    supabase.from("question_banks").select("id, title, description, subjects(name), chapters(chapter_number, title), questions(count)").order("created_at", { ascending: false }),
    supabase.from("chapters").select("id, subject_id, chapter_number, title").order("chapter_number"),
  ]);
  return (
    <div>
      <PageHeader title="প্রশ্ন ব্যাংক" description="বিষয়/অধ্যায়ভিত্তিক প্রশ্ন ব্যাংক তৈরি করে সেখান থেকে পরীক্ষায় প্রশ্ন যোগ করুন। প্রশ্নের উত্তর শিক্ষার্থীরা কখনো আগে দেখতে পায় না।" />
      <div className="grid gap-6 xl:grid-cols-[1fr_400px]">
        <div>
          {!banks?.length ? <EmptyState icon={ClipboardList} title="কোনো প্রশ্ন ব্যাংক নেই" description="ডান পাশ থেকে প্রথম ব্যাংকটি তৈরি করুন।" /> : (
            <ul className="space-y-2">
              {(banks as any[]).map((b) => (
                <li key={b.id}><Link href={`/admin/questions/${b.id}`}><Card className="card-hover flex items-center gap-4 p-4">
                  <div className="flex-1"><p className="font-semibold">{b.title}</p><p className="text-xs text-ink-soft">{b.subjects?.name}{b.chapters ? ` · অধ্যায় ${bn(b.chapters.chapter_number)}` : ""} · {bn(b.questions?.[0]?.count ?? 0)}টি প্রশ্ন</p></div>
                  <ChevronRight className="size-5 text-ink-soft" />
                </Card></Link></li>
              ))}
            </ul>
          )}
        </div>
        <Card className="h-fit"><CardHeader><CardTitle>নতুন প্রশ্ন ব্যাংক</CardTitle></CardHeader><CardContent>
          {!subjects?.length ? <p className="text-sm text-ink-muted">আগে বিষয় যোগ / বরাদ্দ করতে হবে।</p> : (
            <ActionForm action={createBank} className="space-y-4">
              <div><Label htmlFor="title">নাম</Label><Input id="title" name="title" required maxLength={200} placeholder="যেমন: গণিত — অধ্যায় ১ MCQ" /><FieldError name="title" /></div>
              <div><Label htmlFor="subject_id">বিষয়</Label><Select id="subject_id" name="subject_id" required>{subjects.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</Select></div>
              <div><Label htmlFor="chapter_id">অধ্যায় (ঐচ্ছিক)</Label>
                <Select id="chapter_id" name="chapter_id" defaultValue=""><option value="">— একাধিক অধ্যায় —</option>
                  {subjects.map((s) => { const cs = (chapters ?? []).filter((c) => c.subject_id === s.id); return cs.length ? <optgroup key={s.id} label={s.name}>{cs.map((c) => <option key={c.id} value={c.id}>{bn(c.chapter_number)}. {c.title}</option>)}</optgroup> : null; })}
                </Select></div>
              <div><Label htmlFor="description">বিবরণ</Label><Textarea id="description" name="description" maxLength={1000} className="min-h-16" /></div>
              <SubmitButton>তৈরি করুন</SubmitButton>
            </ActionForm>
          )}
        </CardContent></Card>
      </div>
    </div>
  );
}
