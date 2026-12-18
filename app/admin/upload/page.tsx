import Link from "next/link";
import { BookOpen, ClipboardCheck, ClipboardList, FileUp, LockKeyhole } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { buttonVariants } from "@/components/ui/button";
import { PageHeader, StatCard } from "@/components/ui/misc";
import { MaterialUpload } from "@/components/admin/material-upload";
import { ExamForm } from "@/components/admin/forms";
import { requireAdmin } from "@/lib/auth";
import { db } from "@/lib/db";
import { createExam } from "@/lib/actions/admin";
import { bn } from "@/lib/utils";

export const metadata = { title: "Admin Upload Center" };

export default async function AdminUploadPage() {
  await requireAdmin();
  const supabase = await db();

  const [subjectsRes, chaptersRes, materialsCount, examsCount, questionsCount] = await Promise.all([
    supabase.from("subjects").select("id, name").order("sort_order"),
    supabase.from("chapters").select("id, subject_id, chapter_number, title").order("chapter_number"),
    supabase.from("study_materials").select("id", { count: "exact", head: true }),
    supabase.from("exams").select("id", { count: "exact", head: true }),
    supabase.from("questions").select("id", { count: "exact", head: true }),
  ]);

  const subjects = subjectsRes.data ?? [];
  const chapters = chaptersRes.data ?? [];

  return (
    <div>
      <PageHeader
        title="Admin Upload Center"
        description="এই section শুধু admin দেখতে ও ব্যবহার করতে পারবে। এখান থেকে PDF/note upload এবং নতুন exam তৈরি করা যাবে। সাধারণ viewer বা student এই page দেখতে পাবে না।"
      />

      <div className="mb-6 flex items-start gap-3 rounded-2xl border border-brand-100 bg-white p-4 text-sm text-ink-muted shadow-card">
        <LockKeyhole className="mt-0.5 size-5 shrink-0 text-brand" aria-hidden />
        <p>
          <strong className="text-ink">Admin-only:</strong> login করা admin ছাড়া কেউ এই upload section খুলতে পারবে না।
          PDF publish করলে studentরা Materials section-এ দেখতে পাবে; exam তৈরি হলে প্রশ্ন যোগ করে publish করতে হবে।
        </p>
      </div>

      <div className="mb-6 grid grid-cols-2 gap-4 xl:grid-cols-4">
        <StatCard icon={BookOpen} label="বিষয়" value={bn(subjects.length)} />
        <StatCard icon={FileUp} label="PDF / নোট" value={bn(materialsCount.count ?? 0)} />
        <StatCard icon={ClipboardCheck} label="পরীক্ষা" value={bn(examsCount.count ?? 0)} />
        <StatCard icon={ClipboardList} label="প্রশ্ন" value={bn(questionsCount.count ?? 0)} />
      </div>

      {subjects.length === 0 ? (
        <Card className="p-6">
          <h2 className="text-lg font-bold text-ink">আগে subject যোগ করতে হবে</h2>
          <p className="mt-2 text-sm text-ink-muted">
            Database-এ এখনো কোনো subject পাওয়া যায়নি। PDF বা exam যোগ করার আগে subject তৈরি/seed করতে হবে।
          </p>
          <Link href="/admin/subjects" className={buttonVariants({ className: "mt-4" })}>
            <BookOpen /> Subject যোগ করো
          </Link>
        </Card>
      ) : (
        <div className="grid items-start gap-6 xl:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <FileUp className="size-5 text-brand" /> PDF / নোট আপলোড
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="mb-4 text-sm text-ink-muted">
                Subject ও chapter select করে PDF upload করো। Publish করা থাকলে studentরা noteটি দেখতে ও download করতে পারবে।
              </p>
              <MaterialUpload subjects={subjects} chapters={chapters as any} />
              <Link href="/admin/materials" className={buttonVariants({ variant: "outline", className: "mt-4" })}>
                সব PDF পরিচালনা করো
              </Link>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <ClipboardCheck className="size-5 text-brand" /> নতুন Exam তৈরি
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="mb-4 text-sm text-ink-muted">
                Exam প্রথমে draft হিসেবে তৈরি হবে। এরপর question যোগ করে publish করলে studentরা Exam section-এ দেখতে পাবে।
              </p>
              <ExamForm
                action={createExam}
                subjects={subjects}
                chapters={chapters as any}
                submitLabel="Exam তৈরি করে প্রশ্ন যোগ করো"
              />
              <div className="mt-4 flex flex-wrap gap-2">
                <Link href="/admin/exams" className={buttonVariants({ variant: "outline" })}>
                  সব Exam পরিচালনা করো
                </Link>
                <Link href="/admin/questions" className={buttonVariants({ variant: "outline" })}>
                  Question Bank
                </Link>
              </div>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
