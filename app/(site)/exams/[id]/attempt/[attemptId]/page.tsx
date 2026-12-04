import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { ExamRunner, type AttemptPayload } from "@/components/exam/exam-runner";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";

export const metadata: Metadata = { title: "পরীক্ষা চলছে", robots: { index: false } };
export const dynamic = "force-dynamic";

export default async function AttemptPage({ params }: { params: Promise<{ id: string; attemptId: string }> }) {
  const { id, attemptId } = await params;
  await requireUser(`/exams/${id}`);
  if (!/^[0-9a-f-]{36}$/i.test(attemptId)) notFound();
  const supabase = await db();
  const { data, error } = await supabase.rpc("get_attempt_questions", { p_attempt_id: attemptId });
  if (error || !data) notFound();
  const payload = data as AttemptPayload & { status: string };
  if (payload.status !== "in_progress") redirect(`/results/${attemptId}`);
  if (payload.exam.id !== id) notFound();
  return <ExamRunner data={payload} />;
}
