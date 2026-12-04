import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { QuestionForm } from "@/components/admin/question-form";
import { requireStaff } from "@/lib/auth";
import { db } from "@/lib/db";
import { saveQuestion } from "@/lib/actions/admin";

export default async function EditQuestion({ params }: { params: Promise<{ bankId: string; qid: string }> }) {
  const { bankId, qid } = await params;
  await requireStaff();
  if (!/^[0-9a-f-]{36}$/i.test(qid)) notFound();
  const supabase = await db();
  const { data: q } = await supabase.from("questions").select("*").eq("id", qid).eq("bank_id", bankId).maybeSingle();
  if (!q) notFound();
  const { data: chapters } = await supabase.from("chapters").select("id, chapter_number, title").eq("subject_id", q.subject_id).order("chapter_number");
  return (
    <div className="max-w-3xl">
      <Link href={`/admin/questions/${bankId}`} className="mb-4 inline-flex items-center gap-1 text-sm text-brand hover:underline"><ArrowLeft className="size-4" /> প্রশ্ন ব্যাংকে ফিরে যান</Link>
      <h1 className="mb-2 text-2xl font-bold">প্রশ্ন সম্পাদনা</h1>
      <p className="mb-6 text-sm text-amber-700">সতর্কতা: ইতোমধ্যে নেওয়া পরীক্ষার পুনর্মূল্যায়ন স্বয়ংক্রিয়ভাবে হয় না; নতুন জমা দেওয়া উত্তরে পরিবর্তন প্রযোজ্য হবে।</p>
      <Card><CardContent className="pt-5"><QuestionForm action={saveQuestion.bind(null, bankId, qid)} question={q} chapters={chapters ?? []} submitLabel="পরিবর্তন সংরক্ষণ" /></CardContent></Card>
    </div>
  );
}
