import Link from "next/link";
import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { ArrowDownRight, ArrowRight, ArrowUpRight, Award, BookOpen, CheckCircle2, Clock, Hourglass, Lightbulb, MinusCircle, Target, XCircle } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { RichText, StatCard } from "@/components/ui/misc";
import { AccuracyBarChart, AnswerBreakdownChart, ScoreTrendChart } from "@/components/charts/charts";
import { AiMarkingTrigger, AiRetryButton } from "@/components/exam/ai-marking";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { bn, cn, formatDate, formatDuration } from "@/lib/utils";

export const metadata: Metadata = { title: "ফলাফল", robots: { index: false } };

type RQ = {
  id: string; type: string; body: string; marks: number; topic: string | null;
  chapter_id: string | null; chapter_title: string | null; chapter_number: number | null; subject_name: string | null; subject_slug: string | null;
  options: { id: string; text: string }[]; selected: string[]; text_answer: string | null; answer_images?: string[];
  is_correct: boolean | null; marks_awarded: number | null; needs_review: boolean; feedback: string | null;
  reviewed_by?: string | null; ai_status?: string; ai_marks?: number | null; ai_feedback?: string | null;
  ai_part_marks?: { label: string; max: number; marks: number; feedback: string }[] | null;
  ai_confidence?: number | null; ai_flagged?: boolean; ai_attempts?: number;
  correct_options: string[] | null; explanation: string | null; model_answer: string | null;
};
const LETTERS = ["ক", "খ", "গ", "ঘ", "ঙ", "চ", "ছ", "জ"];

export default async function ResultDetailPage({ params }: { params: Promise<{ attemptId: string }> }) {
  const { attemptId } = await params;
  const { user } = await requireUser(`/results/${attemptId}`);
  if (!/^[0-9a-f-]{36}$/i.test(attemptId)) notFound();
  const supabase = await db();
  const { data, error } = await supabase.rpc("get_attempt_review", { p_attempt_id: attemptId });
  if (error || !data) notFound();
  const rv = data as any;
  if (rv.status === "in_progress") redirect("/dashboard");

  if (!rv.published) {
    return (
      <div className="container max-w-2xl py-16 text-center">
        <Hourglass className="mx-auto size-12 text-amber-500" />
        <h1 className="mt-4 text-2xl font-bold">{rv.exam?.title}</h1>
        <p className="mt-2 text-ink-muted">তোমার উত্তরপত্র জমা হয়েছে{rv.submitted_at ? ` (${formatDate(rv.submitted_at, true)})` : ""}।</p>
        <p className="mt-1 text-ink-muted">{rv.pending_review > 0 ? `${bn(rv.pending_review)}টি লিখিত উত্তর শিক্ষক মূল্যায়ন করছেন। মূল্যায়ন শেষে ফলাফল প্রকাশিত হবে।` : "শিক্ষক ফলাফল প্রকাশ করলে এখানে দেখা যাবে।"}</p>
        <Link href="/results" className={cn(buttonVariants({ variant: "outline" }), "mt-6")}>সব ফলাফল</Link>
      </div>
    );
  }

  const r = rv.result;
  const qs = rv.questions as RQ[];
  const pendingCq = Number(r.pending_review_count ?? 0);
  const mcqQs = qs.filter((q) => q.type === "mcq_single" || q.type === "mcq_multi");
  const cqQs = qs.filter((q) => q.type !== "mcq_single" && q.type !== "mcq_multi");
  const sumMarks = (list: RQ[]) => list.reduce((t, q) => t + Number(q.marks), 0);
  const sumGot = (list: RQ[]) => list.reduce((t, q) => t + Math.max(0, Number(q.marks_awarded ?? 0)), 0);
  const photoPaths = qs.flatMap((q) => q.answer_images ?? []);
  const { data: signed } = photoPaths.length
    ? await supabase.storage.from("cq-answers").createSignedUrls(photoPaths, 3600)
    : { data: [] as { path: string; signedUrl: string }[] };
  const photoUrl = new Map<string, string>((signed ?? []).flatMap((d) => (d.signedUrl ? [[d.path, d.signedUrl] as [string, string]] : [])));
  const pct = Number(r.percentage);
  const passed = pct >= Number(rv.exam.pass_percentage);

  // Chapter-wise & subject-wise performance (marks earned / available)
  const agg = (key: (q: RQ) => string | null) => {
    const m = new Map<string, { got: number; total: number; q: RQ }>();
    for (const q of qs) {
      if (q.needs_review) continue;
      const k = key(q) ?? "সাধারণ";
      const e = m.get(k) ?? { got: 0, total: 0, q };
      e.got += Math.max(0, Number(q.marks_awarded ?? 0));
      e.total += Number(q.marks);
      m.set(k, e);
    }
    return [...m.entries()].map(([label, v]) => ({ label, accuracy: v.total ? Math.round((v.got / v.total) * 1000) / 10 : 0, q: v.q }));
  };
  const byChapter = agg((q) => (q.chapter_number != null ? `অধ্যায় ${bn(q.chapter_number)}` : null));
  const bySubject = agg((q) => q.subject_name);
  const byTopic = agg((q) => q.topic || (q.chapter_title ?? null)).sort((a, b) => a.accuracy - b.accuracy);
  const weak = byTopic.filter((t) => t.accuracy < 60);

  // Previous exam comparison
  const { data: history } = await supabase.from("results").select("attempt_id, percentage, created_at").eq("user_id", user.id).order("created_at", { ascending: true }).limit(200);
  const hist = history ?? [];
  const idx = hist.findIndex((h) => h.attempt_id === attemptId);
  const prev = idx > 0 ? hist[idx - 1] : null;
  const delta = prev ? pct - Number(prev.percentage) : null;
  const trend = hist.slice(Math.max(0, idx - 9), idx + 1).map((h, i) => ({ label: bn(i + 1), percentage: Number(h.percentage) }));

  return (
    <div className="container py-8">
      <div className="mb-6 flex flex-col gap-4 rounded-2xl bg-brand p-6 text-white md:flex-row md:items-center md:justify-between">
        <div>
          <p className="text-white/80">ফলাফল · প্রচেষ্টা {bn(rv.attempt.attempt_no)}</p>
          <h1 className="text-2xl font-bold">{rv.exam.title}</h1>
          <p className="text-sm text-white/80">জমা: {formatDate(rv.attempt.submitted_at, true)}{rv.attempt.auto_submitted ? " (সময় শেষে স্বয়ংক্রিয়)" : ""}</p>
        </div>
        <div className="text-left md:text-right">
          <p className="text-4xl font-bold">{bn(pct)}%</p>
          {pendingCq > 0
            ? <Badge className="bg-amber-100 text-amber-800">CQ মূল্যায়নের অপেক্ষায় ({bn(pendingCq)}টি)</Badge>
            : <Badge className={passed ? "bg-white text-brand" : "bg-red-100 text-red-700"}>{passed ? "উত্তীর্ণ" : "আরও অনুশীলন দরকার"}</Badge>}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard icon={Award} label="প্রাপ্ত নম্বর" value={`${bn(r.obtained_marks)} / ${bn(r.total_marks)}`} />
        <StatCard icon={CheckCircle2} label="সঠিক / ভুল" value={`${bn(r.correct_count)} / ${bn(r.incorrect_count)}`} hint={Number(rv.exam.negative_marking) > 0 ? `প্রতি ভুলে −${bn(rv.exam.negative_marking)}` : undefined} />
        <StatCard icon={MinusCircle} label="উত্তর দেওয়া হয়নি" value={bn(r.unanswered_count)} />
        <StatCard icon={Clock} label="ব্যয়িত সময়" value={formatDuration(r.time_spent_seconds)} hint={`নির্ধারিত ${bn(rv.exam.duration_minutes)} মিনিট`} />
      </div>

      <AiMarkingTrigger attemptId={attemptId} items={cqQs.map((q) => ({ questionId: q.id, status: q.ai_status ?? "none", attempts: q.ai_attempts ?? 0 }))} />

      {cqQs.length > 0 && (
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <div className="rounded-2xl border border-brand-100 bg-white p-4">
            <p className="text-sm font-semibold">MCQ অংশ</p>
            <p className="mt-1 text-2xl font-bold">{bn(sumGot(mcqQs))} / {bn(sumMarks(mcqQs))}</p>
            <p className="text-xs text-ink-soft">{bn(mcqQs.length)}টি MCQ · সঠিক {bn(r.correct_count)} · ভুল {bn(r.incorrect_count)}</p>
          </div>
          <div className="rounded-2xl border border-brand-100 bg-white p-4">
            <p className="text-sm font-semibold">সৃজনশীল প্রশ্ন (CQ) অংশ</p>
            <p className="mt-1 text-2xl font-bold">{pendingCq > 0 ? (cqQs.some((q) => q.ai_status === "pending" || q.ai_status === "marking") ? "AI খাতা দেখছে…" : "মূল্যায়নের অপেক্ষায়") : `${bn(sumGot(cqQs))} / ${bn(sumMarks(cqQs))}`}</p>
            <p className="text-xs text-ink-soft">{bn(cqQs.length)}টি CQ · মোট {bn(sumMarks(cqQs))} নম্বর{pendingCq > 0 ? " · AI/শিক্ষক নম্বর দিলে মোট নম্বর হালনাগাদ হবে" : cqQs.some((q) => q.ai_status === "done" && !q.reviewed_by) ? " · AI মূল্যায়নসহ" : ""}</p>
          </div>
        </div>
      )}

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <Card><CardHeader><CardTitle>উত্তরের বিশ্লেষণ</CardTitle></CardHeader><CardContent>
          <AnswerBreakdownChart correct={r.correct_count} incorrect={r.incorrect_count} unanswered={r.unanswered_count} />
        </CardContent></Card>
        <Card><CardHeader><CardTitle>আগের পরীক্ষার সঙ্গে তুলনা</CardTitle></CardHeader><CardContent>
          {delta === null ? <p className="text-sm text-ink-muted">এটি তোমার প্রথম প্রকাশিত ফলাফল। পরের পরীক্ষাগুলোতে এখানে তুলনা দেখাবে।</p> : (
            <>
              <p className={cn("mb-3 flex items-center gap-1 font-semibold", delta >= 0 ? "text-brand" : "text-red-600")}>
                {delta >= 0 ? <ArrowUpRight className="size-5" /> : <ArrowDownRight className="size-5" />}
                আগের পরীক্ষার চেয়ে {bn(Math.abs(Math.round(delta * 10) / 10))}% {delta >= 0 ? "বেশি" : "কম"}
              </p>
              {trend.length >= 2 && <ScoreTrendChart data={trend} height={180} />}
            </>
          )}
        </CardContent></Card>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <Card><CardHeader><CardTitle className="flex items-center gap-2"><BookOpen className="size-5 text-brand" /> অধ্যায়ভিত্তিক পারফরম্যান্স</CardTitle></CardHeader><CardContent>
          {byChapter.length ? <AccuracyBarChart data={byChapter} /> : <p className="text-sm text-ink-muted">তথ্য নেই।</p>}
        </CardContent></Card>
        <Card><CardHeader><CardTitle className="flex items-center gap-2"><Target className="size-5 text-amber-500" /> উন্নতির পরামর্শ</CardTitle></CardHeader><CardContent>
          {bySubject.length > 1 && <div className="mb-4"><p className="mb-2 text-sm font-semibold">বিষয়ভিত্তিক</p><AccuracyBarChart data={bySubject} /></div>}
          {weak.length === 0 ? (
            <p className="flex items-start gap-2 text-sm text-ink-muted"><Lightbulb className="mt-0.5 size-4 shrink-0 text-brand" /> চমৎকার! সব টপিকে ৬০% বা তার বেশি সঠিক। কঠিন মডেল টেস্ট দিয়ে নিজেকে আরও যাচাই করো।</p>
          ) : (
            <ul className="space-y-3">
              {weak.slice(0, 6).map((w) => (
                <li key={w.label} className="rounded-xl bg-amber-50 p-3 text-sm">
                  <p className="font-semibold text-amber-900">{w.label} — {bn(w.accuracy)}%</p>
                  <p className="mt-0.5 text-amber-800">এই অংশটি আবার পড়ো, তারপর একই অধ্যায়ের অনুশীলন পরীক্ষা দাও।</p>
                  {w.q.subject_slug && w.q.chapter_number != null && (
                    <Link href={`/subjects/${w.q.subject_slug}/${w.q.chapter_number}`} className="mt-1 inline-flex items-center gap-1 font-semibold text-brand hover:underline">অধ্যায়টি পড়ো <ArrowRight className="size-3.5" /></Link>
                  )}
                </li>
              ))}
            </ul>
          )}
        </CardContent></Card>
      </div>

      <section className="mt-8" aria-labelledby="review-heading">
        <h2 id="review-heading" className="mb-4 text-xl font-bold">উত্তরপত্র পর্যালোচনা</h2>
        {!rv.show_keys && (
          <p className="mb-4 rounded-xl bg-brand-soft px-4 py-3 text-sm text-ink-muted">
            {rv.exam.answer_visibility === "after_end" ? `সঠিক উত্তর ও ব্যাখ্যা পরীক্ষার সময় শেষ হলে (${formatDate(rv.exam.ends_at, true)}) দেখা যাবে।` : "এই পরীক্ষার সঠিক উত্তর দেখানো হয় না।"}
          </p>
        )}
        <ol className="space-y-4">
          {qs.map((q, i) => {
            const objective = q.type === "mcq_single" || q.type === "mcq_multi";
            const state = q.needs_review ? "review" : objective ? (q.selected.length === 0 ? "skip" : q.is_correct ? "right" : "wrong") : (q.text_answer || q.answer_images?.length ? "written" : "skip");
            return (
              <li key={q.id}><Card className={cn("p-5", state === "right" && "border-l-4 border-l-brand-light", state === "wrong" && "border-l-4 border-l-red-400")}>
                <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-sm">
                  <span className="font-semibold text-brand">প্রশ্ন {bn(i + 1)} · {objective ? "MCQ" : "সৃজনশীল প্রশ্ন (CQ)"}{q.topic ? ` · ${q.topic}` : ""}</span>
                  <span className="flex items-center gap-2">
                    {state === "right" && <Badge><CheckCircle2 className="size-3" /> সঠিক</Badge>}
                    {state === "wrong" && <Badge variant="danger"><XCircle className="size-3" /> ভুল</Badge>}
                    {state === "skip" && <Badge variant="outline">উত্তর দেওয়া হয়নি</Badge>}
                    {state === "review" && (q.ai_status === "failed"
                      ? <Badge variant="warning">AI মূল্যায়ন হয়নি — শিক্ষক দেখবেন</Badge>
                      : <Badge variant="warning">AI খাতা দেখছে…</Badge>)}
                    {!objective && q.reviewed_by && <Badge>শিক্ষক মূল্যায়ন</Badge>}
                    {!objective && !q.reviewed_by && q.ai_status === "done" && <Badge className="bg-sky-100 text-sky-800">AI মূল্যায়ন</Badge>}
                    {!objective && q.ai_status === "blank" && <Badge variant="outline">উত্তর দেওয়া হয়নি</Badge>}
                    <span className="text-ink-soft">{q.marks_awarded != null ? bn(q.marks_awarded) : "—"}/{bn(q.marks)}</span>
                  </span>
                </div>
                <p className="whitespace-pre-line font-medium">{q.body}</p>
                {objective ? (
                  <ul className="mt-3 space-y-2">
                    {q.options.map((o, oi) => {
                      const chosen = q.selected.includes(o.id);
                      const correct = q.correct_options?.includes(o.id);
                      return (
                        <li key={o.id} className={cn("flex items-start gap-3 rounded-lg border px-3 py-2 text-sm",
                          correct ? "border-brand-light bg-brand-soft" : chosen ? "border-red-300 bg-red-50" : "border-brand-100")}>
                          <span className="font-bold">{LETTERS[oi]}.</span><span className="flex-1">{o.text}</span>
                          {chosen && <span className="text-xs font-semibold">{correct ? "তোমার উত্তর ✓" : "তোমার উত্তর"}</span>}
                          {!chosen && correct && <span className="text-xs font-semibold text-brand">সঠিক উত্তর</span>}
                        </li>
                      );
                    })}
                  </ul>
                ) : (
                  <div className="mt-3 rounded-lg bg-brand-soft/60 p-3 text-sm">
                    <p className="mb-1 font-semibold">তোমার জমা দেওয়া উত্তর:</p>
                    {q.text_answer && <p className="whitespace-pre-line text-ink-muted">{q.text_answer}</p>}
                    {!!q.answer_images?.length && (
                      <ul className="mt-2 grid grid-cols-3 gap-2 sm:grid-cols-4">
                        {q.answer_images.map((path, pi) => (
                          <li key={path} className="overflow-hidden rounded-lg border border-brand-100 bg-white">
                            {photoUrl.get(path)
                              ? <a href={photoUrl.get(path)} target="_blank" rel="noreferrer"><img src={photoUrl.get(path)} alt={`CQ উত্তরের ছবি ${bn(pi + 1)}`} className="aspect-[3/4] w-full object-cover" /></a>
                              : <div className="flex aspect-[3/4] items-center justify-center text-xs text-ink-soft">ছবি {bn(pi + 1)}</div>}
                          </li>
                        ))}
                      </ul>
                    )}
                    {!q.text_answer && !q.answer_images?.length && <p className="text-ink-muted">— (উত্তর দেওয়া হয়নি)</p>}
                  </div>
                )}
                {!objective && (q.ai_status === "done" || q.ai_status === "blank") && (
                  <div className="mt-3 rounded-lg bg-sky-50 p-3 text-sm text-sky-950">
                    <p className="font-semibold">AI মূল্যায়ন{q.ai_marks != null ? `: ${bn(q.ai_marks)}/${bn(q.marks)}` : ""}{q.reviewed_by ? " (শিক্ষকের নম্বরই চূড়ান্ত)" : ""}</p>
                    {!!q.ai_part_marks?.length && (
                      <ul className="mt-2 space-y-1.5">
                        {q.ai_part_marks.map((part) => (
                          <li key={part.label}><strong>{part.label}. {bn(part.marks)}/{bn(part.max)}</strong>{part.feedback ? ` — ${part.feedback}` : ""}</li>
                        ))}
                      </ul>
                    )}
                    {q.ai_feedback && <p className="mt-2">{q.ai_feedback}</p>}
                    {q.ai_flagged && !q.reviewed_by && <p className="mt-2 text-amber-800">ছবি/লেখা কিছুটা অস্পষ্ট ছিল, তাই এই মূল্যায়ন শিক্ষক আবার দেখতে পারেন — শিক্ষক নম্বর বদলালে মোট নম্বর হালনাগাদ হবে।</p>}
                  </div>
                )}
                {!objective && q.ai_status === "failed" && !q.reviewed_by && (
                  <div className="mt-3 flex flex-wrap items-center gap-3 rounded-lg bg-amber-50 p-3 text-sm text-amber-900">
                    <span>AI এই মুহূর্তে খাতা দেখতে পারেনি। তোমার উত্তর জমা আছে — শিক্ষক মূল্যায়ন করবেন।</span>
                    {(q.ai_attempts ?? 0) < 2 && <AiRetryButton attemptId={attemptId} questionId={q.id} />}
                  </div>
                )}
                {q.feedback && <p className="mt-3 rounded-lg bg-emerald-50 p-3 text-sm text-emerald-950"><strong>শিক্ষকের মন্তব্য:</strong> {q.feedback}</p>}
                {q.explanation && <div className="mt-3 rounded-lg border border-brand-100 p-3 text-sm"><p className="mb-1 flex items-center gap-1 font-semibold text-brand"><Lightbulb className="size-4" /> ব্যাখ্যা</p><RichText text={q.explanation} className="text-ink-muted" /></div>}
                {q.model_answer && <details className="mt-3 text-sm"><summary className="cursor-pointer font-semibold text-brand">নমুনা উত্তর (মডেল উত্তর) দেখো — নিজের উত্তরের সঙ্গে মিলিয়ে নাও</summary><RichText text={q.model_answer} className="mt-2 text-ink-muted" /></details>}
              </Card></li>
            );
          })}
        </ol>
      </section>
      <div className="mt-8 flex flex-wrap gap-2">
        <Link href={`/exams/${rv.exam.id}`} className={buttonVariants({ variant: "outline" })}>পরীক্ষার পেজে যাও</Link>
        <Link href="/results" className={buttonVariants({ variant: "ghost" })}>সব ফলাফল</Link>
      </div>
    </div>
  );
}
