import Link from "next/link";
import type { Metadata } from "next";
import { BookOpen, CheckCircle2, ChevronLeft, ChevronRight, ClipboardCheck, FileText, Lightbulb, ListChecks, Lock, PenLine, Target } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { EmptyState, RichText } from "@/components/ui/misc";
import { ActionForm, SubmitButton } from "@/components/action-form";
import { db, orNotFound } from "@/lib/db";
import { getSession } from "@/lib/auth";
import { setChapterProgress } from "@/lib/actions/student";
import { EXAM_CATEGORIES, SECTION_KINDS } from "@/lib/constants";
import { bn, formatBytes, formatDate } from "@/lib/utils";

type Props = { params: Promise<{ slug: string; chapter: string }> };

async function load(slug: string, chapterNo: string) {
  const supabase = await db();
  const n = Number(chapterNo);
  if (!Number.isInteger(n)) return null;
  const { data: subject } = await supabase.from("subjects").select("id, name, slug").eq("slug", slug).maybeSingle();
  if (!subject) return null;
  const { data: chapter } = await supabase.from("chapters").select("*").eq("subject_id", subject.id).eq("chapter_number", n).maybeSingle();
  if (!chapter) return null;
  return { supabase, subject, chapter };
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug, chapter } = await params;
  const d = await load(slug, chapter);
  return { title: d ? `${d.chapter.title} — ${d.subject.name}` : "অধ্যায়", description: d?.chapter.summary ?? undefined };
}

const KIND_ICON = { explanation: BookOpen, concept: Lightbulb, example: ListChecks, short_question: PenLine, creative_question: PenLine } as const;

export default async function ChapterPage({ params }: Props) {
  const { slug, chapter: chapterNo } = await params;
  const { supabase, subject, chapter } = orNotFound(await load(slug, chapterNo));
  const { user } = await getSession();

  const [{ data: sections }, { data: siblings }, { data: exams }, materials, progress] = await Promise.all([
    supabase.from("chapter_sections").select("*").eq("chapter_id", chapter.id).order("sort_order"),
    supabase.from("chapters").select("chapter_number, title").eq("subject_id", subject.id).eq("is_published", true).order("chapter_number"),
    supabase.from("exams").select("id, title, category, duration_minutes, question_count").eq("chapter_id", chapter.id).eq("is_published", true),
    user ? supabase.from("study_materials").select("id, title, file_size, mime_type, created_at").eq("chapter_id", chapter.id).eq("is_published", true).order("created_at", { ascending: false })
      : Promise.resolve({ data: null }),
    user ? supabase.from("student_progress").select("status").eq("user_id", user.id).eq("chapter_id", chapter.id).maybeSingle() : Promise.resolve({ data: null }),
  ]);

  const objectives = (chapter.objectives ?? "").split("\n").map((s: string) => s.trim()).filter(Boolean);
  const grouped = Object.keys(SECTION_KINDS).map((k) => ({ kind: k, items: (sections ?? []).filter((s) => s.kind === k) })).filter((g) => g.items.length);
  const idx = (siblings ?? []).findIndex((c) => c.chapter_number === chapter.chapter_number);
  const prev = idx > 0 ? siblings![idx - 1] : null;
  const next = idx >= 0 && idx < (siblings?.length ?? 0) - 1 ? siblings![idx + 1] : null;
  const path = `/subjects/${subject.slug}/${chapter.chapter_number}`;
  const status = progress.data?.status as string | undefined;

  return (
    <div className="container py-10">
      <nav aria-label="breadcrumb" className="mb-4 flex flex-wrap items-center gap-1 text-sm text-ink-soft">
        <Link href="/subjects" className="hover:text-brand">বিষয়সমূহ</Link><ChevronRight className="size-4" />
        <Link href={`/subjects/${subject.slug}`} className="hover:text-brand">{subject.name}</Link><ChevronRight className="size-4" />
        <span className="text-ink">অধ্যায় {bn(chapter.chapter_number)}</span>
      </nav>

      <div className="grid gap-8 lg:grid-cols-[1fr_300px]">
        <article>
          <header className="mb-6">
            <Badge>অধ্যায় {bn(chapter.chapter_number)}</Badge>
            <h1 className="mt-2 text-2xl font-bold md:text-3xl">{chapter.title}</h1>
            {chapter.summary && <p className="mt-2 text-lg text-ink-muted">{chapter.summary}</p>}
          </header>

          {objectives.length > 0 && (
            <Card className="mb-6 bg-brand-soft">
              <CardHeader><CardTitle className="flex items-center gap-2"><Target className="size-5 text-brand" /> শিখনফল</CardTitle></CardHeader>
              <CardContent>
                <ul className="space-y-2">
                  {objectives.map((o: string, i: number) => <li key={i} className="flex gap-2"><CheckCircle2 className="mt-1 size-4 shrink-0 text-brand-light" />{o}</li>)}
                </ul>
              </CardContent>
            </Card>
          )}

          {grouped.length === 0 ? (
            <EmptyState title="এই অধ্যায়ের বিস্তারিত কনটেন্ট শিগগিরই আসছে" description="এর মধ্যে নোট ও অনুশীলন পরীক্ষা দেখে নিতে পারো।" />
          ) : (
            <div className="space-y-8">
              {grouped.map((g) => {
                const Icon = KIND_ICON[g.kind as keyof typeof KIND_ICON];
                return (
                  <section key={g.kind} aria-labelledby={`sec-${g.kind}`}>
                    <h2 id={`sec-${g.kind}`} className="mb-3 flex items-center gap-2 text-xl font-bold"><Icon className="size-5 text-brand" /> {SECTION_KINDS[g.kind]}</h2>
                    <div className="space-y-3">
                      {g.items.map((s, i) => (
                        g.kind === "short_question" || g.kind === "creative_question" ? (
                          <details key={s.id} className="group rounded-xl border border-brand-100 bg-white p-4 open:shadow-card">
                            <summary className="cursor-pointer list-none font-semibold marker:hidden">
                              <span className="mr-2 text-brand">{bn(i + 1)}.</span>{s.title}
                              <span className="ml-2 text-xs font-normal text-brand-light group-open:hidden">(উত্তর দেখো)</span>
                            </summary>
                            <RichText text={s.body} className="mt-3 border-t border-brand-100 pt-3 text-ink-muted" />
                          </details>
                        ) : (
                          <Card key={s.id} className="p-5">
                            <h3 className="mb-2 font-bold">{s.title}</h3>
                            <RichText text={s.body} />
                          </Card>
                        )
                      ))}
                    </div>
                  </section>
                );
              })}
            </div>
          )}

          <div className="mt-10 flex justify-between gap-3 border-t border-brand-100 pt-6">
            {prev ? <Link className={buttonVariants({ variant: "outline" })} href={`/subjects/${subject.slug}/${prev.chapter_number}`}><ChevronLeft /> আগের অধ্যায়</Link> : <span />}
            {next ? <Link className={buttonVariants({ variant: "outline" })} href={`/subjects/${subject.slug}/${next.chapter_number}`}>পরের অধ্যায় <ChevronRight /></Link> : <span />}
          </div>
        </article>

        <aside className="space-y-5">
          <Card className="p-5">
            <h2 className="mb-3 font-bold">তোমার অগ্রগতি</h2>
            {user ? (
              status === "completed" ? (
                <div className="space-y-3">
                  <p className="flex items-center gap-2 text-sm font-semibold text-brand"><CheckCircle2 className="size-5" /> সম্পন্ন করেছ</p>
                  <ActionForm action={setChapterProgress.bind(null, chapter.id, "reset", path)}><SubmitButton variant="ghost" size="sm">চিহ্ন সরাও</SubmitButton></ActionForm>
                </div>
              ) : (
                <ActionForm action={setChapterProgress.bind(null, chapter.id, "completed", path)}>
                  <SubmitButton className="w-full"><CheckCircle2 /> সম্পন্ন হিসেবে চিহ্নিত করো</SubmitButton>
                </ActionForm>
              )
            ) : (
              <p className="text-sm text-ink-muted"><Link href={`/login?next=${path}`} className="font-semibold text-brand">লগইন করো</Link> — অগ্রগতি সংরক্ষণ করতে।</p>
            )}
          </Card>

          <Card className="p-5">
            <h2 className="mb-3 flex items-center gap-2 font-bold"><FileText className="size-4 text-brand" /> PDF নোট</h2>
            {!user ? (
              <p className="flex items-start gap-2 text-sm text-ink-muted"><Lock className="mt-0.5 size-4 shrink-0" /><span>নোট ডাউনলোড করতে <Link href={`/login?next=${path}`} className="font-semibold text-brand">লগইন করো</Link>।</span></p>
            ) : !materials.data?.length ? (
              <p className="text-sm text-ink-muted">এই অধ্যায়ের কোনো নোট এখনো আপলোড হয়নি।</p>
            ) : (
              <ul className="space-y-2">
                {materials.data.map((m) => (
                  <li key={m.id}><Link href={`/materials/${m.id}`} className="block rounded-lg p-2 text-sm hover:bg-brand-soft">
                    <span className="font-medium">{m.title}</span>
                    <span className="block text-xs text-ink-soft">{formatBytes(m.file_size)} · {formatDate(m.created_at)}</span>
                  </Link></li>
                ))}
              </ul>
            )}
          </Card>

          <Card className="p-5">
            <h2 className="mb-3 flex items-center gap-2 font-bold"><ClipboardCheck className="size-4 text-brand" /> MCQ অনুশীলন ও পরীক্ষা</h2>
            {!exams?.length ? <p className="text-sm text-ink-muted">এই অধ্যায়ের পরীক্ষা শিগগিরই আসছে।</p> : (
              <ul className="space-y-2">
                {exams.map((e) => (
                  <li key={e.id}><Link href={`/exams/${e.id}`} className="block rounded-lg p-2 text-sm hover:bg-brand-soft">
                    <span className="font-medium">{e.title}</span>
                    <span className="block text-xs text-ink-soft">{EXAM_CATEGORIES[e.category]} · {bn(e.question_count)}টি প্রশ্ন · {bn(e.duration_minutes)} মিনিট</span>
                  </Link></li>
                ))}
              </ul>
            )}
          </Card>
        </aside>
      </div>
    </div>
  );
}
