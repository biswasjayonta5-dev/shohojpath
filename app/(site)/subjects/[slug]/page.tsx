import Link from "next/link";
import type { Metadata } from "next";
import { ChevronRight, ClipboardCheck, Crown, FileText, ListOrdered, Lock } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { EmptyState, Progress } from "@/components/ui/misc";
import { SubjectIcon } from "@/components/site/subject-icon";
import { db, orNotFound } from "@/lib/db";
import { getSession } from "@/lib/auth";
import { EXAM_CATEGORIES, SUBJECT_GROUPS } from "@/lib/constants";
import { bn } from "@/lib/utils";

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const supabase = await db();
  const { data } = await supabase.from("subjects").select("name, description").eq("slug", slug).maybeSingle();
  return { title: data?.name ?? "বিষয়", description: data?.description ?? undefined };
}

export default async function SubjectPage({ params }: Props) {
  const { slug } = await params;
  const supabase = await db();
  const subject = orNotFound((await supabase.from("subjects").select("*").eq("slug", slug).maybeSingle()).data);
  const { user } = await getSession();

  const [{ data: chapters }, { data: exams }, { data: materials }, progress] = await Promise.all([
    supabase.from("chapters").select("id, chapter_number, title, summary").eq("subject_id", subject.id).eq("is_published", true).order("chapter_number"),
    supabase.from("exams").select("id, title, category, duration_minutes, question_count, mcq_count, cq_count").eq("subject_id", subject.id).eq("is_published", true).order("created_at", { ascending: true }).limit(40),
    supabase.from("study_materials").select("id, title, file_name, file_size, is_important, is_premium, created_at").eq("subject_id", subject.id).eq("is_published", true).order("created_at", { ascending: false }).limit(12),
    user ? supabase.from("student_progress").select("chapter_id, status").eq("user_id", user.id) : Promise.resolve({ data: [] as { chapter_id: string; status: string }[] }),
  ]);
  const done = new Set((progress.data ?? []).filter((p) => p.status === "completed").map((p) => p.chapter_id));
  const total = chapters?.length ?? 0;
  const completed = (chapters ?? []).filter((c) => done.has(c.id)).length;

  return (
    <div className="container py-10">
      <nav aria-label="breadcrumb" className="mb-4 flex items-center gap-1 text-sm text-ink-soft">
        <Link href="/subjects" className="hover:text-brand">বিষয়সমূহ</Link><ChevronRight className="size-4" /><span className="text-ink">{subject.name}</span>
      </nav>
      <div className="mb-8 flex flex-col gap-5 rounded-2xl bg-brand-soft p-6 md:flex-row md:items-center">
        <div className="h-fit w-fit rounded-2xl bg-brand p-4 text-white"><SubjectIcon name={subject.icon} className="size-8" /></div>
        <div className="flex-1">
          <h1 className="text-2xl font-bold md:text-3xl">{subject.name}</h1>
          <p className="mt-1 text-ink-muted">{subject.description || `${SUBJECT_GROUPS[subject.student_group]} · ${bn(total)}টি অধ্যায়`}</p>
          {user && total > 0 && (
            <div className="mt-3 max-w-sm">
              <div className="mb-1 flex justify-between text-xs text-ink-muted"><span>তোমার অগ্রগতি</span><span>{bn(completed)}/{bn(total)} অধ্যায়</span></div>
              <Progress value={(completed / total) * 100} />
            </div>
          )}
        </div>
        <Link href={`/materials?subject=${subject.id}`} className="inline-flex items-center gap-2 rounded-xl bg-white px-4 py-2.5 text-sm font-semibold text-brand shadow-sm hover:bg-brand-100">
          <FileText className="size-4" /> নোট ও PDF
        </Link>
      </div>

      <div className="grid gap-8 lg:grid-cols-3">
        <section className="lg:col-span-2" aria-labelledby="chapters-heading">
          <h2 id="chapters-heading" className="mb-4 flex items-center gap-2 text-xl font-bold"><ListOrdered className="size-5 text-brand" /> অধ্যায়সমূহ</h2>
          {!chapters?.length ? (
            <EmptyState title="এখনো কোনো অধ্যায় যোগ করা হয়নি" description="শিক্ষকরা অধ্যায় যোগ করলে এখানে দেখা যাবে।" />
          ) : (
            <ol className="space-y-3">
              {chapters.map((c) => (
                <li key={c.id}>
                  <Link href={`/subjects/${subject.slug}/${c.chapter_number}`}>
                    <Card className="card-hover flex items-center gap-4 p-4">
                      <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-brand-soft font-bold text-brand">{bn(c.chapter_number)}</span>
                      <div className="min-w-0 flex-1">
                        <h3 className="font-semibold text-ink">{c.title}</h3>
                        {c.summary && <p className="truncate text-sm text-ink-muted">{c.summary}</p>}
                      </div>
                      {done.has(c.id) && <Badge>সম্পন্ন</Badge>}
                      <ChevronRight className="size-5 text-ink-soft" aria-hidden />
                    </Card>
                  </Link>
                </li>
              ))}
            </ol>
          )}
        </section>
        <aside aria-labelledby="exams-heading">
          {!!materials?.length && (
            <div className="mb-8">
              <h2 className="mb-4 flex items-center gap-2 text-xl font-bold"><FileText className="size-5 text-brand" /> বই ও PDF</h2>
              <ul className="space-y-3">
                {(materials as any[]).map((m) => (
                  <li key={m.id}>
                    <Link href={`/materials/${m.id}`} className="block rounded-xl border border-brand-100 p-4 hover:bg-brand-soft">
                      <p className="font-semibold text-ink">{m.title}</p>
                      <p className="mt-1 text-xs text-ink-soft">{m.file_name}</p>
                      {m.is_premium && <Badge className="mt-2 bg-amber-500 text-white"><Crown className="size-3" /> Premium <Lock className="size-3" /></Badge>}
                      {m.is_important && <Badge variant="warning" className="mt-2">গুরুত্বপূর্ণ</Badge>}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          )}
          <h2 id="exams-heading" className="mb-4 flex items-center gap-2 text-xl font-bold"><ClipboardCheck className="size-5 text-brand" /> পরীক্ষা</h2>
          {!exams?.length ? (
            <p className="rounded-xl border border-dashed border-brand-200 p-4 text-sm text-ink-muted">এই বিষয়ে এখনো কোনো পরীক্ষা নেই।</p>
          ) : (
            <ul className="space-y-3">
              {exams.map((e) => (
                <li key={e.id}>
                  <Link href={`/exams/${e.id}`} className="block rounded-xl border border-brand-100 p-4 hover:bg-brand-soft">
                    <Badge variant="outline">{EXAM_CATEGORIES[e.category]}</Badge>
                    <p className="mt-2 font-semibold">{e.title}</p>
                    <p className="text-xs text-ink-soft">MCQ {bn(e.mcq_count ?? e.question_count)}টি{e.cq_count ? ` · CQ ${bn(e.cq_count)}টি` : ""} · {bn(e.duration_minutes)} মিনিট</p>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </aside>
      </div>
    </div>
  );
}
