import { PenSquare } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input, Label, Textarea } from "@/components/ui/form";
import { EmptyState, PageHeader, RichText } from "@/components/ui/misc";
import { ActionForm, FieldError, SubmitButton } from "@/components/action-form";
import { requireStaff } from "@/lib/auth";
import { db } from "@/lib/db";
import { gradeAnswer } from "@/lib/actions/admin";
import { QUESTION_TYPES } from "@/lib/constants";
import { bn, formatDate } from "@/lib/utils";

export const metadata = { title: "CQ উত্তর মূল্যায়ন" };

export default async function Reviews() {
  await requireStaff();
  const supabase = await db();
  const { data } = await supabase.from("student_answers")
    .select("attempt_id, question_id, text_answer, answer_images, updated_at, exam_attempts!inner(exam_id, submitted_at, profiles(full_name, school_name), exams(title)), questions(body, type, model_answer, explanation)")
    .eq("needs_review", true).order("updated_at", { ascending: true }).limit(50);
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
      <PageHeader title="CQ উত্তর মূল্যায়ন" description="সৃজনশীল প্রশ্নের লেখা ও খাতার ছবি দেখে নম্বর ও মন্তব্য দিন। সব CQ মূল্যায়ন হলে শিক্ষার্থীর ফলাফল চূড়ান্ত হয়।" />
      {!items.length ? <EmptyState icon={PenSquare} title="মূল্যায়নের অপেক্ষায় কোনো CQ উত্তর নেই" description="শিক্ষার্থী CQ উত্তর জমা দিলে এখানে দেখা যাবে।" /> : (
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
                {(it.questions?.model_answer || it.questions?.explanation) && (
                  <details className="mt-3 text-sm"><summary className="cursor-pointer font-semibold text-brand">নমুনা উত্তর / নির্দেশনা</summary>
                    <RichText text={[it.questions?.explanation, it.questions?.model_answer].filter(Boolean).join("\n\n")} className="mt-2 text-ink-muted" />
                  </details>
                )}
                <ActionForm action={gradeAnswer.bind(null, it.attempt_id, it.question_id)} className="mt-4 grid gap-3 sm:grid-cols-[160px_1fr_auto] sm:items-end">
                  <div><Label htmlFor={`marks-${key}`}>নম্বর (সর্বোচ্চ {bn(max)})</Label><Input id={`marks-${key}`} name="marks" type="number" step="0.25" min={0} max={max} required /><FieldError name="marks" /></div>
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
