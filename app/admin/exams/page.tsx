import Link from "next/link";
import { ClipboardCheck } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { EmptyState, PageHeader } from "@/components/ui/misc";
import { Table, Td } from "@/components/admin/common";
import { ExamForm } from "@/components/admin/forms";
import { requireStaff } from "@/lib/auth";
import { db } from "@/lib/db";
import { createExam } from "@/lib/actions/admin";
import { EXAM_CATEGORIES } from "@/lib/constants";
import { bn, formatDate } from "@/lib/utils";

export const metadata = { title: "পরীক্ষা" };

export default async function AdminExams() {
  const { profile, user } = await requireStaff();
  const supabase = await db();
  let sq = supabase.from("subjects").select("id, name").order("sort_order");
  if (profile.role === "teacher") {
    const { data: ts } = await supabase.from("teacher_subjects").select("subject_id").eq("teacher_id", user.id);
    sq = sq.in("id", (ts ?? []).map((t) => t.subject_id).concat("00000000-0000-0000-0000-000000000000"));
  }
  const [{ data: subjects }, { data: chapters }, { data: exams }] = await Promise.all([
    sq,
    supabase.from("chapters").select("id, subject_id, chapter_number, title").order("chapter_number"),
    supabase.from("exams").select("id, title, category, is_published, question_count, total_marks, duration_minutes, starts_at, ends_at, subjects(name), exam_attempts(count)").order("created_at", { ascending: false }),
  ]);
  return (
    <div>
      <PageHeader title="পরীক্ষা" description="পরীক্ষা তৈরি করুন, প্রশ্ন যোগ করুন, সময়সূচি ও ফলাফল প্রকাশ নিয়ন্ত্রণ করুন।" />
      <div className="grid gap-6 2xl:grid-cols-[1fr_520px]">
        <div>
          {!exams?.length ? <EmptyState icon={ClipboardCheck} title="কোনো পরীক্ষা নেই" /> : (
            <Table head={["পরীক্ষা", "প্রশ্ন / নম্বর", "সময়সূচি", "অংশগ্রহণ", "অবস্থা"]} minWidth={720}>
              {(exams as any[]).map((e) => (
                <tr key={e.id} className="hover:bg-brand-soft/50">
                  <Td><Link href={`/admin/exams/${e.id}`} className="font-semibold text-brand hover:underline">{e.title}</Link><p className="text-xs text-ink-soft">{EXAM_CATEGORIES[e.category]} · {e.subjects?.name ?? "একাধিক বিষয়"}</p></Td>
                  <Td>{bn(e.question_count)} / {bn(e.total_marks)}<p className="text-xs text-ink-soft">{bn(e.duration_minutes)} মিনিট</p></Td>
                  <Td className="text-xs text-ink-muted">{e.starts_at ? formatDate(e.starts_at, true) : "যেকোনো সময়"}{e.ends_at && <> – {formatDate(e.ends_at, true)}</>}</Td>
                  <Td>{bn(e.exam_attempts?.[0]?.count ?? 0)}</Td>
                  <Td>{e.is_published ? <Badge>প্রকাশিত</Badge> : <Badge variant="outline">খসড়া</Badge>}</Td>
                </tr>
              ))}
            </Table>
          )}
        </div>
        <Card className="h-fit"><CardHeader><CardTitle>নতুন পরীক্ষা তৈরি</CardTitle></CardHeader><CardContent>
          <p className="mb-4 text-xs text-ink-soft">পরীক্ষা খসড়া হিসেবে তৈরি হবে। প্রশ্ন যোগ করার পর প্রকাশ করুন।</p>
          <ExamForm action={createExam} subjects={subjects ?? []} chapters={chapters ?? []} submitLabel="তৈরি করে প্রশ্ন যোগ করুন" />
        </CardContent></Card>
      </div>
    </div>
  );
}
