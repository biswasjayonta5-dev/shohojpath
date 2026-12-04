import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, CheckCircle2, Pencil } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/misc";
import { DeleteButton } from "@/components/admin/common";
import { QuestionForm } from "@/components/admin/question-form";
import { requireStaff } from "@/lib/auth";
import { db } from "@/lib/db";
import { deleteBank, deleteQuestion, saveQuestion } from "@/lib/actions/admin";
import { QUESTION_TYPES } from "@/lib/constants";
import { bn } from "@/lib/utils";

const LETTERS = ["ক", "খ", "গ", "ঘ", "ঙ", "চ", "ছ", "জ"];

export default async function AdminBank({ params }: { params: Promise<{ bankId: string }> }) {
  const { bankId } = await params;
  await requireStaff();
  if (!/^[0-9a-f-]{36}$/i.test(bankId)) notFound();
  const supabase = await db();
  const { data: bank } = await supabase.from("question_banks").select("*, subjects(name)").eq("id", bankId).maybeSingle();
  if (!bank) notFound();
  const [{ data: questions }, { data: chapters }] = await Promise.all([
    supabase.from("questions").select("*, chapters(chapter_number)").eq("bank_id", bankId).order("created_at", { ascending: true }),
    supabase.from("chapters").select("id, chapter_number, title").eq("subject_id", bank.subject_id).order("chapter_number"),
  ]);
  return (
    <div>
      <Link href="/admin/questions" className="mb-4 inline-flex items-center gap-1 text-sm text-brand hover:underline"><ArrowLeft className="size-4" /> সব প্রশ্ন ব্যাংক</Link>
      <div className="mb-6 flex flex-wrap items-start justify-between gap-3">
        <div><h1 className="text-2xl font-bold">{bank.title}</h1><p className="text-sm text-ink-muted">{(bank.subjects as any)?.name} · {bn(questions?.length ?? 0)}টি প্রশ্ন</p></div>
        <DeleteButton action={deleteBank.bind(null, bankId)} label="ব্যাংক মুছুন" confirm="এই ব্যাংকের সব প্রশ্ন মুছে যাবে। নিশ্চিত?" />
      </div>
      <div className="grid gap-6 xl:grid-cols-[1fr_480px]">
        <div className="order-2 space-y-3 xl:order-1">
          {!questions?.length ? <EmptyState title="এখনো কোনো প্রশ্ন নেই" /> : (questions as any[]).map((q, i) => (
            <Card key={q.id} className="p-5">
              <div className="mb-2 flex flex-wrap items-center gap-2">
                <span className="font-semibold text-brand">{bn(i + 1)}.</span>
                <Badge variant="outline">{QUESTION_TYPES[q.type]}</Badge>
                <Badge variant="outline">{bn(q.default_marks)} নম্বর</Badge>
                {q.chapters && <Badge variant="outline">অধ্যায় {bn(q.chapters.chapter_number)}</Badge>}
                {q.topic && <Badge>{q.topic}</Badge>}
                <div className="ml-auto flex gap-1">
                  <Link href={`/admin/questions/${bankId}/edit/${q.id}`} className={buttonVariants({ variant: "ghost", size: "sm" })}><Pencil /> সম্পাদনা</Link>
                  <DeleteButton action={deleteQuestion.bind(null, q.id, bankId)} confirm="প্রশ্নটি মুছে ফেলবেন? কোনো পরীক্ষায় থাকলে সেখান থেকেও সরে যাবে।" />
                </div>
              </div>
              <p className="whitespace-pre-line">{q.body}</p>
              {q.options?.length > 0 && (
                <ul className="mt-2 grid gap-1 text-sm sm:grid-cols-2">
                  {q.options.map((o: any, oi: number) => (
                    <li key={o.id} className={q.correct_options.includes(o.id) ? "flex items-center gap-1 font-semibold text-brand" : "text-ink-muted"}>
                      {q.correct_options.includes(o.id) && <CheckCircle2 className="size-4" />}{LETTERS[oi]}. {o.text}
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          ))}
        </div>
        <Card className="order-1 h-fit xl:order-2"><CardHeader><CardTitle>নতুন প্রশ্ন যোগ করুন</CardTitle></CardHeader><CardContent>
          <QuestionForm action={saveQuestion.bind(null, bankId, null)} chapters={chapters ?? []} submitLabel="প্রশ্ন যোগ করুন" />
        </CardContent></Card>
      </div>
    </div>
  );
}
