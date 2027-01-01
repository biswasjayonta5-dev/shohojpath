import Link from "next/link";
import {
  ArrowRight, BarChart3, BookOpen, BookOpenCheck, BrainCircuit, CalendarCheck2,
  Camera, CheckCircle2, ClipboardCheck, Crown, Facebook, FileText, GraduationCap,
  Library, Lock, Megaphone, PenLine, Quote, ShieldCheck, Smartphone, Sparkles,
  Target, Timer,
} from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { SubjectIcon } from "@/components/site/subject-icon";
import { InstructorPanel } from "@/components/site/instructor-panel";
import { createClient as createAnonClient } from "@supabase/supabase-js";
import { unstable_cache } from "next/cache";
import { supabaseConfigured } from "@/lib/auth";
import { EXAM_CATEGORIES, SUBJECT_GROUPS } from "@/lib/constants";
import { bn, cn, formatDate } from "@/lib/utils";

export const revalidate = 60;

type Stats = { students: number; subjects: number; questions: number; exams_completed: number };

const getHomeData = unstable_cache(async () => {
  if (!supabaseConfigured()) return { stats: null, subjects: [], exams: [], notices: [], testimonials: [] };
  try {
    const supabase = createAnonClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!);
    const [stats, subjects, exams, notices, testimonials] = await Promise.all([
      supabase.rpc("public_stats"),
      supabase.from("subjects").select("id, name, slug, icon, student_group, description").eq("is_published", true).order("sort_order").limit(8),
      supabase.from("exams").select("id, title, category, duration_minutes, total_marks, question_count, mcq_count, cq_count, starts_at, subjects(name)").eq("is_published", true).order("created_at", { ascending: false }).limit(6),
      supabase.from("announcements").select("id, title, body, created_at, is_pinned").eq("is_published", true).order("is_pinned", { ascending: false }).order("created_at", { ascending: false }).limit(3),
      supabase.from("testimonials").select("id, name, school_name, body").eq("is_approved", true).order("created_at", { ascending: false }).limit(3),
    ]);
    return {
      stats: (stats.data as Stats | null) ?? null,
      subjects: subjects.data ?? [],
      exams: exams.data ?? [],
      notices: notices.data ?? [],
      testimonials: testimonials.data ?? [],
    };
  } catch {
    return { stats: null, subjects: [], exams: [], notices: [], testimonials: [] };
  }
}, ["home-data"], { revalidate: 60 });

const TILES = [
  { href: "/subjects", label: "বিষয়সমূহ", sub: `${bn(17)}টি বিষয়`, icon: BookOpen },
  { href: "/exams", label: "পরীক্ষা", sub: `${bn(339)}টি MCQ+CQ`, icon: ClipboardCheck },
  { href: "/mentor", label: "AI Mentor", sub: "প্রশ্নের উত্তর", icon: BrainCircuit },
  { href: "/planner", label: "Study Planner", sub: "স্মার্ট রুটিন", icon: CalendarCheck2 },
  { href: "/materials", label: "PDF নোট", sub: "বই ও নোট", icon: Library },
  { href: "/premium", label: "Premium PDF", sub: "প্র্যাকটিস বই", icon: Crown },
];

export default async function HomePage() {
  const { stats, subjects, exams, notices, testimonials } = await getHomeData();
  const subjectCount = stats?.subjects && stats.subjects > 0 ? stats.subjects : 17;

  return (
    <>
      {/* ---------- Hero ---------- */}
      <section className="relative overflow-hidden bg-brand-soft">
        <div aria-hidden className="pointer-events-none absolute -right-24 -top-24 size-72 rounded-full bg-sky-200/50 blur-3xl" />
        <div aria-hidden className="pointer-events-none absolute -bottom-32 -left-24 size-72 rounded-full bg-brand-200/60 blur-3xl" />
        <div className="container relative grid items-center gap-10 py-12 md:py-16 lg:grid-cols-[1.1fr_0.9fr]">
          <div>
            <Badge variant="solid" className="mb-4 bg-white !text-brand shadow-card">
              <GraduationCap className="size-3.5" aria-hidden /> দশম শ্রেণি · SSC প্রস্তুতি
            </Badge>
            <h1 className="text-balance text-4xl font-bold leading-[1.15] text-ink sm:text-5xl">
              SSC প্রস্তুতির সবকিছু,<br />
              <span className="text-brand">এক জায়গায়।</span>
            </h1>
            <p className="mt-4 max-w-xl text-lg font-medium text-ink-muted">
              অধ্যায়ভিত্তিক নোট, {bn(339)}টি MCQ+CQ পরীক্ষা, AI দিয়ে CQ খাতা মূল্যায়ন,
              AI Mentor আর স্মার্ট রুটিন—গুছিয়ে পড়ো, নিজেকে যাচাই করো।
            </p>
            <div className="mt-7 flex flex-wrap gap-3">
              <Link href="/register" className={buttonVariants({ size: "lg" })}>
                বিনামূল্যে শুরু করো <ArrowRight />
              </Link>
              <Link href="/exams" className={buttonVariants({ size: "lg", variant: "outline" })}>
                <ClipboardCheck /> পরীক্ষা দাও
              </Link>
            </div>
            <ul className="mt-6 flex flex-wrap gap-2 text-sm font-semibold text-brand">
              {[`${bn(subjectCount)}টি বিষয়`, `${bn(339)}টি পরীক্ষা`, "MCQ + CQ", "AI খাতা মূল্যায়ন"].map((s) => (
                <li key={s} className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1.5 shadow-card">
                  <CheckCircle2 className="size-4 text-brand-light" aria-hidden />{s}
                </li>
              ))}
            </ul>
          </div>

          {/* Featured free package card */}
          <div className="mx-auto w-full max-w-md overflow-hidden rounded-3xl border border-brand-100 bg-white shadow-lift">
            <div className="relative bg-gradient-to-br from-brand-dark via-brand to-brand-light px-6 py-8 text-white">
              <Badge className="absolute right-5 top-5 bg-amber-400 font-bold !text-amber-950">সম্পূর্ণ ফ্রি</Badge>
              <p className="text-sm font-semibold text-white/85">SSC প্রস্তুতি প্যাকেজ</p>
              <p className="mt-1 text-2xl font-bold leading-snug">নোট + মডেল টেস্ট<br />+ AI রুটিন</p>
            </div>
            <div className="p-5">
              <ul className="grid grid-cols-2 gap-2">
                {[
                  `${bn(subjectCount)}টি বিষয়ের নোট`, "অধ্যায়ভিত্তিক PDF",
                  `${bn(339)}টি MCQ+CQ পরীক্ষা`, "AI CQ মূল্যায়ন",
                  "AI Study Planner", "দুর্বল টপিক বিশ্লেষণ",
                ].map((f) => (
                  <li key={f} className="inline-flex items-center gap-1.5 rounded-full border border-brand-200 px-2.5 py-1 text-xs font-medium text-ink">
                    <CheckCircle2 className="size-3.5 shrink-0 text-brand-light" aria-hidden />{f}
                  </li>
                ))}
              </ul>
              <p className="mt-4 text-2xl font-bold text-brand">
                ৳০ <span className="text-sm font-medium text-ink-soft">· কোনো ফি নেই</span>
              </p>
            </div>
            <Link href="/register" className="block bg-brand py-3.5 text-center font-bold text-white transition hover:bg-brand-dark">
              ফ্রি শুরু করো
            </Link>
          </div>
        </div>

        {/* Feature tiles */}
        <div className="container relative pb-12 md:pb-16">
          <ul className="grid grid-cols-3 gap-3 lg:grid-cols-6">
            {TILES.map((t) => (
              <li key={t.href}>
                <Link
                  href={t.href}
                  className={cn(
                    "flex h-full flex-col items-center gap-1 rounded-2xl px-2 py-5 text-center shadow-card transition hover:-translate-y-0.5 hover:shadow-lift",
                    t.href === "/premium"
                      ? "bg-gradient-to-br from-amber-400 to-amber-500 text-amber-950"
                      : "bg-white text-ink hover:text-brand",
                  )}
                >
                  <t.icon className={cn("size-7", t.href === "/premium" ? "text-amber-950" : "text-brand")} strokeWidth={1.6} aria-hidden />
                  <span className="text-sm font-bold leading-tight">{t.label}</span>
                  <span className={cn("text-[11px] font-medium", t.href === "/premium" ? "text-amber-900" : "text-ink-soft")}>{t.sub}</span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* ---------- Stats strip (verified figures only) ---------- */}
      <section aria-label="পরিসংখ্যান" className="border-b border-brand-100 bg-white">
        <div className="container grid grid-cols-2 gap-6 py-8 md:grid-cols-4">
          {[
            { icon: BookOpenCheck, value: bn(subjectCount), label: "বিষয়ের নোট ও অনুশীলন" },
            { icon: ClipboardCheck, value: bn(339), label: "MCQ+CQ পরীক্ষা" },
            { icon: PenLine, value: "MCQ+CQ", label: "টাইমারসহ পরীক্ষা" },
            { icon: Sparkles, value: "AI", label: "CQ খাতা মূল্যায়ন" },
          ].map((s) => (
            <div key={s.label} className="flex items-center gap-3">
              <div className="rounded-xl bg-brand-soft p-3 text-brand"><s.icon className="size-6" aria-hidden /></div>
              <div>
                <p className="text-2xl font-bold leading-none text-ink">{s.value}</p>
                <p className="mt-1 text-sm text-ink-muted">{s.label}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* ---------- Subjects ---------- */}
      <section className="section">
        <div className="container">
          <SectionTitle eyebrow="বিষয়সমূহ" title="যে বিষয় দিয়ে শুরু করতে চাও" sub="প্রতিটি বিষয়ে অধ্যায়ভিত্তিক নোট, PDF আর অনুশীলনী।" />
          {subjects.length === 0 ? (
            <p className="text-center text-ink-muted">বিষয়গুলো শিগগিরই যোগ করা হবে।</p>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {subjects.map((s, i) => (
                <Link key={s.id} href={`/subjects/${s.slug}`} className="group">
                  <Card className="card-hover flex h-full flex-col overflow-hidden">
                    <div className={cn("relative px-5 py-6 text-white", ["bg-brand", "bg-teal-700", "bg-sky-700", "bg-brand-dark"][i % 4])}>
                      <Badge className="absolute right-4 top-4 bg-white/90 font-bold !text-brand">ফ্রি</Badge>
                      <SubjectIcon name={s.icon} className="size-9" />
                      <h3 className="mt-3 text-lg font-bold leading-snug">{s.name}</h3>
                      <p className="mt-0.5 text-xs font-medium text-white/80">{SUBJECT_GROUPS[s.student_group] ?? ""}</p>
                    </div>
                    <div className="flex flex-1 flex-col p-5">
                      {s.description && <p className="line-clamp-2 text-sm text-ink-muted">{s.description}</p>}
                      <ul className="mt-3 flex flex-wrap gap-1.5">
                        {["অধ্যায়ভিত্তিক নোট", "MCQ অনুশীলন", "CQ পরীক্ষা"].map((f) => (
                          <li key={f} className="inline-flex items-center gap-1 rounded-full border border-brand-200 px-2 py-0.5 text-[11px] font-medium text-ink">
                            <CheckCircle2 className="size-3 text-brand-light" aria-hidden />{f}
                          </li>
                        ))}
                      </ul>
                      <p className="mt-4 text-lg font-bold text-brand">৳০</p>
                    </div>
                    <span className="block bg-brand py-2.5 text-center text-sm font-bold text-white transition group-hover:bg-brand-dark">বিস্তারিত দেখো</span>
                  </Card>
                </Link>
              ))}
            </div>
          )}
          <div className="mt-8 text-center">
            <Link href="/subjects" className={buttonVariants({ variant: "outline", size: "lg" })}>
              সব {bn(subjectCount)}টি বিষয় দেখো <ArrowRight />
            </Link>
          </div>
        </div>
      </section>

      {/* ---------- Exams ---------- */}
      <section className="section bg-brand-soft">
        <div className="container">
          <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
            <SectionTitle eyebrow="পরীক্ষা" title="এখনই পরীক্ষা দাও" sub={`${bn(339)}টি পরীক্ষা—MCQ-র সঙ্গে CQ, টাইমারসহ।`} align="left" className="mb-0" />
            <Link href="/exams" className={buttonVariants({ variant: "link" })}>সব পরীক্ষা <ArrowRight /></Link>
          </div>
          {exams.length === 0 ? (
            <Card className="p-8 text-center">
              <Sparkles className="mx-auto size-8 text-brand" aria-hidden />
              <p className="mt-3 font-bold text-ink">নতুন পরীক্ষা শিগগিরই আসছে</p>
              <p className="mx-auto mt-1 max-w-md text-sm text-ink-muted">ততক্ষণে বিষয়ভিত্তিক নোট পড়ো আর AI Study Planner দিয়ে রুটিন বানিয়ে প্রস্তুতি গুছিয়ে নাও।</p>
              <div className="mt-5 flex flex-wrap justify-center gap-3">
                <Link href="/planner" className={buttonVariants()}><BrainCircuit /> রুটিন বানাও</Link>
                <Link href="/subjects" className={buttonVariants({ variant: "outline" })}>বিষয় দেখো</Link>
              </div>
            </Card>
          ) : (
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {(exams as any[]).map((exam) => (
                <Link key={exam.id} href={`/exams/${exam.id}`} className="group">
                  <Card className="card-hover flex h-full flex-col p-5">
                    <div className="mb-4 flex items-center justify-between gap-3">
                      <span className="inline-flex rounded-xl bg-brand-soft p-3 text-brand transition-colors group-hover:bg-brand group-hover:text-white">
                        <ClipboardCheck className="size-6" aria-hidden />
                      </span>
                      <span className="flex gap-1.5">
                        <Badge>{EXAM_CATEGORIES[exam.category] ?? "পরীক্ষা"}</Badge>
                        {exam.cq_count > 0 && <Badge variant="info">MCQ+CQ</Badge>}
                      </span>
                    </div>
                    <h3 className="font-bold text-ink">{exam.title}</h3>
                    <p className="mt-1 text-sm text-ink-soft">{exam.subjects?.name ?? "একাধিক বিষয়"}</p>
                    <p className="mt-4 flex flex-wrap gap-x-3 gap-y-1 text-sm font-semibold text-brand">
                      <span>MCQ {bn(exam.mcq_count ?? exam.question_count)}টি</span>
                      {exam.cq_count > 0 && <span>CQ {bn(exam.cq_count)}টি</span>}
                      <span>{bn(exam.total_marks)} নম্বর</span>
                      <span className="inline-flex items-center gap-1"><Timer className="size-4" aria-hidden />{bn(exam.duration_minutes)} মিনিট</span>
                    </p>
                    {exam.starts_at && <p className="mt-1 text-xs text-ink-soft">শুরু: {formatDate(exam.starts_at, true)}</p>}
                    <span className="mt-5 block rounded-xl bg-brand py-2.5 text-center text-sm font-bold text-white transition group-hover:bg-brand-dark">পরীক্ষা শুরু করো</span>
                  </Card>
                </Link>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* ---------- AI CQ marking + Mentor/Planner ---------- */}
      <section className="section">
        <div className="container">
          <SectionTitle eyebrow="AI সহায়তা" title="লিখিত খাতাও এখন মূল্যায়ন হবে" sub="শুধু MCQ নয়—CQ উত্তর লিখে বা ছবি তুলে জমা দিলেই AI অংশভিত্তিক নম্বর ও ফিডব্যাক দেবে।" />
          <div className="grid gap-4 lg:grid-cols-3">
            <div className="rounded-3xl bg-brand p-6 text-white shadow-lift md:p-8 lg:col-span-1">
              <span className="inline-flex rounded-2xl bg-white/15 p-3"><Camera className="size-7" aria-hidden /></span>
              <h3 className="mt-4 text-xl font-bold">AI CQ খাতা মূল্যায়ন</h3>
              <ol className="mt-4 space-y-3 text-sm text-white/90">
                {[
                  "CQ উত্তর টাইপ করো, অথবা খাতায় লিখে ছবি তোলো",
                  "AI ক, খ, গ, ঘ—প্রতিটি অংশে আলাদা নম্বর দেয়",
                  "বাংলায় ফিডব্যাক পাও, কোথায় নম্বর কাটল বুঝে নাও",
                  "শিক্ষক চাইলে নম্বর যাচাই করে ঠিক করে দিতে পারেন",
                ].map((step, i) => (
                  <li key={step} className="flex gap-3">
                    <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-white font-bold text-brand">{bn(i + 1)}</span>
                    <span>{step}</span>
                  </li>
                ))}
              </ol>
              <Link href="/exams" className={cn(buttonVariants({ size: "lg", variant: "secondary" }), "mt-6 bg-white")}>
                CQ পরীক্ষা দাও <ArrowRight />
              </Link>
            </div>
            <div className="grid gap-4 lg:col-span-2">
              {[
                {
                  href: "/mentor", icon: BrainCircuit, badge: "AI Mentor",
                  title: "আটকে গেলে প্রশ্ন করো, সহজ বাংলায় উত্তর পাও",
                  text: "অঙ্ক, ব্যাখ্যা বা ধারণা—ছবি বা PDF দিয়েও প্রশ্ন করা যায়। শিক্ষকের মতো ধাপে ধাপে বুঝিয়ে দেবে।",
                  cta: "Mentor-কে জিজ্ঞেস করো",
                },
                {
                  href: "/planner", icon: CalendarCheck2, badge: "AI Study Planner",
                  title: "পরীক্ষা কবে, প্রতিদিন কতক্ষণ পড়বে—রুটিনটা AI বানিয়ে দিক",
                  text: "পরীক্ষার তারিখ, দৈনিক পড়ার সময় আর দুর্বল বিষয় দিলেই রুটিন তৈরি। দুর্বল বিষয়ে বেশি সময়, প্রতিদিনের কাজ টিক দিয়ে অগ্রগতি দেখা যায়।",
                  cta: "ফ্রি রুটিন বানাও",
                },
              ].map((f) => (
                <Link key={f.href} href={f.href} className="group">
                  <Card className="card-hover flex h-full gap-4 p-6 md:p-7">
                    <span className="h-fit shrink-0 rounded-2xl bg-brand-soft p-3 text-brand transition-colors group-hover:bg-brand group-hover:text-white">
                      <f.icon className="size-7" aria-hidden />
                    </span>
                    <span>
                      <Badge>{f.badge}</Badge>
                      <span className="mt-2 block text-lg font-bold leading-snug text-ink md:text-xl">{f.title}</span>
                      <span className="mt-1.5 block text-sm text-ink-muted">{f.text}</span>
                      <span className="mt-3 inline-flex items-center gap-1.5 font-bold text-brand">
                        {f.cta} <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" aria-hidden />
                      </span>
                    </span>
                  </Card>
                </Link>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* ---------- Ebook / Premium PDF ---------- */}
      <section className="section bg-brand-soft">
        <div className="container">
          <SectionTitle eyebrow="বই ও PDF" title="পড়ার বই, হাতের মুঠোয়" sub="ফ্রি বই ডাউনলোড করো, আর প্র্যাকটিস বইয়ের Premium PDF দেখে নাও।" />
          <div className="grid gap-4 md:grid-cols-2">
            <Card className="card-hover flex flex-col p-6 md:p-8">
              <span className="flex items-center justify-between">
                <span className="inline-flex rounded-2xl bg-brand-soft p-3 text-brand"><BookOpen className="size-7" aria-hidden /></span>
                <Badge variant="solid">সম্পূর্ণ ফ্রি</Badge>
              </span>
              <h3 className="mt-4 text-xl font-bold text-ink">জীববিজ্ঞান বই (নবম–দশম শ্রেণি)</h3>
              <p className="mt-2 flex-1 text-sm text-ink-muted">
                অধ্যায়ভিত্তিক সহজ ব্যাখ্যাসহ পূর্ণাঙ্গ জীববিজ্ঞান বই—PDF ডাউনলোড করে অফলাইনেও পড়া যাবে।
                সঙ্গে অন্যান্য বিষয়ের নোট ও PDF পাবে নোট লাইব্রেরিতে।
              </p>
              <Link href="/materials" className={cn(buttonVariants({ size: "lg" }), "mt-6 self-start")}>
                <FileText /> ফ্রি বই ও নোট দেখো
              </Link>
            </Card>

            <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-neutral-900 via-brand-dark to-brand p-6 text-white shadow-lift md:p-8">
              <Crown aria-hidden className="pointer-events-none absolute -bottom-6 -right-4 size-36 text-white/10" />
              <span className="relative flex items-center justify-between">
                <span className="inline-flex rounded-2xl bg-amber-400 p-3 text-amber-950"><Crown className="size-7" aria-hidden /></span>
                <Badge className="bg-amber-400 font-bold !text-amber-950">Premium</Badge>
              </span>
              <h3 className="relative mt-4 text-xl font-bold">Premium PDF প্র্যাকটিস বই</h3>
              <p className="relative mt-2 text-sm text-white/85">
                বিষয়ভিত্তিক প্র্যাকটিস বই—অনুশীলনী প্রশ্ন আর সাজানো অধ্যায়সহ।
                কোন কোন বই আছে আর কীভাবে পাবে, বিস্তারিত দেখো Premium পেজে।
              </p>
              <ul className="relative mt-4 flex flex-wrap gap-2 text-xs font-semibold">
                {["প্র্যাকটিস বই", "অধ্যায়ভিত্তিক অনুশীলনী", "PDF ডাউনলোড"].map((f) => (
                  <li key={f} className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-2.5 py-1">
                    <Lock className="size-3.5" aria-hidden />{f}
                  </li>
                ))}
              </ul>
              <div className="relative mt-6 flex flex-wrap gap-3">
                <Link href="/premium" className="inline-flex h-12 items-center gap-2 rounded-xl bg-amber-400 px-6 text-base font-bold text-amber-950 transition hover:bg-amber-300">
                  <Crown className="size-5" aria-hidden /> Premium PDF দেখো
                </Link>
                <a href="https://facebook.com/jayoverse" target="_blank" rel="noreferrer"
                  className="inline-flex h-12 items-center gap-2 rounded-xl border border-white/40 px-5 font-semibold text-white transition hover:bg-white/10">
                  <Facebook className="size-5" aria-hidden /> Facebook পেজ
                </a>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ---------- How it works ---------- */}
      <section className="section">
        <div className="container">
          <SectionTitle eyebrow="কীভাবে কাজ করে" title="চার ধাপে গুছিয়ে প্রস্তুতি" />
          <ol className="grid gap-4 sm:grid-cols-2 md:grid-cols-4">
            {[
              { icon: GraduationCap, title: "রেজিস্ট্রেশন করো", text: "বিনামূল্যে অ্যাকাউন্ট খুলে পড়া শুরু করো।" },
              { icon: FileText, title: "অধ্যায় পড়ো", text: "অধ্যায়ভিত্তিক ব্যাখ্যা, গুরুত্বপূর্ণ ধারণা ও PDF নোট পড়ো।" },
              { icon: Timer, title: "পরীক্ষা দাও", text: "টাইমারসহ MCQ ও CQ পরীক্ষায় নিজেকে যাচাই করো।" },
              { icon: BarChart3, title: "উন্নতি দেখো", text: "ফলাফল বিশ্লেষণ দেখে দুর্বল অধ্যায়ে বেশি অনুশীলন করো।" },
            ].map((s, i) => (
              <li key={s.title} className="relative rounded-2xl border border-brand-100 bg-white p-6 shadow-card">
                <span aria-hidden className="absolute right-5 top-4 text-3xl font-bold text-brand-100">{bn(i + 1)}</span>
                <s.icon className="size-7 text-brand" aria-hidden />
                <h3 className="mt-4 font-bold">{s.title}</h3>
                <p className="mt-1 text-sm text-ink-muted">{s.text}</p>
              </li>
            ))}
          </ol>

          <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {[
              { icon: BookOpenCheck, title: "সহজ বাংলায় ব্যাখ্যা", text: "বাংলা মাধ্যমের শিক্ষার্থীদের কথা ভেবে সহজ ভাষায় সাজানো কনটেন্ট।" },
              { icon: Timer, title: "বাস্তব পরীক্ষার অনুভূতি", text: "কাউন্টডাউন টাইমার, প্রশ্ন নেভিগেশন ও সময় শেষে স্বয়ংক্রিয় জমা।" },
              { icon: Target, title: "দুর্বল টপিক শনাক্ত", text: "প্রতিটি পরীক্ষার পর অধ্যায় ও টপিকভিত্তিক বিশ্লেষণ।" },
              { icon: CheckCircle2, title: "ব্যাখ্যাসহ উত্তর", text: "MCQ-এর সঠিক উত্তর ও ব্যাখ্যা দেখে ভুল থেকে শেখো।" },
              { icon: ShieldCheck, title: "নিরাপদ ও নির্ভরযোগ্য", text: "উত্তরপত্র ও ফলাফল সার্ভারে সুরক্ষিত; পরীক্ষার সময় সার্ভারে যাচাই হয়।" },
              { icon: Smartphone, title: "মোবাইলে সহজে ব্যবহার", text: "ফোন, ট্যাবলেট বা কম্পিউটার—যেকোনো ডিভাইসে পড়ো ও পরীক্ষা দাও।" },
            ].map((f) => (
              <div key={f.title} className="flex gap-4 rounded-2xl border border-brand-100 p-5">
                <div className="h-fit rounded-xl bg-brand-soft p-2.5 text-brand"><f.icon className="size-5" aria-hidden /></div>
                <div><h3 className="font-bold">{f.title}</h3><p className="mt-1 text-sm text-ink-muted">{f.text}</p></div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ---------- Notices ---------- */}
      {notices.length > 0 && (
        <section className="section bg-brand-soft">
          <div className="container">
            <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
              <SectionTitle eyebrow="নোটিশ বোর্ড" title="সর্বশেষ ঘোষণা" align="left" className="mb-0" />
              <Link href="/notices" className={buttonVariants({ variant: "link" })}>সব নোটিশ <ArrowRight /></Link>
            </div>
            <div className="grid gap-4 md:grid-cols-3">
              {notices.map((n) => (
                <Link key={n.id} href={`/notices/${n.id}`}>
                  <Card className="card-hover h-full p-5">
                    <div className="mb-2 flex items-center gap-2 text-xs text-ink-soft">
                      <Megaphone className="size-4 text-brand" aria-hidden /> {formatDate(n.created_at)}
                      {n.is_pinned && <Badge variant="warning">গুরুত্বপূর্ণ</Badge>}
                    </div>
                    <h3 className="font-bold text-ink">{n.title}</h3>
                    <p className="mt-2 line-clamp-3 text-sm text-ink-muted">{n.body}</p>
                  </Card>
                </Link>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* ---------- Testimonials (only genuine approved data) ---------- */}
      {testimonials.length > 0 && (
        <section className="section">
          <div className="container">
            <SectionTitle eyebrow="শিক্ষার্থীদের কথা" title="তারা যা বলছে" />
            <div className="grid gap-4 md:grid-cols-3">
              {testimonials.map((t) => (
                <figure key={t.id} className="rounded-2xl border border-brand-100 p-6">
                  <Quote className="size-6 text-brand-light" aria-hidden />
                  <blockquote className="mt-3 text-ink">{t.body}</blockquote>
                  <figcaption className="mt-4 text-sm">
                    <span className="font-semibold">{t.name}</span>
                    {t.school_name && <span className="text-ink-soft"> · {t.school_name}</span>}
                  </figcaption>
                </figure>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* ---------- Instructor / Teacher Panel ---------- */}
      <InstructorPanel />

      {/* ---------- Support + final CTA ---------- */}
      <section className="section">
        <div className="container grid gap-4 lg:grid-cols-[0.9fr_1.1fr]">
          <div className="rounded-3xl border border-brand-100 bg-white p-6 shadow-card md:p-8">
            <span className="inline-flex rounded-2xl bg-sky-50 p-3 text-sky-700"><Facebook className="size-7" aria-hidden /></span>
            <h2 className="mt-4 text-xl font-bold text-ink md:text-2xl">সাহায্য লাগলে পাশে আছি</h2>
            <p className="mt-2 text-sm text-ink-muted">
              Premium PDF, বই বা পড়াশোনা নিয়ে যেকোনো প্রশ্নে আমাদের Facebook পেজে মেসেজ করো।
              নতুন নোট, পরীক্ষা আর আপডেটও সবার আগে পেজেই পাবে।
            </p>
            <a href="https://facebook.com/jayoverse" target="_blank" rel="noreferrer"
              className={cn(buttonVariants({ size: "lg", variant: "outline" }), "mt-5")}>
              <Facebook /> facebook.com/jayoverse
            </a>
          </div>
          <div className="rounded-3xl bg-gradient-to-br from-brand-dark to-brand px-6 py-10 text-center text-white shadow-lift md:px-12">
            <h2 className="text-2xl font-bold md:text-3xl">আজই প্রস্তুতি শুরু করো</h2>
            <p className="mx-auto mt-3 max-w-xl text-white/85">
              বিনামূল্যে অ্যাকাউন্ট খুলে প্রথম পরীক্ষাটি দিয়ে দেখো তোমার প্রস্তুতি কেমন।
            </p>
            <div className="mt-6 flex flex-wrap justify-center gap-3">
              <Link href="/register" className={cn(buttonVariants({ size: "lg", variant: "secondary" }), "bg-white")}>
                বিনামূল্যে রেজিস্ট্রেশন <ArrowRight />
              </Link>
              <Link href="/premium" className="inline-flex h-12 items-center gap-2 rounded-xl bg-amber-400 px-6 text-base font-bold text-amber-950 transition hover:bg-amber-300">
                <Crown className="size-5" aria-hidden /> Premium PDF
              </Link>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}

function SectionTitle({
  eyebrow, title, sub, align = "center", className,
}: {
  eyebrow: string; title: string; sub?: string; align?: "center" | "left"; className?: string;
}) {
  return (
    <div className={cn("mb-10", align === "center" && "text-center", className)}>
      <p className="text-sm font-bold uppercase tracking-wide text-brand-light">{eyebrow}</p>
      <h2 className="mt-1 text-balance text-2xl font-bold text-ink md:text-3xl">{title}</h2>
      {sub && <p className={cn("mt-2 max-w-2xl text-ink-muted", align === "center" && "mx-auto")}>{sub}</p>}
    </div>
  );
}
