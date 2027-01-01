import Link from "next/link";
import type { Metadata } from "next";
import { BookOpen, CheckCircle2, Clock, Crown, FileText, Lock, MessageCircle } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/misc";
import { db } from "@/lib/db";
import { getSession } from "@/lib/auth";
import { getPremiumSettings, premiumPrice } from "@/lib/premium";
import { bn, cn, formatBytes, formatDate } from "@/lib/utils";

export const metadata: Metadata = {
  title: "Premium PDF বই",
  description: "JayoVerse-এর Premium PDF বই ও প্র্যাকটিস বইসমূহ। ফ্রি নোট ও বই আগের মতোই সবার জন্য ফ্রি।",
};

const FACEBOOK_URL = "https://facebook.com/jayoverse";

// Cover gradients (no cover images — subject + icon on a gradient block).
const COVERS = [
  "from-brand-dark via-brand to-brand-light",
  "from-emerald-700 via-teal-600 to-cyan-500",
  "from-amber-600 via-orange-500 to-amber-400",
  "from-sky-700 via-sky-600 to-cyan-400",
  "from-violet-700 via-purple-600 to-fuchsia-500",
  "from-rose-700 via-rose-600 to-orange-400",
];

export default async function PremiumPage() {
  const supabase = await db();
  // Only public catalogue fields are selected: premium files stay locked
  // in storage for non-staff, and nothing about the file itself is exposed.
  const { user } = await getSession();
  const settings = await getPremiumSettings(supabase);
  const { data: materials } = await supabase
    .from("study_materials")
    .select("id, title, description, file_size, mime_type, premium_price, created_at, subjects(name, slug)")
    .eq("is_published", true)
    .eq("is_premium", true)
    .order("created_at", { ascending: false })
    .limit(100);
  const items = (materials ?? []) as any[];
  // Per-student state: unlocked books and pending payment requests.
  const entitled = new Set<string>();
  const pending = new Set<string>();
  if (user && items.length) {
    const [{ data: ents }, { data: reqs }] = await Promise.all([
      supabase.from("premium_entitlements").select("material_id").eq("user_id", user.id),
      supabase.from("premium_payment_requests").select("material_id").eq("user_id", user.id).eq("status", "pending"),
    ]);
    (ents ?? []).forEach((e: any) => entitled.add(e.material_id));
    (reqs ?? []).forEach((r: any) => pending.add(r.material_id));
  }

  return (
    <div className="container py-8">
      {/* Hero */}
      <section className="relative mb-8 overflow-hidden rounded-3xl bg-gradient-to-br from-brand-dark via-brand to-brand-light px-6 py-10 text-white md:px-10">
        <div aria-hidden className="absolute -right-16 -top-16 size-56 rounded-full bg-white/10" />
        <div aria-hidden className="absolute -bottom-24 right-32 size-64 rounded-full bg-white/10" />
        <div className="relative max-w-2xl">
          <Badge className="bg-amber-400 text-amber-950">
            <Crown className="size-3.5" /> Premium
          </Badge>
          <h1 className="mt-4 text-3xl font-bold md:text-4xl">Premium PDF বই</h1>
          <p className="mt-3 leading-relaxed text-white/90">
            বিষয়ভিত্তিক পূর্ণাঙ্গ প্র্যাকটিস বই ও বিশেষ PDF এখন Premium-এ।
            {settings.ready
              ? " পছন্দের বইটিতে ক্লিক করে বিকাশে Send Money করে নম্বরটি জানিয়ে দাও — যাচাই করে অনুমোদন দিলেই বইটি তোমার অ্যাকাউন্টে খুলে যাবে।"
              : " পেমেন্ট শীঘ্রই আসছে — ততক্ষণে পছন্দের বইটি পেতে আমাদের Facebook পেজে মেসেজ করো।"}
          </p>
          <p className="mt-2 leading-relaxed text-white/90">
            আর যা ফ্রি ছিল, তা ফ্রিই থাকবে — ফ্রি নোট, ফ্রি বই ও পরীক্ষা আগের মতোই সবার জন্য খোলা।
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <a
              href={FACEBOOK_URL}
              target="_blank"
              rel="noopener noreferrer"
              className={cn(buttonVariants({ size: "lg" }), "bg-amber-400 text-amber-950 hover:bg-amber-300")}
            >
              <MessageCircle /> Premium পেতে মেসেজ করো
            </a>
            <Link
              href="/materials"
              className={cn(buttonVariants({ size: "lg", variant: "outline" }), "border-white/50 bg-transparent text-white hover:bg-white/10 hover:text-white")}
            >
              <FileText /> ফ্রি নোট দেখো
            </Link>
          </div>
        </div>
      </section>

      <div className="mb-4 flex items-end justify-between gap-3">
        <h2 className="flex items-center gap-2 text-xl font-bold">
          <Crown className="size-5 text-amber-500" /> Premium বইসমূহ
        </h2>
        {items.length > 0 && <p className="text-sm text-ink-soft">মোট {bn(items.length)}টি</p>}
      </div>

      {!items.length ? (
        <EmptyState
          icon={Crown}
          title="এখনো কোনো Premium PDF যোগ করা হয়নি"
          description="শীঘ্রই Premium বই আসছে। ততক্ষণে ফ্রি নোট ও বইগুলো দেখে নাও।"
          action={
            <a href={FACEBOOK_URL} target="_blank" rel="noopener noreferrer" className={buttonVariants()}>
              <MessageCircle /> Premium পেতে মেসেজ করো
            </a>
          }
        />
      ) : (
        <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((m, i) => (
            <li key={m.id}>
              <Card className="card-hover flex h-full flex-col overflow-hidden">
                {/* Gradient cover: subject + icon, no image */}
                <div className={cn("relative flex h-36 flex-col justify-between bg-gradient-to-br p-5 text-white", COVERS[i % COVERS.length])}>
                  <div aria-hidden className="absolute -right-8 -top-10 size-32 rounded-full bg-white/10" />
                  <div aria-hidden className="absolute -bottom-14 left-16 size-36 rounded-full bg-black/10" />
                  <div className="relative flex items-start justify-between gap-2">
                    <span className="rounded-xl bg-white/20 p-2.5">
                      <BookOpen className="size-6" aria-hidden />
                    </span>
                    <Badge className="bg-amber-400 text-amber-950">
                      <Crown className="size-3" /> Premium
                    </Badge>
                  </div>
                  <p className="relative text-lg font-bold leading-snug">{m.subjects?.name ?? "Premium PDF"}</p>
                </div>

                <div className="flex flex-1 flex-col p-5">
                  <h3 className="font-bold leading-snug">
                    <Link href={`/materials/${m.id}`} className="hover:text-brand">{m.title}</Link>
                  </h3>
                  {m.subjects?.slug ? (
                    <Link href={`/subjects/${m.subjects.slug}`} className="mt-1 text-sm text-ink-soft hover:text-brand">
                      {m.subjects.name}
                    </Link>
                  ) : (
                    <p className="mt-1 text-sm text-ink-soft">{m.subjects?.name}</p>
                  )}
                  {m.description && <p className="mt-2 line-clamp-2 text-sm text-ink-muted">{m.description}</p>}
                  <p className="mt-3 text-xs text-ink-soft">
                    {m.mime_type === "application/pdf" ? "PDF" : "ফাইল"} · {formatBytes(m.file_size)} · {formatDate(m.created_at)}
                  </p>
                  {entitled.has(m.id) ? (
                    <p className="mt-3 inline-flex items-center gap-1.5 text-sm font-medium text-emerald-700">
                      <CheckCircle2 className="size-4" aria-hidden /> তোমার জন্য খোলা আছে
                    </p>
                  ) : pending.has(m.id) ? (
                    <p className="mt-3 inline-flex items-center gap-1.5 text-sm font-medium text-amber-700">
                      <Clock className="size-4" aria-hidden /> পেমেন্ট যাচাই করা হচ্ছে
                    </p>
                  ) : (
                    <p className="mt-3 inline-flex items-center gap-1.5 text-sm font-medium text-amber-700">
                      <Lock className="size-4" aria-hidden /> Premium — লক করা আছে
                      {settings.ready && premiumPrice(m.premium_price, settings) ? (
                        <span className="ml-1 text-base font-bold text-ink">৳{bn(premiumPrice(m.premium_price, settings)!)}</span>
                      ) : null}
                    </p>
                  )}
                  {entitled.has(m.id) ? (
                    <Link href={`/materials/${m.id}`} className={cn(buttonVariants(), "mt-4 w-full")}>
                      <BookOpen /> বইটি পড়ো / ডাউনলোড করো
                    </Link>
                  ) : pending.has(m.id) ? (
                    <Link href={`/materials/${m.id}`} className={cn(buttonVariants({ variant: "outline" }), "mt-4 w-full")}>
                      <Clock /> অবস্থা দেখো
                    </Link>
                  ) : settings.ready && premiumPrice(m.premium_price, settings) ? (
                    <Link href={`/materials/${m.id}`} className={cn(buttonVariants(), "mt-4 w-full")}>
                      <Crown /> বিকাশে কিনে খুলো
                    </Link>
                  ) : (
                    <a href={FACEBOOK_URL} target="_blank" rel="noopener noreferrer" className={cn(buttonVariants(), "mt-4 w-full")}>
                      <MessageCircle /> Premium পেতে মেসেজ করো
                    </a>
                  )}
                </div>
              </Card>
            </li>
          ))}
        </ul>
      )}

      <p className="mt-8 text-center text-sm text-ink-muted">
        Premium নিয়ে কোনো প্রশ্ন থাকলে{" "}
        <a href={FACEBOOK_URL} target="_blank" rel="noopener noreferrer" className="font-semibold text-brand hover:underline">
          Facebook পেজে মেসেজ করো
        </a>
        । ফ্রি রিসোর্সের জন্য{" "}
        <Link href="/materials" className="font-semibold text-brand hover:underline">নোট ও রিসোর্স</Link>{" "}
        পেজটি দেখো।
      </p>
    </div>
  );
}
