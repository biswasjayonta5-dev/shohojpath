import Link from "next/link";
import type { Metadata } from "next";
import { ArrowLeft, Crown, Download, ExternalLink, Lock, Star } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { ActionForm, SubmitButton } from "@/components/action-form";
import { getSession } from "@/lib/auth";
import { db, orNotFound } from "@/lib/db";
import { toggleBookmark } from "@/lib/actions/student";
import { getPremiumSettings, premiumPrice } from "@/lib/premium";
import { PremiumCheckout } from "@/components/site/premium-checkout";
import { bn, formatBytes, formatDate } from "@/lib/utils";

export const metadata: Metadata = { title: "নোট", robots: { index: false } };

export default async function MaterialPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { user, profile } = await getSession();
  if (!/^[0-9a-f-]{36}$/i.test(id)) orNotFound(null);
  const supabase = await db();
  const m = orNotFound((await supabase.from("study_materials").select("*, subjects(name, slug), chapters(chapter_number, title)").eq("id", id).maybeSingle()).data) as any;

  const isStaff = profile?.role === "teacher" || profile?.role === "admin";
  // Premium unlock: staff always; a student only with an approved entitlement.
  let entitled = false;
  let requestStatus: "pending" | "approved" | "rejected" | null = null;
  if (m.is_premium && user && !isStaff) {
    const [{ data: ent }, { data: req }] = await Promise.all([
      supabase.from("premium_entitlements").select("material_id").eq("user_id", user.id).eq("material_id", id).maybeSingle(),
      supabase.from("premium_payment_requests").select("status").eq("user_id", user.id).eq("material_id", id).order("created_at", { ascending: false }).limit(1).maybeSingle(),
    ]);
    entitled = Boolean(ent);
    requestStatus = (req?.status as typeof requestStatus) ?? null;
  }
  const locked = Boolean(m.is_premium) && !isStaff && !entitled;

  // Premium + locked: never create signed URLs (storage policy would
  // refuse anyway) and never expose file_name / download / embed.
  if (locked) {
    const settings = await getPremiumSettings(supabase);
    return (
      <div className="container py-8">
        <Link href="/materials" className="mb-4 inline-flex items-center gap-1 text-sm text-brand hover:underline"><ArrowLeft className="size-4" /> সব নোট</Link>
        <div className="mx-auto max-w-2xl overflow-hidden rounded-3xl border border-amber-200 bg-white shadow-card">
          <div className="relative bg-gradient-to-br from-brand-dark via-brand to-brand-light px-6 py-10 text-center text-white">
            <div aria-hidden className="absolute -right-12 -top-12 size-40 rounded-full bg-white/10" />
            <div aria-hidden className="absolute -bottom-16 left-10 size-44 rounded-full bg-white/10" />
            <div className="relative">
              <span className="mx-auto flex size-16 items-center justify-center rounded-full bg-white/20">
                <Lock className="size-8" aria-hidden />
              </span>
              <Badge className="mt-4 bg-amber-400 text-amber-950"><Crown className="size-3.5" /> Premium</Badge>
              <h1 className="mt-3 text-2xl font-bold">{m.title}</h1>
              <p className="mt-1 text-sm text-white/90">
                {m.subjects?.slug ? (
                  <Link href={`/subjects/${m.subjects.slug}`} className="hover:underline">{m.subjects?.name}</Link>
                ) : m.subjects?.name}
                {m.chapters && <> · অধ্যায় {bn(m.chapters.chapter_number)}: {m.chapters.title}</>}
              </p>
              <p className="mt-1 text-xs text-white/80">{m.mime_type === "application/pdf" ? "PDF" : "ফাইল"} · {formatBytes(m.file_size)} · আপলোড {formatDate(m.created_at)}</p>
            </div>
          </div>
          <div className="px-6 py-8 text-center">
            {m.description && <p className="mx-auto mb-5 max-w-xl whitespace-pre-line text-ink-muted">{m.description}</p>}
            <p className="font-semibold text-ink">এটি একটি Premium PDF — লক করা আছে</p>
            <PremiumCheckout
              materialId={id}
              price={premiumPrice(m.premium_price, settings)}
              settings={settings}
              loggedIn={Boolean(user)}
              requestStatus={requestStatus}
            />
            <p className="mx-auto mt-5 max-w-md text-sm text-ink-muted">
              ফ্রি নোট ও বই আগের মতোই সবার জন্য ফ্রি থাকবে।
            </p>
          </div>
        </div>
      </div>
    );
  }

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
          {(m.is_premium || m.is_important) && (
            <div className="mt-2 flex flex-wrap gap-1">
              {m.is_premium && <Badge className="bg-amber-500 text-white"><Crown className="size-3" /> Premium <Lock className="size-3" /></Badge>}
              {m.is_important && <Badge variant="warning">শিক্ষকের পরামর্শ: গুরুত্বপূর্ণ</Badge>}
            </div>
          )}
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
