import Link from "next/link";
import type { Metadata } from "next";
import { ArrowLeft, Download, ExternalLink, Star } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { ActionForm, SubmitButton } from "@/components/action-form";
import { getSession } from "@/lib/auth";
import { db, orNotFound } from "@/lib/db";
import { toggleBookmark } from "@/lib/actions/student";
import { bn, formatBytes, formatDate } from "@/lib/utils";

export const metadata: Metadata = { title: "নোট", robots: { index: false } };

export default async function MaterialPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { user } = await getSession();
  if (!/^[0-9a-f-]{36}$/i.test(id)) orNotFound(null);
  const supabase = await db();
  const m = orNotFound((await supabase.from("study_materials").select("*, subjects(name, slug), chapters(chapter_number, title)").eq("id", id).maybeSingle()).data) as any;

  const [view, download, bm] = await Promise.all([
    supabase.storage.from("materials").createSignedUrl(m.file_path, 3600),
    supabase.storage.from("materials").createSignedUrl(m.file_path, 3600, { download: m.file_name }),
    user ? supabase.from("material_bookmarks").select("material_id").eq("user_id", user.id).eq("material_id", id).maybeSingle() : Promise.resolve({ data: null }),
    user ? supabase.from("material_views").upsert({ user_id: user.id, material_id: id, viewed_at: new Date().toISOString() }) : Promise.resolve({}),
  ]);
  const bookmarked = Boolean(bm.data);
  const url = view.data?.signedUrl;

  return (
    <div className="container py-8">
      <Link href="/materials" className="mb-4 inline-flex items-center gap-1 text-sm text-brand hover:underline"><ArrowLeft className="size-4" /> সব নোট</Link>
      <div className="mb-4 flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
        <div>
          <h1 className="text-2xl font-bold">{m.title}</h1>
          <p className="mt-1 text-sm text-ink-muted">
            <Link href={`/subjects/${m.subjects?.slug}`} className="hover:text-brand">{m.subjects?.name}</Link>
            {m.chapters && <> · অধ্যায় {bn(m.chapters.chapter_number)}: {m.chapters.title}</>}
          </p>
          <p className="mt-1 text-xs text-ink-soft">{m.file_name} · {formatBytes(m.file_size)} · আপলোড {formatDate(m.created_at)}</p>
          {m.is_important && <Badge variant="warning" className="mt-2">শিক্ষকের পরামর্শ: গুরুত্বপূর্ণ</Badge>}
          {m.description && <p className="mt-3 max-w-2xl whitespace-pre-line text-ink-muted">{m.description}</p>}
        </div>
        <div className="flex flex-wrap gap-2">
          {user && (
          <ActionForm action={toggleBookmark.bind(null, id, bookmarked)}>
            <SubmitButton variant={bookmarked ? "secondary" : "outline"}><Star className={bookmarked ? "fill-current" : ""} /> {bookmarked ? "গুরুত্বপূর্ণ চিহ্নিত" : "গুরুত্বপূর্ণ চিহ্ন দাও"}</SubmitButton>
          </ActionForm>
          )}
          {download.data?.signedUrl && <a href={download.data.signedUrl} className={buttonVariants()}><Download /> ডাউনলোড</a>}
          {url && <a href={url} target="_blank" rel="noopener noreferrer" className={buttonVariants({ variant: "ghost" })}><ExternalLink /> নতুন ট্যাবে</a>}
        </div>
      </div>
      <div className="overflow-hidden rounded-2xl border border-brand-100 bg-brand-soft">
        {!url ? (
          <p className="p-10 text-center text-ink-muted">ফাইলটি এই মুহূর্তে লোড করা যাচ্ছে না। পরে আবার চেষ্টা করো।</p>
        ) : m.mime_type === "application/pdf" ? (
          <iframe src={`${url}#view=FitH`} title={m.title} className="h-[78vh] w-full bg-white" />
        ) : m.mime_type.startsWith("video/") ? (
          <video src={url} controls playsInline preload="metadata" className="mx-auto max-h-[80vh] w-full bg-black" />
        ) : m.mime_type.startsWith("image/") ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={url} alt={m.title} className="mx-auto max-h-[80vh] w-auto" />
        ) : (
          <p className="p-10 text-center text-ink-muted">এই ধরনের ফাইল ব্রাউজারে দেখানো যায় না। উপরের “ডাউনলোড” বোতাম চাপো।</p>
        )}
      </div>
    </div>
  );
}
