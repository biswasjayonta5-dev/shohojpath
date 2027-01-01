import Link from "next/link";
import type { Metadata } from "next";
import { Crown, FileImage, FileText, History, Lock, Search, Star } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/form";
import { EmptyState, PageHeader } from "@/components/ui/misc";
import { getSession } from "@/lib/auth";
import { db, likePattern } from "@/lib/db";
import { bn, cn, formatBytes, formatDate } from "@/lib/utils";

export const metadata: Metadata = { title: "নোট ও রিসোর্স" };

type SP = { q?: string; subject?: string; chapter?: string; view?: string };

export default async function MaterialsPage({ searchParams }: { searchParams: Promise<SP> }) {
  const { user } = await getSession();
  const sp = await searchParams;
  const supabase = await db();
  const uuid = /^[0-9a-f-]{36}$/i;

  const [{ data: subjects }, { data: chapters }, { data: bookmarks }, { data: recent }] = await Promise.all([
    supabase.from("subjects").select("id, name").eq("is_published", true).order("sort_order"),
    sp.subject && uuid.test(sp.subject) ? supabase.from("chapters").select("id, chapter_number, title").eq("subject_id", sp.subject).order("chapter_number") : Promise.resolve({ data: [] as any[] }),
    user ? supabase.from("material_bookmarks").select("material_id").eq("user_id", user.id) : Promise.resolve({ data: [] as any[] }),
    user ? supabase.from("material_views").select("viewed_at, study_materials(id, title)").eq("user_id", user.id).order("viewed_at", { ascending: false }).limit(5) : Promise.resolve({ data: [] as any[] }),
  ]);
  const marked = new Set((bookmarks ?? []).map((b) => b.material_id));

  let query = supabase.from("study_materials").select("id, title, description, file_name, mime_type, file_size, is_important, is_premium, created_at, subjects(name), chapters(chapter_number, title)")
    .eq("is_published", true).order("created_at", { ascending: false }).limit(60);
  if (sp.subject && uuid.test(sp.subject)) query = query.eq("subject_id", sp.subject);
  if (sp.chapter && uuid.test(sp.chapter)) query = query.eq("chapter_id", sp.chapter);
  if (sp.q?.trim()) query = query.ilike("title", likePattern(sp.q.trim().slice(0, 80)));
  if (sp.view === "important") query = marked.size ? query.in("id", [...marked]) : query.eq("id", "00000000-0000-0000-0000-000000000000");
  const { data: materials } = await query;

  return (
    <div className="container py-8">
      <PageHeader title="নোট ও রিসোর্স" description="বিষয় ও অধ্যায়ভিত্তিক PDF নোট, ছবি ও শিক্ষকদের দেওয়া রিসোর্স।" />
      <div className="grid gap-6 lg:grid-cols-[1fr_280px]">
        <div>
          <form className="mb-4 grid gap-2 rounded-2xl border border-brand-100 bg-white p-3 sm:grid-cols-[1fr_180px_180px_auto]" action="/materials">
            <label className="sr-only" htmlFor="q">খুঁজুন</label>
            <Input id="q" name="q" defaultValue={sp.q} placeholder="নোটের নাম লিখে খোঁজো…" maxLength={80} />
            <label className="sr-only" htmlFor="subject">বিষয়</label>
            <Select id="subject" name="subject" defaultValue={sp.subject ?? ""}>
              <option value="">সব বিষয়</option>
              {(subjects ?? []).map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </Select>
            <label className="sr-only" htmlFor="chapter">অধ্যায়</label>
            <Select id="chapter" name="chapter" defaultValue={sp.chapter ?? ""} disabled={!chapters?.length}>
              <option value="">{chapters?.length ? "সব অধ্যায়" : "আগে বিষয় বেছে নাও"}</option>
              {(chapters ?? []).map((c: any) => <option key={c.id} value={c.id}>{bn(c.chapter_number)}. {c.title}</option>)}
            </Select>
            {sp.view && <input type="hidden" name="view" value={sp.view} />}
            <Button type="submit"><Search /> ফিল্টার</Button>
          </form>
          <div className="mb-4 flex gap-2">
            <Link href="/materials" className={cn("rounded-full px-4 py-1.5 text-sm font-medium", sp.view !== "important" ? "bg-brand text-white" : "bg-brand-soft text-brand")}>সব নোট</Link>
            <Link href="/materials?view=important" className={cn("inline-flex items-center gap-1 rounded-full px-4 py-1.5 text-sm font-medium", sp.view === "important" ? "bg-brand text-white" : "bg-brand-soft text-brand")}><Star className="size-4" /> আমার গুরুত্বপূর্ণ</Link>
          </div>
          {!materials?.length ? (
            <EmptyState icon={FileText} title={sp.view === "important" ? "গুরুত্বপূর্ণ হিসেবে কোনো নোট চিহ্নিত করোনি" : "কোনো নোট পাওয়া যায়নি"} description="ফিল্টার পরিবর্তন করে দেখো।" />
          ) : (
            <ul className="grid gap-3 sm:grid-cols-2">
              {(materials as any[]).map((m) => {
                const Icon = m.mime_type.startsWith("image/") ? FileImage : FileText;
                return (
                  <li key={m.id}><Link href={`/materials/${m.id}`}><Card className="card-hover flex h-full gap-3 p-4">
                    <div className="h-fit rounded-xl bg-brand-soft p-2.5 text-brand"><Icon className="size-5" /></div>
                    <div className="min-w-0 flex-1">
                      <p className="font-semibold">{m.title}</p>
                      <p className="text-xs text-ink-soft">{m.subjects?.name}{m.chapters ? ` · অধ্যায় ${bn(m.chapters.chapter_number)}` : ""}</p>
                      <p className="mt-1 truncate text-xs text-ink-soft">{m.file_name} · {formatBytes(m.file_size)} · {formatDate(m.created_at)}</p>
                      <div className="mt-2 flex flex-wrap gap-1">
                        {m.is_premium && <Badge className="bg-amber-500 text-white"><Crown className="size-3" /> Premium <Lock className="size-3" /></Badge>}
                        {m.is_important && <Badge variant="warning">শিক্ষকের পরামর্শ</Badge>}
                        {marked.has(m.id) && <Badge><Star className="size-3" /> গুরুত্বপূর্ণ</Badge>}
                      </div>
                    </div>
                  </Card></Link></li>
                );
              })}
            </ul>
          )}
        </div>
        <aside>
          <Card className="p-5">
            <h2 className="mb-3 flex items-center gap-2 font-bold"><History className="size-4 text-brand" /> সম্প্রতি দেখা</h2>
            {!recent?.length ? <p className="text-sm text-ink-muted">এখনো কোনো নোট দেখোনি।</p> : (
              <ul className="space-y-1">
                {(recent as any[]).filter((r) => r.study_materials).map((r) => (
                  <li key={r.study_materials.id}><Link href={`/materials/${r.study_materials.id}`} className="block rounded-lg p-2 text-sm hover:bg-brand-soft">{r.study_materials.title}<span className="block text-xs text-ink-soft">{formatDate(r.viewed_at, true)}</span></Link></li>
                ))}
              </ul>
            )}
          </Card>
        </aside>
      </div>
    </div>
  );
}
