import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ChevronRight } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/misc";
import { ChapterForm, SubjectForm } from "@/components/admin/forms";
import { DeleteButton } from "@/components/admin/common";
import { requireStaff } from "@/lib/auth";
import { db } from "@/lib/db";
import { createChapter, deleteSubject, updateSubject } from "@/lib/actions/admin";
import { bn } from "@/lib/utils";

export default async function AdminSubject({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { profile } = await requireStaff();
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const supabase = await db();
  const [{ data: subject }, { data: chapters }, { data: canManage }] = await Promise.all([
    supabase.from("subjects").select("*").eq("id", id).maybeSingle(),
    supabase.from("chapters").select("id, chapter_number, title, is_published, chapter_sections(count)").eq("subject_id", id).order("chapter_number"),
    supabase.rpc("can_manage_subject", { p_subject_id: id }),
  ]);
  if (!subject) notFound();
  return (
    <div>
      <Link href="/admin/subjects" className="mb-4 inline-flex items-center gap-1 text-sm text-brand hover:underline"><ArrowLeft className="size-4" /> সব বিষয়</Link>
      <h1 className="mb-6 text-2xl font-bold">{subject.name}</h1>
      {!canManage && <p className="mb-4 rounded-xl bg-amber-50 p-3 text-sm text-amber-800">এই বিষয়টি আপনাকে বরাদ্দ দেওয়া হয়নি — শুধু দেখতে পারবেন।</p>}
      <div className="grid gap-6 xl:grid-cols-2">
        <div className="space-y-6">
          <Card><CardHeader><CardTitle>অধ্যায়সমূহ</CardTitle></CardHeader><CardContent>
            {!chapters?.length ? <EmptyState title="এখনো কোনো অধ্যায় নেই" description="ডান পাশের ফর্ম থেকে অধ্যায় যোগ করুন।" className="py-8" /> : (
              <ul className="divide-y divide-brand-100">
                {(chapters as any[]).map((c) => (
                  <li key={c.id}><Link href={`/admin/chapters/${c.id}`} className="flex items-center gap-3 py-3 hover:text-brand">
                    <span className="flex size-8 items-center justify-center rounded-lg bg-brand-soft text-sm font-bold text-brand">{bn(c.chapter_number)}</span>
                    <span className="flex-1 font-medium">{c.title}</span>
                    <span className="text-xs text-ink-soft">{bn(c.chapter_sections?.[0]?.count ?? 0)} অংশ</span>
                    {!c.is_published && <Badge variant="outline">অপ্রকাশিত</Badge>}
                    <ChevronRight className="size-4 text-ink-soft" />
                  </Link></li>
                ))}
              </ul>
            )}
          </CardContent></Card>
          {canManage && <Card><CardHeader><CardTitle>নতুন অধ্যায়</CardTitle></CardHeader><CardContent><ChapterForm action={createChapter.bind(null, id)} submitLabel="অধ্যায় যোগ করুন" reset /></CardContent></Card>}
        </div>
        {canManage && (
          <div className="space-y-6">
            <Card><CardHeader><CardTitle>বিষয়ের তথ্য</CardTitle></CardHeader><CardContent><SubjectForm action={updateSubject.bind(null, id)} subject={subject} /></CardContent></Card>
            {profile.role === "admin" && (
              <Card className="border-red-100"><CardHeader><CardTitle className="text-red-700">বিষয় মুছে ফেলুন</CardTitle></CardHeader><CardContent>
                <p className="mb-3 text-sm text-ink-muted">এর সব অধ্যায়, নোট ও প্রশ্ন ব্যাংকও মুছে যাবে।</p>
                <DeleteButton action={deleteSubject.bind(null, id)} label="বিষয়টি মুছে ফেলুন" size="default" />
              </CardContent></Card>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
