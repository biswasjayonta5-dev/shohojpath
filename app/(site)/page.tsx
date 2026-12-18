import Link from "next/link";
import { ArrowRight, BarChart3, BrainCircuit, CalendarCheck2, Sparkles, BookOpenCheck, CheckCircle2, ClipboardCheck, FileText, GraduationCap, Megaphone, PenLine, Quote, ShieldCheck, Smartphone, Target, Timer, Users } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { SubjectIcon } from "@/components/site/subject-icon";
import { createClient } from "@/lib/supabase/server";
import { supabaseConfigured } from "@/lib/auth";
import { EXAM_CATEGORIES, SUBJECT_GROUPS } from "@/lib/constants";
import { bn, cn, formatDate } from "@/lib/utils";

export const dynamic = "force-dynamic";

type Stats = { students: number; subjects: number; questions: number; exams_completed: number };

async function getHomeData() {
  if (!supabaseConfigured()) return { stats: null, subjects: [], exams: [], notices: [], testimonials: [] };
  try {
    const supabase = await createClient();
    const [stats, subjects, exams, notices, testimonials] = await Promise.all([
      supabase.rpc("public_stats"),
      supabase.from("subjects").select("id, name, slug, icon, student_group, description").eq("is_published", true).order("sort_order").limit(8),
      supabase.from("exams").select("id, title, category, duration_minutes, total_marks, question_count, starts_at, subjects(name)").eq("is_published", true).order("created_at", { ascending: false }).limit(6),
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
}

export default async function HomePage() {
  const { stats, subjects, exams, notices, testimonials } = await getHomeData();

  return (
    <>
      {/* Hero */}
      <section className="relative overflow-hidden bg-brand-soft">
        <div className="container grid items-center gap-10 py-14 md:grid-cols-2 md:py-20">
          <div>
            <Badge className="mb-4 bg-white">দশম শ্রেণি · SSC প্রস্তুতি</Badge>
            <h1 className="text-3xl font-bold leading-tight text-ink sm:text-4xl lg:text-5xl">
              SSC প্রস্তুতি হোক আরও <span className="text-brand">সহজ</span>, আরও <span className="text-brand-light">স্মার্ট!</span>
            </h1>
            <p className="mt-5 max-w-xl text-lg text-ink-muted">
              বিষয় ও অধ্যায়ভিত্তিক গোছানো নোট, MCQ অনুশীলন আর টাইমারসহ অনলাইন পরীক্ষা — সব এক জায়গায়। পরীক্ষা দাও, সঙ্গে সঙ্গে ফলাফল দেখো, আর জেনে নাও কোন অধ্যায়ে আরও অনুশীলন দরকার।
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link href="/subjects" className={buttonVariants({ size: "lg" })}>শেখা শুরু করো <ArrowRight /></Link>
              <Link href="/exams" className={buttonVariants({ size: "lg", variant: "outline" })}><ClipboardCheck /> পরীক্ষা দাও</Link>
              <Link href="/planner" className={buttonVariants({ size: "lg", variant: "ghost" })}><BrainCircuit /> AI Study Planner</Link>
            </div>
            <ul className="mt-6 flex flex-wrap gap-2 text-sm font-medium text-ink-muted">
              {["সম্পূর্ণ বিনামূল্যে", "মোবাইলেই পড়া যায়", "৭ দিনের স্মার্ট রুটিন"].map((t) => (
                <li key={t} className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1.5 shadow-card"><CheckCircle2 className="size-4 text-brand" aria-hidden />{t}</li>
              ))}
            </ul>
          </div>
          <HeroIllustration />
        </div>
      </section>

      {/* Stats — live database values */}
      <section aria-label="পরিসংখ্যান" className="border-y border-brand-100 bg-white">
        <div className="container grid grid-cols-2 gap-6 py-8 md:grid-cols-4">
          {[
            { icon: BookOpenCheck, label: "বিষয়", value: stats?.subjects },
            { icon: CalendarCheck2, label: "দিনের স্মার্ট রুটিন", value: 7 },
            { icon: Users, label: "নিবন্ধিত শিক্ষার্থী", value: stats?.students },
            { icon: ClipboardCheck, label: "সম্পন্ন পরীক্ষা", value: stats?.exams_completed },
          ].map((s) => (
            <div key={s.label} className="flex items-center gap-3">
              <div className="rounded-xl bg-brand-soft p-3 text-brand"><s.icon className="size-6" aria-hidden /></div>
              <div>
                <p className="text-2xl font-bold text-ink">{s.value ? bn(s.value) : "শিগগিরই"}</p>
                <p className="text-sm text-ink-muted">{s.label}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Featured subjects */}
      <section className="section">
        <div className="container">
          <SectionTitle eyebrow="বিষয়সমূহ" title="যে বিষয় দিয়ে শুরু করতে চাও" />
          {subjects.length === 0 ? (
            <p className="text-center text-ink-muted">বিষয়গুলো শিগগিরই যোগ করা হবে।</p>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {subjects.map((s) => (
                <Link key={s.id} href={`/subjects/${s.slug}`} className="group">
                  <Card className="card-hover h-full p-5">
                    <div className="mb-4 inline-flex rounded-xl bg-brand-soft p-3 text-brand transition-colors group-hover:bg-brand group-hover:text-white">
                      <SubjectIcon name={s.icon} className="size-6" />
                    </div>
                    <h3 className="font-bold text-ink">{s.name}</h3>
                    <p className="mt-1 text-xs text-ink-soft">{SUBJECT_GROUPS[s.student_group] ?? ""}</p>
                    {s.description && <p className="mt-2 line-clamp-2 text-sm text-ink-muted">{s.description}</p>}
                    <p className="mt-4 inline-flex items-center gap-1 text-sm font-semibold text-brand">পড়া শুরু করো <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" aria-hidden /></p>
                  </Card>
                </Link>
              ))}
            </div>
          )}
          <div className="mt-8 text-center">
            <Link href="/subjects" className={buttonVariants({ variant: "outline" })}>সব বিষয় দেখো <ArrowRight /></Link>
          </div>
        </div>
      </section>

      {/* Exams */}
      <section className="section bg-brand-soft">
        <div className="container">
          <div className="mb-8 flex items-end justify-between gap-4">
            <SectionTitle eyebrow="পরীক্ষা" title="এখনই পরীক্ষা দাও" align="left" className="mb-0" />
            <Link href="/exams" className={buttonVariants({ variant: "link" })}>সব পরীক্ষা <ArrowRight /></Link>
          </div>
          {exams.length === 0 ? (
            <Card className="p-8 text-center">
              <Sparkles className="mx-auto size-8 text-brand" aria-hidden />
              <p className="mt-3 font-bold text-ink">নতুন পরীক্ষা শিগগিরই আসছে</p>
              <p className="mx-auto mt-1 max-w-md text-sm text-ink-muted">ততক্ষণে বিষয়ভিত্তিক নোট পড়ো আর AI Study Planner দিয়ে ৭ দিনের রুটিন বানিয়ে প্রস্তুতি গুছিয়ে নাও।</p>
              <div className="mt-5 flex flex-wrap justify-center gap-3">
                <Link href="/planner" className={buttonVariants()}><BrainCircuit /> রুটিন বানাও</Link>
                <Link href="/subjects" className={buttonVariants({ variant: "outline" })}>বিষয় দেখো</Link>
              </div>
            </Card>
          ) : (
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {(exams as any[]).map((exam) => (
                <Link key={exam.id} href={`/exams/${exam.id}`} className="group">
                  <Card className="card-hover h-full p-5">
                    <div className="mb-4 flex items-center justify-between gap-3">
                      <span className="inline-flex rounded-xl bg-brand-soft p-3 text-brand transition-colors group-hover:bg-brand group-hover:text-white">
                        <ClipboardCheck className="size-6" aria-hidden />
                      </span>
                      <Badge>{EXAM_CATEGORIES[exam.category] ?? "পরীক্ষা"}</Badge>
                    </div>
                    <h3 className="font-bold text-ink">{exam.title}</h3>
                    <p className="mt-1 text-sm text-ink-soft">{exam.subjects?.name ?? "একাধিক বিষয়"}</p>
                    <p className="mt-4 text-sm font-semibold text-brand">
                      {bn(exam.question_count)}টি প্রশ্ন · {bn(exam.total_marks)} নম্বর · {bn(exam.duration_minutes)} মিনিট
                    </p>
                    {exam.starts_at && <p className="mt-1 text-xs text-ink-soft">শুরু: {formatDate(exam.starts_at, true)}</p>}
                  </Card>
                </Link>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Planner promo */}
      <section className="section !py-10">
        <div className="container">
          <div className="grid items-center gap-6 rounded-3xl border border-brand-100 bg-white p-6 shadow-card md:grid-cols-[1fr_auto] md:p-8">
            <div className="flex gap-4">
              <div className="h-fit rounded-2xl bg-brand p-3 text-white"><BrainCircuit className="size-7" aria-hidden /></div>
              <div>
                <p className="text-sm font-semibold text-brand-light">নতুন ফিচার</p>
                <h2 className="mt-1 text-xl font-bold text-ink md:text-2xl">পরীক্ষা কবে, প্রতিদিন কতক্ষণ পড়বে—রুটিনটা AI বানিয়ে দিক</h2>
                <p className="mt-2 max-w-2xl text-sm text-ink-muted">SSC পরীক্ষার তারিখ, দৈনিক পড়ার সময় আর দুর্বল বিষয় দিলেই ৭ দিনের রুটিন তৈরি। দুর্বল বিষয়ে বেশি সময়, প্রতিদিনের কাজ টিক দিয়ে অগ্রগতি দেখা যায়।</p>
              </div>
            </div>
            <Link href="/planner" className={buttonVariants({ size: "lg" })}>ফ্রি রুটিন বানাও <ArrowRight /></Link>
          </div>
        </div>
      </section>

      {/* How it works */}
      <section className="section bg-brand-soft">
        <div className="container">
          <SectionTitle eyebrow="কীভাবে কাজ করে" title="চার ধাপে গুছিয়ে প্রস্তুতি" />
          <ol className="grid gap-4 md:grid-cols-4">
            {[
              { icon: GraduationCap, title: "রেজিস্ট্রেশন করো", text: "নাম, স্কুল আর মোবাইল নম্বর দিয়ে বিনামূল্যে অ্যাকাউন্ট খোলো।" },
              { icon: FileText, title: "অধ্যায় পড়ো", text: "অধ্যায়ভিত্তিক ব্যাখ্যা, গুরুত্বপূর্ণ ধারণা ও PDF নোট পড়ো।" },
              { icon: Timer, title: "পরীক্ষা দাও", text: "টাইমারসহ MCQ ও লিখিত পরীক্ষায় নিজেকে যাচাই করো।" },
              { icon: BarChart3, title: "উন্নতি দেখো", text: "ফলাফল বিশ্লেষণ দেখে দুর্বল অধ্যায়ে বেশি অনুশীলন করো।" },
            ].map((s, i) => (
              <li key={s.title} className="relative rounded-2xl bg-white p-6 shadow-card">
                <span className="absolute right-5 top-4 text-3xl font-bold text-brand-100">{bn(i + 1)}</span>
                <s.icon className="size-7 text-brand" aria-hidden />
                <h3 className="mt-4 font-bold">{s.title}</h3>
                <p className="mt-1 text-sm text-ink-muted">{s.text}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* Why choose */}
      <section className="section">
        <div className="container">
          <SectionTitle eyebrow="কেন সহজপাঠ" title="পড়াশোনা সহজ করতে যা যা আছে" />
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {[
              { icon: BookOpenCheck, title: "সহজ বাংলায় ব্যাখ্যা", text: "বাংলা মাধ্যমের শিক্ষার্থীদের কথা ভেবে সহজ ভাষায় সাজানো কনটেন্ট।" },
              { icon: Timer, title: "বাস্তব পরীক্ষার অনুভূতি", text: "কাউন্টডাউন টাইমার, প্রশ্ন নেভিগেশন ও সময় শেষে স্বয়ংক্রিয় জমা।" },
              { icon: Target, title: "দুর্বল টপিক শনাক্ত", text: "প্রতিটি পরীক্ষার পর অধ্যায় ও টপিকভিত্তিক বিশ্লেষণ।" },
              { icon: CheckCircle2, title: "ব্যাখ্যাসহ উত্তর", text: "MCQ-এর সঠিক উত্তর ও ব্যাখ্যা দেখে ভুল থেকে শেখো।" },
              { icon: ShieldCheck, title: "নিরাপদ ও নির্ভরযোগ্য", text: "উত্তরপত্র ও ফলাফল সার্ভারে সুরক্ষিত; প্রতিটি পরীক্ষার সময় সার্ভারে যাচাই হয়।" },
              { icon: Smartphone, title: "মোবাইলে সহজে ব্যবহার", text: "ফোন, ট্যাবলেট বা কম্পিউটার — যেকোনো ডিভাইসে পড়ো ও পরীক্ষা দাও।" },
            ].map((f) => (
              <div key={f.title} className="flex gap-4 rounded-2xl border border-brand-100 p-5">
                <div className="h-fit rounded-xl bg-brand-soft p-2.5 text-brand"><f.icon className="size-5" aria-hidden /></div>
                <div><h3 className="font-bold">{f.title}</h3><p className="mt-1 text-sm text-ink-muted">{f.text}</p></div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Notices */}
      {notices.length > 0 && (
      <section className="section bg-brand-soft">
        <div className="container">
          <div className="mb-8 flex items-end justify-between gap-4">
            <SectionTitle eyebrow="নোটিশ বোর্ড" title="সর্বশেষ ঘোষণা" align="left" className="mb-0" />
            <Link href="/notices" className={buttonVariants({ variant: "link" })}>সব নোটিশ <ArrowRight /></Link>
          </div>
          {(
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
          )}
        </div>
      </section>
      )}

      {/* Testimonials — only approved, genuine submissions */}
      {testimonials.length > 0 && (
        <section className="section">
          <div className="container">
            <SectionTitle eyebrow="শিক্ষার্থীদের কথা" title="তারা যা বলছে" />
            <div className="grid gap-4 md:grid-cols-3">
              {testimonials.map((t) => (
                <figure key={t.id} className="rounded-2xl border border-brand-100 p-6">
                  <Quote className="size-6 text-brand-light" aria-hidden />
                  <blockquote className="mt-3 text-ink">{t.body}</blockquote>
                  <figcaption className="mt-4 text-sm"><span className="font-semibold">{t.name}</span>{t.school_name && <span className="text-ink-soft"> · {t.school_name}</span>}</figcaption>
                </figure>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* CTA */}
      <section className="section">
        <div className="container">
          <div className="rounded-3xl bg-brand px-6 py-12 text-center text-white md:px-12">
            <h2 className="text-2xl font-bold md:text-3xl">আজই প্রস্তুতি শুরু করো</h2>
            <p className="mx-auto mt-3 max-w-xl text-white/85">বিনামূল্যে অ্যাকাউন্ট খুলে প্রথম পরীক্ষাটি দিয়ে দেখো তোমার প্রস্তুতি কেমন।</p>
            <Link href="/register" className={cn(buttonVariants({ size: "lg", variant: "secondary" }), "mt-6 bg-white")}>বিনামূল্যে রেজিস্ট্রেশন <ArrowRight /></Link>
          </div>
        </div>
      </section>
    </>
  );
}

function SectionTitle({ eyebrow, title, align = "center", className }: { eyebrow: string; title: string; align?: "center" | "left"; className?: string }) {
  return (
    <div className={cn("mb-10", align === "center" && "text-center", className)}>
      <p className="text-sm font-semibold text-brand-light">{eyebrow}</p>
      <h2 className="mt-1 text-2xl font-bold text-ink md:text-3xl">{title}</h2>
    </div>
  );
}

function HeroIllustration() {
  return (
    <div className="relative mx-auto w-full max-w-md" aria-hidden>
      <div className="rounded-3xl bg-white p-5 shadow-lift">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-sm font-semibold"><Timer className="size-4 text-brand" /> মডেল টেস্ট</div>
          <span className="rounded-lg bg-brand-soft px-2 py-1 text-sm font-bold text-brand">২৪:৩৫</span>
        </div>
        <p className="mt-4 font-semibold">প্রশ্ন ৭ / ২৫</p>
        <div className="mt-3 space-y-2">
          {["ক", "খ", "গ", "ঘ"].map((o, i) => (
            <div key={o} className={cn("flex items-center gap-3 rounded-xl border px-3 py-2.5 text-sm", i === 1 ? "border-brand bg-brand-soft" : "border-brand-100")}>
              <span className={cn("flex size-6 items-center justify-center rounded-full text-xs font-bold", i === 1 ? "bg-brand text-white" : "bg-brand-soft text-brand")}>{o}</span>
              <span className="h-2 flex-1 rounded bg-brand-100" style={{ maxWidth: `${60 + i * 9}%` }} />
            </div>
          ))}
        </div>
        <div className="mt-4 grid grid-cols-10 gap-1.5">
          {Array.from({ length: 20 }).map((_, i) => (
            <span key={i} className={cn("aspect-square rounded-md", i < 6 ? "bg-brand-light" : i === 6 ? "bg-brand ring-2 ring-brand-200" : i === 9 ? "bg-amber-300" : "bg-brand-100")} />
          ))}
        </div>
      </div>
      <div className="absolute -bottom-6 -left-4 rounded-2xl bg-white p-4 shadow-lift">
        <p className="flex items-center gap-1.5 text-sm font-semibold text-brand"><CheckCircle2 className="size-4" /> ফলাফল প্রস্তুত</p>
        <p className="text-xs text-ink-soft">জমা দেওয়ার সঙ্গে সঙ্গে</p>
      </div>
    </div>
  );
}
