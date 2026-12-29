import Link from "next/link";
import type { Metadata } from "next";
import { CalendarClock, ClipboardCheck, Clock, ListChecks } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/form";
import { EmptyState, PageHeader } from "@/components/ui/misc";
import { db } from "@/lib/db";
import { EXAM_CATEGORIES } from "@/lib/constants";
import { bn, formatDate } from "@/lib/utils";

export const metadata: Metadata = { title: "পরীক্ষা", description: "অধ্যায়ভিত্তিক, বিষয়ভিত্তিক, মডেল টেস্ট ও মক SSC পরীক্ষা।" };

export default async function ExamsPage({ searchParams }: { searchParams: Promise<{ category?: string; subject?: string }> }) {
  const sp = await searchParams;
  const supabase = await db();
  const { data: subjects } = await supabase.from("subjects").select("id, name").eq("is_published", true).order("sort_order");
  let q = supabase.from("exams").select("id, title, description, category, duration_minutes, question_count, mcq_count, cq_count, total_marks, starts_at, ends_at, subjects(name)")
    .eq("is_published", true).order("created_at", { ascending: true }).limit(500);
  if (sp.category && EXAM_CATEGORIES[sp.category]) q = q.eq("category", sp.category);
  if (sp.subject && /^[0-9a-f-]{36}$/i.test(sp.subject)) q = q.eq("subject_id", sp.subject);
  const { data: exams } = await q;
  const now = new Date().toISOString();

  return (
    <div className="container py-10">
      <PageHeader title="অনলাইন পরীক্ষা" description="MCQ + সৃজনশীল প্রশ্ন (CQ) — টাইমারসহ পরীক্ষা দাও, CQ লিখে বা খাতার ছবি তুলে জমা দাও।" />
      <form className="mb-6 grid gap-2 rounded-2xl border border-brand-100 p-3 sm:grid-cols-[1fr_1fr_auto]" action="/exams">
        <label htmlFor="category" className="sr-only">ধরন</label>
        <Select id="category" name="category" defaultValue={sp.category ?? ""}>
          <option value="">সব ধরনের পরীক্ষা</option>
          {Object.entries(EXAM_CATEGORIES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </Select>
        <label htmlFor="subject" className="sr-only">বিষয়</label>
        <Select id="subject" name="subject" defaultValue={sp.subject ?? ""}>
          <option value="">সব বিষয়</option>
          {(subjects ?? []).map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
        </Select>
        <Button type="submit">ফিল্টার করো</Button>
      </form>
      {!exams?.length ? <EmptyState icon={ClipboardCheck} title="কোনো পরীক্ষা পাওয়া যায়নি" description="শিক্ষকরা নতুন পরীক্ষা প্রকাশ করলে এখানে দেখা যাবে।" /> : (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {(exams as any[]).map((e) => {
            const upcoming = e.starts_at && e.starts_at > now;
            const ended = e.ends_at && e.ends_at <= now;
            return (
              <Link key={e.id} href={`/exams/${e.id}`}><Card className="card-hover flex h-full flex-col p-5">
                <div className="flex flex-wrap gap-2">
                  <Badge>{EXAM_CATEGORIES[e.category]}</Badge>
                  {upcoming && <Badge variant="info">আসন্ন</Badge>}
                  {ended && <Badge variant="outline">শেষ হয়েছে</Badge>}
                  {!upcoming && !ended && <Badge variant="solid">চলমান</Badge>}
                </div>
                <h2 className="mt-3 font-bold">{e.title}</h2>
                {e.subjects?.name && <p className="text-sm text-ink-soft">{e.subjects.name}</p>}
                <div className="mt-auto flex flex-wrap gap-x-4 gap-y-1 pt-4 text-xs text-ink-muted">
                  <span className="inline-flex items-center gap-1"><ListChecks className="size-3.5" />MCQ {bn(e.mcq_count ?? e.question_count)}টি{e.cq_count ? ` · CQ ${bn(e.cq_count)}টি` : ""} · {bn(e.total_marks)} নম্বর</span>
                  <span className="inline-flex items-center gap-1"><Clock className="size-3.5" />{bn(e.duration_minutes)} মিনিট</span>
                  {upcoming && <span className="inline-flex items-center gap-1"><CalendarClock className="size-3.5" />{formatDate(e.starts_at, true)}</span>}
                </div>
              </Card></Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
