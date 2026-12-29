import { PenSquare } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input, Label, Textarea } from "@/components/ui/form";
import { EmptyState, PageHeader, RichText } from "@/components/ui/misc";
import { ActionForm, FieldError, SubmitButton } from "@/components/action-form";
import { requireStaff } from "@/lib/auth";
import { db } from "@/lib/db";
import { gradeAnswer } from "@/lib/actions/admin";
import { AiRetryButton } from "@/components/exam/ai-marking";
import { QUESTION_TYPES } from "@/lib/constants";
import { bn, formatDate } from "@/lib/utils";

export const metadata = { title: "CQ উত্তর মূল্যায়ন" };

export default async function Reviews() {
  await requireStaff();
  const supabase = await db();
  const { data } = await supabase.from("student_answers")
    .select("attempt_id, question_id, text_answer, answer_images, updated_at, reviewed_by, ai_status, ai_marks, ai_feedback, ai_part_marks, ai_confidence, ai_flagged, ai_attempts, exam_attempts!inner(exam_id, submitted_at, profiles(full_name, school_name), exams(title)), questions(body, type, model_answer, explanation)")
    .or("needs_review.eq.true,and(ai_status.eq.done,reviewed_by.is.null)")
    .order("ai_flagged", { ascending: false }).order("updated_at", { ascending: true }).limit(50);
  const items = (data ?? []) as any[];
  const examIds = [...new Set(items.map((i) => i.exam_attempts.exam_id))];
  const { data: marks } = examIds.length ? await supabase.from("exam_questions").select("exam_id, question_id, marks").in("exam_id", examIds) : { data: [] };
  const maxOf = (examId: string, qid: string) => Number((marks ?? []).find((m) => m.exam_id === examId && m.question_id === qid)?.marks ?? 0);
  const photoPaths = items.flatMap((i) => i.answer_images ?? []);
  const { data: signed } = photoPaths.length
    ? await supabase.storage.from("cq-answers").createSignedUrls(photoPaths, 3600)
    : { data: [] as { path: string; signedUrl: string }[] };
  const photoUrl = new Map<string, string>((signed ?? []).flatMap((d) => (d.signedUrl ? [[d.path, d.signedUrl] as [string, string]] : [])));

  return (
    <div className="max-w-4xl">
      <PageHeader title="CQ উত্তর মূল্যায়ন" description="AI প্রথমে CQ খাতা কেটে নম্বর ও মন্তব্য দেয়। এখানে AI-এর মূল্যায়ন দেখে নিজে নম্বর দিলে শিক্ষকের নম্বরই চূড়ান্ত হয়। অস্পষ্ট ছবি/কম আত্মবিশ্বাসের মূল্যায়ন আগে দেখানো হয়।" />
      {!items.length ? <EmptyState icon={PenSquare} title="দেখার মতো কোনো CQ উত্তর নেই" description="শিক্ষার্থী CQ উত্তর জমা দিলে AI মূল্যায়নসহ এখানে দেখা যাবে।" /> : (
        <ul className="space-y-4">
          {items.map((it) => {
            const max = maxOf(it.exam_attempts.exam_id, it.question_id);
            const key = `${it.attempt_id}-${it.question_id}`;
            return (
              <li key={key}><Card className="p-5">
                <div className="mb-3 flex flex-wrap items-center gap-2 text-sm">
                  <span className="font-semibold">{it.exam_attempts.profiles?.full_name ?? "শিক্ষার্থী"}</span>
                  <span className="text-ink-soft">{it.exam_attempts.profiles?.school_name}</span>
                  <Badge variant="outline">{it.exam_attempts.exams?.title}</Badge>
                  <Badge variant="outline">{QUESTION_TYPES[it.questions?.type]}</Badge>
                  {it.ai_status === "done" && <Badge className="bg-sky-100 text-sky-800">AI: {bn(it.ai_marks)}/{bn(max)}{it.ai_confidence != null ? ` · আত্মবিশ্বাস ${bn(Math.round(Number(it.ai_confidence) * 100))}%` : ""}</Badge>}
                  {it.ai_flagged && <Badge variant="warning">অস্পষ্ট — শিক্ষক দেখুন</Badge>}
                  {it.ai_status === "failed" && <Badge variant="warning">AI মূল্যায়ন হয়নি</Badge>}
                  {(it.ai_status === "pending" || it.ai_status === "marking") && <Badge variant="warning">AI খাতা দেখছে…</Badge>}
                  <span className="ml-auto text-xs text-ink-soft">জমা: {formatDate(it.exam_attempts.submitted_at, true)}</span>
                </div>
                <p className="font-medium">প্রশ্ন: <span className="whitespace-pre-line font-normal">{it.questions?.body}</span></p>
                <div className="mt-3 rounded-xl bg-brand-soft p-4">
                  <p className="mb-1 text-xs font-semibold text-ink-muted">শিক্ষার্থীর জমা দেওয়া উত্তর</p>
                  {it.text_answer ? <RichText text={it.text_answer} /> : <p className="text-sm text-ink-muted">(লেখা নেই — শুধু ছবি)</p>}
                  {!!it.answer_images?.length && (
                    <ul className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
                      {it.answer_images.map((path: string, pi: number) => (
                        <li key={path} className="overflow-hidden rounded-lg border border-brand-100 bg-white">
                          {photoUrl.get(path)
                            ? <a href={photoUrl.get(path)} target="_blank" rel="noreferrer"><img src={photoUrl.get(path)} alt={`খাতার ছবি ${bn(pi + 1)}`} className="aspect-[3/4] w-full object-cover" /></a>
                            : <div className="flex aspect-[3/4] items-center justify-center text-xs text-ink-soft">ছবি {bn(pi + 1)}</div>}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
                {it.ai_status === "done" && (
                  <div className="mt-3 rounded-xl bg-sky-50 p-4 text-sm text-sky-950">
                    <p className="font-semibold">AI মূল্যায়ন: {bn(it.ai_marks)}/{bn(max)}</p>
                    {!!it.ai_part_marks?.length && (
                      <ul className="mt-2 space-y-1.5">
                        {it.ai_part_marks.map((part: any) => (
                          <li key={part.label}><strong>{part.label}. {bn(part.marks)}/{bn(part.max)}</strong>{part.feedback ? ` — ${part.feedback}` : ""}</li>
                        ))}
                      </ul>
                    )}
                    {it.ai_feedback && <p className="mt-2">{it.ai_feedback}</p>}
                  </div>
                )}
                <div className="mt-3">
                  <AiRetryButton attemptId={it.attempt_id} questionId={it.question_id} force label="AI দিয়ে আবার মূল্যায়ন করো" />
                </div>
                {(it.questions?.model_answer || it.questions?.explanation) && (
                  <details className="mt-3 text-sm"><summary className="cursor-pointer font-semibold text-brand">নমুনা উত্তর / নির্দেশনা</summary>
                    <RichText text={[it.questions?.explanation, it.questions?.model_answer].filter(Boolean).join("\n\n")} className="mt-2 text-ink-muted" />
                  </details>
                )}
                <ActionForm action={gradeAnswer.bind(null, it.attempt_id, it.question_id)} className="mt-4 grid gap-3 sm:grid-cols-[160px_1fr_auto] sm:items-end">
                  <div><Label htmlFor={`marks-${key}`}>নম্বর (সর্বোচ্চ {bn(max)})</Label><Input id={`marks-${key}`} name="marks" type="number" step="0.25" min={0} max={max} required defaultValue={it.ai_marks ?? undefined} /><FieldError name="marks" /></div>
                  <div><Label htmlFor={`fb-${key}`}>মন্তব্য (ঐচ্ছিক)</Label><Textarea id={`fb-${key}`} name="feedback" maxLength={2000} className="min-h-10" /></div>
                  <SubmitButton>সংরক্ষণ</SubmitButton>
                </ActionForm>
              </Card></li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
