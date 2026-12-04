import Link from "next/link";
import type { Metadata } from "next";
import { BookOpen, ClipboardCheck, FileText, ListOrdered, Search } from "lucide-react";
import { Input } from "@/components/ui/form";
import { Button } from "@/components/ui/button";
import { EmptyState, PageHeader } from "@/components/ui/misc";
import { db, likePattern } from "@/lib/db";
import { getSession } from "@/lib/auth";
import { EXAM_CATEGORIES } from "@/lib/constants";
import { bn } from "@/lib/utils";

export const metadata: Metadata = { title: "খুঁজুন" };

export default async function SearchPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const q = ((await searchParams).q ?? "").trim().slice(0, 80);
  const { user } = await getSession();
  let results: { subjects: any[]; chapters: any[]; materials: any[]; exams: any[] } | null = null;

  if (q.length >= 2) {
    const supabase = await db();
    const p = likePattern(q);
    const [subjects, chapters, materials, exams] = await Promise.all([
      supabase.from("subjects").select("id, name, slug").eq("is_published", true).ilike("name", p).limit(10),
      supabase.from("chapters").select("id, title, chapter_number, subjects!inner(name, slug, is_published)").eq("is_published", true).ilike("title", p).limit(15),
      user ? supabase.from("study_materials").select("id, title, subjects(name)").eq("is_published", true).ilike("title", p).limit(15) : Promise.resolve({ data: [] }),
      supabase.from("exams").select("id, title, category").eq("is_published", true).ilike("title", p).limit(10),
    ]);
    results = { subjects: subjects.data ?? [], chapters: chapters.data ?? [], materials: materials.data ?? [], exams: exams.data ?? [] };
  }
  const total = results ? results.subjects.length + results.chapters.length + results.materials.length + results.exams.length : 0;

  return (
    <div className="container max-w-3xl py-10">
      <PageHeader title="খুঁজুন" description="বিষয়, অধ্যায়, নোট বা পরীক্ষার নাম লিখে খোঁজো।" />
      <form role="search" className="mb-8 flex gap-2" action="/search">
        <label htmlFor="q" className="sr-only">খোঁজার শব্দ</label>
        <Input id="q" name="q" defaultValue={q} placeholder="যেমন: গণিত, বীজগণিত, মডেল টেস্ট…" autoFocus minLength={2} maxLength={80} />
        <Button type="submit"><Search /> খুঁজুন</Button>
      </form>
      {q.length > 0 && q.length < 2 && <p className="text-sm text-ink-muted">কমপক্ষে ২টি অক্ষর লেখো।</p>}
      {results && total === 0 && <EmptyState icon={Search} title={`"${q}" এর জন্য কিছু পাওয়া যায়নি`} description="ভিন্ন শব্দ দিয়ে আবার চেষ্টা করো।" />}
      {results && total > 0 && (
        <div className="space-y-8">
          <p className="text-sm text-ink-muted">{bn(total)}টি ফলাফল</p>
          <Group title="বিষয়" icon={BookOpen} items={results.subjects.map((s) => ({ href: `/subjects/${s.slug}`, title: s.name }))} />
          <Group title="অধ্যায়" icon={ListOrdered} items={results.chapters.filter((c) => c.subjects?.is_published).map((c) => ({ href: `/subjects/${c.subjects.slug}/${c.chapter_number}`, title: c.title, meta: `${c.subjects.name} · অধ্যায় ${bn(c.chapter_number)}` }))} />
          <Group title="নোট ও রিসোর্স" icon={FileText} items={results.materials.map((m) => ({ href: `/materials/${m.id}`, title: m.title, meta: m.subjects?.name }))} />
          <Group title="পরীক্ষা" icon={ClipboardCheck} items={results.exams.map((e) => ({ href: `/exams/${e.id}`, title: e.title, meta: EXAM_CATEGORIES[e.category] }))} />
          {!user && <p className="text-sm text-ink-muted">নোট খুঁজতে <Link href={`/login?next=/search?q=${encodeURIComponent(q)}`} className="font-semibold text-brand">লগইন করো</Link>।</p>}
        </div>
      )}
    </div>
  );
}

function Group({ title, icon: Icon, items }: { title: string; icon: typeof Search; items: { href: string; title: string; meta?: string }[] }) {
  if (!items.length) return null;
  return (
    <section>
      <h2 className="mb-2 flex items-center gap-2 font-bold"><Icon className="size-4 text-brand" /> {title}</h2>
      <ul className="divide-y divide-brand-100 rounded-xl border border-brand-100">
        {items.map((i) => <li key={i.href}><Link href={i.href} className="block px-4 py-3 hover:bg-brand-soft"><span className="font-medium">{i.title}</span>{i.meta && <span className="block text-xs text-ink-soft">{i.meta}</span>}</Link></li>)}
      </ul>
    </section>
  );
}
