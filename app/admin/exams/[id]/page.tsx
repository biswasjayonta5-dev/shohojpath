import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Eye, EyeOff, ExternalLink, Plus } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input, Select } from "@/components/ui/form";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/misc";
import { ActionForm, SubmitButton } from "@/components/action-form";
import { DeleteButton, Table, Td } from "@/components/admin/common";
import { ExamForm } from "@/components/admin/forms";
import { requireStaff } from "@/lib/auth";
import { db } from "@/lib/db";
import { addExamQuestions, deleteExam, removeExamQuestion, setResultsPublished, updateExam, updateExamQuestion } from "@/lib/actions/admin";
import { EXAM_CATEGORIES, QUESTION_TYPES } from "@/lib/constants";
import { bn, formatDate } from "@/lib/utils";

export default async function AdminExam({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ bank?: string; created?: string }> }) {
  const { id } = await params;
  const sp = await searchParams;
  const { profile, user } = await requireStaff();
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const supabase = await db();
  const { data: exam } = await supabase.from("exams").select("*").eq("id", id).maybeSingle();
  if (!exam) notFound();
  const { data: canManage } = await supabase.rpc("can_manage_exam", { p_exam_id: id });
  if (!canManage) return <p className="rounded-xl bg-amber-50 p-4 text-amber-800">এই পরীক্ষা পরিচালনার অনুমতি আপনার নেই।</p>;

  let sq = supabase.from("subjects").select("id, name").order("sort_order");
  if (profile.role === "teacher") {
    const { data: ts } = await supabase.from("teacher_subjects").select("subject_id").eq("teacher_id", user.id);
    sq = sq.in("id", (ts ?? []).map((t) => t.subject_id).concat("00000000-0000-0000-0000-000000000000"));
  }
  let bq = supabase.from("question_banks").select("id, title, subjects(name)").order("title");
  if (exam.subject_id) bq = bq.eq("subject_id", exam.subject_id);
  const [{ data: subjects }, { data: chapters }, { data: eqs }, { data: banks }, { count: attemptCount }, { data: results }] = await Promise.all([
    sq,
    supabase.from("chapters").select("id, subject_id, chapter_number, title").order("chapter_number"),
    supabase.from("exam_questions").select("question_id, marks, sort_order, questions(body, type, topic)").eq("exam_id", id).order("sort_order"),
    bq,
    supabase.from("exam_attempts").select("id", { count: "exact", head: true }).eq("exam_id", id),
    supabase.from("results").select("attempt_id, obtained_marks, total_marks, percentage, is_final, is_published, pending_review_count, created_at, profiles(full_name, school_name)").eq("exam_id", id).order("percentage", { ascending: false }).limit(200),
  ]);
  const locked = (attemptCount ?? 0) > 0;
  const inExam = new Set((eqs ?? []).map((e) => e.question_id));
  const bankId = sp.bank && /^[0-9a-f-]{36}$/i.test(sp.bank) ? sp.bank : banks?.[0]?.id;
  const { data: bankQs } = bankId ? await supabase.from("questions").select("id, body, type, default_marks, topic").eq("bank_id", bankId).order("created_at") : { data: [] };
  const res = (results ?? []) as any[];
  const avg = res.length ? res.reduce((s, r) => s + Number(r.percentage), 0) / res.length : null;

  return (
    <div>
      <Link href="/admin/exams" className="mb-4 inline-flex items-center gap-1 text-sm text-brand hover:underline"><ArrowLeft className="size-4" /> সব পরীক্ষা</Link>
      <div className="mb-6 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">{exam.title}</h1>
          <p className="text-sm text-ink-muted">{EXAM_CATEGORIES[exam.category]} · {bn(exam.question_count)}টি প্রশ্ন · মোট {bn(exam.total_marks)} নম্বর · {bn(attemptCount ?? 0)} জন অংশ নিয়েছে</p>
          <div className="mt-2 flex gap-2">{exam.is_published ? <Badge>প্রকাশিত</Badge> : <Badge variant="outline">খসড়া</Badge>}{exam.results_published && <Badge variant="info">ফলাফল প্রকাশিত</Badge>}</div>
        </div>
        <div className="flex flex-wrap gap-2">
          {exam.is_published && <Link href={`/exams/${id}`} target="_blank" className="inline-flex items-center gap-1 text-sm font-semibold text-brand hover:underline">শিক্ষার্থীর ভিউ <ExternalLink className="size-4" /></Link>}
          <DeleteButton action={deleteExam.bind(null, id)} label="পরীক্ষা মুছুন" confirm="পরীক্ষা ও এর সব ফলাফল মুছে যাবে। নিশ্চিত?" />
        </div>
      </div>
      {sp.created && <p className="mb-4 rounded-xl bg-brand-soft p-3 text-sm text-brand">পরীক্ষা তৈরি হয়েছে। এখন নিচে থেকে প্রশ্ন যোগ করে “প্রকাশিত” চিহ্ন দিয়ে সংরক্ষণ করুন।</p>}

      <div className="grid gap-6 2xl:grid-cols-2">
        <div className="space-y-6">
          <Card>
            <CardHeader><CardTitle>পরীক্ষার প্রশ্ন ({bn(eqs?.length ?? 0)})</CardTitle>{locked && <CardDescription className="text-amber-700">শিক্ষার্থীরা পরীক্ষা শুরু করেছে — প্রশ্ন ও নম্বর এখন লক করা।</CardDescription>}</CardHeader>
            <CardContent>
              {!eqs?.length ? <EmptyState title="কোনো প্রশ্ন যোগ করা হয়নি" description="নিচের প্রশ্ন ব্যাংক থেকে প্রশ্ন বেছে নিন।" className="py-6" /> : (
                <ol className="space-y-2">
                  {(eqs as any[]).map((e, i) => (
                    <li key={e.question_id} className="rounded-xl border border-brand-100 p-3 text-sm">
                      <div className="flex items-start gap-2"><span className="font-semibold text-brand">{bn(i + 1)}.</span><p className="line-clamp-2 flex-1">{e.questions?.body}</p></div>
                      <div className="mt-2 flex flex-wrap items-center gap-2">
                        <Badge variant="outline">{QUESTION_TYPES[e.questions?.type]}</Badge>
                        {!locked ? (
                          <>
                            <ActionForm action={updateExamQuestion.bind(null, id, e.question_id)} className="flex items-center gap-1">
                              <label className="text-xs text-ink-soft" htmlFor={`m-${e.question_id}`}>নম্বর</label>
                              <Input id={`m-${e.question_id}`} name="marks" type="number" step="0.25" min={0.25} defaultValue={e.marks} className="h-8 w-20" />
                              <label className="text-xs text-ink-soft" htmlFor={`o-${e.question_id}`}>ক্রম</label>
                              <Input id={`o-${e.question_id}`} name="sort_order" type="number" min={0} defaultValue={e.sort_order} className="h-8 w-16" />
                              <SubmitButton size="sm" variant="secondary">সংরক্ষণ</SubmitButton>
                            </ActionForm>
                            <DeleteButton action={removeExamQuestion.bind(null, id, e.question_id)} label="সরান" confirm="প্রশ্নটি এই পরীক্ষা থেকে সরাবেন?" />
                          </>
                        ) : <span className="text-xs text-ink-soft">{bn(e.marks)} নম্বর</span>}
                      </div>
                    </li>
                  ))}
                </ol>
              )}
            </CardContent>
          </Card>

          {!locked && (
            <Card>
              <CardHeader><CardTitle>প্রশ্ন ব্যাংক থেকে যোগ করুন</CardTitle></CardHeader>
              <CardContent>
                {!banks?.length ? <p className="text-sm text-ink-muted">{exam.subject_id ? "এই বিষয়ের কোনো প্রশ্ন ব্যাংক নেই।" : "কোনো প্রশ্ন ব্যাংক নেই।"} <Link href="/admin/questions" className="font-semibold text-brand">প্রশ্ন ব্যাংক তৈরি করুন</Link></p> : (
                  <>
                    <form className="mb-3 flex gap-2" action={`/admin/exams/${id}`}>
                      <label htmlFor="bank" className="sr-only">প্রশ্ন ব্যাংক</label>
                      <Select id="bank" name="bank" defaultValue={bankId}>{(banks as any[]).map((b) => <option key={b.id} value={b.id}>{b.title}{!exam.subject_id && b.subjects ? ` (${b.subjects.name})` : ""}</option>)}</Select>
                      <Button type="submit" variant="outline">দেখুন</Button>
                    </form>
                    {!bankQs?.length ? <p className="text-sm text-ink-muted">এই ব্যাংকে কোনো প্রশ্ন নেই।</p> : (
                      <ActionForm action={addExamQuestions.bind(null, id)}>
                        <ul className="max-h-[420px] space-y-1 overflow-y-auto rounded-xl border border-brand-100 p-2">
                          {bankQs.map((q) => (
                            <li key={q.id}>
                              <label className={`flex cursor-pointer items-start gap-2 rounded-lg p-2 text-sm hover:bg-brand-soft ${inExam.has(q.id) ? "opacity-50" : ""}`}>
                                <input type="checkbox" name="question_ids" value={q.id} disabled={inExam.has(q.id)} className="mt-1 size-4 accent-brand" />
                                <span className="flex-1"><span className="line-clamp-2">{q.body}</span><span className="text-xs text-ink-soft">{QUESTION_TYPES[q.type]} · {bn(q.default_marks)} নম্বর{q.topic ? ` · ${q.topic}` : ""}{inExam.has(q.id) ? " · ইতোমধ্যে যুক্ত" : ""}</span></span>
                              </label>
                            </li>
                          ))}
                        </ul>
                        <SubmitButton className="mt-3"><Plus /> নির্বাচিত প্রশ্ন যোগ করুন</SubmitButton>
                      </ActionForm>
                    )}
                  </>
                )}
              </CardContent>
            </Card>
          )}
        </div>

        <div className="space-y-6">
          <Card><CardHeader><CardTitle>সেটিংস ও সময়সূচি</CardTitle></CardHeader><CardContent>
            <ExamForm action={updateExam.bind(null, id)} exam={exam} subjects={subjects ?? []} chapters={chapters ?? []} submitLabel="সংরক্ষণ করুন" />
          </CardContent></Card>

          <Card>
            <CardHeader className="flex-row flex-wrap items-center justify-between gap-2">
              <div><CardTitle>ফলাফল</CardTitle><CardDescription>{res.length ? `${bn(res.length)}টি ফলাফল · গড় ${bn(Math.round((avg ?? 0) * 10) / 10)}%` : "এখনো কোনো ফলাফল নেই"}</CardDescription></div>
              <ActionForm action={setResultsPublished.bind(null, id, !exam.results_published)} confirmMessage={exam.results_published ? "সব ফলাফল শিক্ষার্থীদের কাছ থেকে লুকাবেন?" : "চূড়ান্ত সব ফলাফল প্রকাশ করবেন?"}>
                <SubmitButton size="sm" variant={exam.results_published ? "outline" : "default"}>{exam.results_published ? <><EyeOff /> ফলাফল লুকান</> : <><Eye /> ফলাফল প্রকাশ করুন</>}</SubmitButton>
              </ActionForm>
            </CardHeader>
            <CardContent>
              {exam.auto_publish_results && <p className="mb-3 text-xs text-ink-soft">স্বয়ংক্রিয় প্রকাশ চালু: চূড়ান্ত ফলাফল জমা দেওয়ার পরই শিক্ষার্থী দেখতে পায়।</p>}
              {res.length > 0 && (
                <Table head={["শিক্ষার্থী", "নম্বর", "%", "অবস্থা"]} minWidth={480}>
                  {res.map((r) => (
                    <tr key={r.attempt_id}>
                      <Td><Link href={`/results/${r.attempt_id}`} className="font-medium text-brand hover:underline">{r.profiles?.full_name ?? "—"}</Link><p className="text-xs text-ink-soft">{r.profiles?.school_name ?? ""} · {formatDate(r.created_at, true)}</p></Td>
                      <Td>{bn(r.obtained_marks)}/{bn(r.total_marks)}</Td>
                      <Td>{bn(r.percentage)}%</Td>
                      <Td>{!r.is_final ? <Link href="/admin/reviews"><Badge variant="warning">মূল্যায়ন বাকি ({bn(r.pending_review_count)})</Badge></Link> : r.is_published ? <Badge>প্রকাশিত</Badge> : <Badge variant="outline">অপ্রকাশিত</Badge>}</Td>
                    </tr>
                  ))}
                </Table>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
