import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ExternalLink } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ChapterForm, SectionForm } from "@/components/admin/forms";
import { DeleteButton } from "@/components/admin/common";
import { requireStaff } from "@/lib/auth";
import { db } from "@/lib/db";
import { deleteChapter, deleteSection, saveSection, updateChapter } from "@/lib/actions/admin";
import { SECTION_KINDS } from "@/lib/constants";
import { bn } from "@/lib/utils";

export default async function AdminChapter({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  await requireStaff();
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const supabase = await db();
  const { data: chapter } = await supabase.from("chapters").select("*, subjects(id, name, slug)").eq("id", id).maybeSingle();
  if (!chapter) notFound();
  const [{ data: sections }, { data: canManage }] = await Promise.all([
    supabase.from("chapter_sections").select("*").eq("chapter_id", id).order("kind").order("sort_order"),
    supabase.rpc("can_manage_subject", { p_subject_id: chapter.subject_id }),
  ]);
  const s = chapter.subjects as any;
  return (
    <div>
      <Link href={`/admin/subjects/${s.id}`} className="mb-4 inline-flex items-center gap-1 text-sm text-brand hover:underline"><ArrowLeft className="size-4" /> {s.name}</Link>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">অধ্যায় {bn(chapter.chapter_number)}: {chapter.title}</h1>
        <Link href={`/subjects/${s.slug}/${chapter.chapter_number}`} target="_blank" className="inline-flex items-center gap-1 text-sm font-semibold text-brand hover:underline">শিক্ষার্থীর ভিউ <ExternalLink className="size-4" /></Link>
      </div>
      {!canManage ? <p className="rounded-xl bg-amber-50 p-3 text-sm text-amber-800">এই বিষয়টি আপনাকে বরাদ্দ দেওয়া হয়নি।</p> : (
        <div className="grid gap-6 xl:grid-cols-[1fr_420px]">
          <div className="space-y-4">
            <Card><CardHeader><CardTitle>নতুন অংশ যোগ করুন</CardTitle></CardHeader><CardContent>
              <p className="mb-3 text-xs text-ink-soft">ব্যাখ্যা, গুরুত্বপূর্ণ ধারণা, উদাহরণ, সংক্ষিপ্ত ও সৃজনশীল প্রশ্ন (উত্তরসহ) যোগ করুন। লেখায় ফাঁকা লাইন দিলে নতুন অনুচ্ছেদ হবে।</p>
              <SectionForm action={saveSection.bind(null, id, null)} reset />
            </CardContent></Card>
            {(sections ?? []).map((sec) => (
              <Card key={sec.id} className="p-5">
                <div className="mb-3 flex items-center justify-between"><Badge>{SECTION_KINDS[sec.kind]}</Badge><DeleteButton action={deleteSection.bind(null, sec.id, id)} /></div>
                <SectionForm action={saveSection.bind(null, id, sec.id)} section={sec} />
              </Card>
            ))}
          </div>
          <div className="space-y-6">
            <Card><CardHeader><CardTitle>অধ্যায়ের তথ্য</CardTitle></CardHeader><CardContent><ChapterForm action={updateChapter.bind(null, id)} chapter={chapter} /></CardContent></Card>
            <Card className="border-red-100"><CardContent className="pt-5"><DeleteButton action={deleteChapter.bind(null, id, chapter.subject_id)} label="অধ্যায়টি মুছে ফেলুন" size="default" /></CardContent></Card>
          </div>
        </div>
      )}
    </div>
  );
}
