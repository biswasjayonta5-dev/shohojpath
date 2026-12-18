import Link from "next/link";
import type { Metadata } from "next";
import { AlertTriangle, ArrowRight, Award, BarChart3, BookOpen, BrainCircuit, CalendarClock, ClipboardCheck, FileText, Hourglass, PlayCircle, School, Target, Trophy, User } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { EmptyState, Progress, StatCard } from "@/components/ui/misc";
import { ScoreTrendChart } from "@/components/charts/charts";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { EXAM_CATEGORIES, ROLES, STUDENT_GROUPS } from "@/lib/constants";
import { bn, formatDate } from "@/lib/utils";

export const metadata: Metadata = { title: "ড্যাশবোর্ড" };

export default async function DashboardPage({ searchParams }: { searchParams: Promise<{ password?: string }> }) {
  const { profile, user } = await requireUser("/dashboard");
  const sp = await searchParams;
  const supabase = await db();
  await supabase.rpc("close_expired_attempts");
  const nowIso = new Date().toISOString();

  const [results, openAttempts, pendingAttempts, subjects, progress, materials, upcoming, topics] = await Promise.all([
    supabase.from("results").select("attempt_id, percentage, obtained_marks, total_marks, created_at, exams(title)").eq("user_id", user.id).order("created_at", { ascending: false }).limit(30),
    supabase.from("exam_attempts").select("id, exam_id, deadline, exams(title)").eq("user_id", user.id).eq("status", "in_progress").gt("deadline", nowIso),
    supabase.from("exam_attempts").select("id", { count: "exact", head: true }).eq("user_id", user.id).eq("status", "submitted"),
    supabase.from("subjects").select("id, name, slug, chapters(id)").eq("is_published", true).order("sort_order"),
    supabase.from("student_progress").select("chapter_id").eq("user_id", user.id).eq("status", "completed"),
    supabase.from("study_materials").select("id, title, created_at, subjects(name)").eq("is_published", true).order("created_at", { ascending: false }).limit(5),
    supabase.from("exams").select("id, title, category, starts_at, ends_at, duration_minutes").eq("is_published", true).or(`ends_at.is.null,ends_at.gt.${nowIso}`).order("starts_at", { ascending: true, nullsFirst: false }).limit(5),
    supabase.rpc("my_topic_performance"),
  ]);

  const res = (results.data ?? []) as any[];
  const avg = res.length ? res.reduce((s, r) => s + Number(r.percentage), 0) / res.length : null;
  const best = res.length ? Math.max(...res.map((r) => Number(r.percentage))) : null;
  const trend = [...res].slice(0, 10).reverse().map((r, i) => ({ label: `${bn(i + 1)}`, percentage: Number(r.percentage) }));
  const doneSet = new Set((progress.data ?? []).map((p) => p.chapter_id));
  const subjectProgress = (subjects.data ?? []).map((s: any) => ({
    ...s, total: s.chapters?.length ?? 0, done: (s.chapters ?? []).filter((c: any) => doneSet.has(c.id)).length,
  })).filter((s) => s.total > 0);
  const weak = ((topics.data ?? []) as any[]).filter((t) => t.attempted >= 1 && Number(t.accuracy) < 60).sort((a, b) => Number(a.accuracy) - Number(b.accuracy)).slice(0, 5);

  return (
    <div className="container py-8">
      {sp.password === "updated" && <p className="mb-4 rounded-xl bg-brand-soft px-4 py-3 text-sm text-brand" role="status">পাসওয়ার্ড সফলভাবে পরিবর্তন হয়েছে।</p>}

      <div className="mb-6 flex flex-col gap-4 rounded-2xl bg-brand p-6 text-white md:flex-row md:items-center md:justify-between">
        <div>
          <p className="text-white/80">স্বাগতম,</p>
          <h1 className="text-2xl font-bold md:text-3xl">{profile.full_name || "শিক্ষার্থী"} 👋</h1>
          <p className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-white/80">
            {profile.school_name && <span className="inline-flex items-center gap-1"><School className="size-4" />{profile.school_name}</span>}
            {profile.student_group && <span>{STUDENT_GROUPS[profile.student_group]} বিভাগ</span>}
            {profile.role !== "student" && <Badge className="bg-white/20 text-white">{ROLES[profile.role]}</Badge>}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href="/subjects" className={buttonVariants({ variant: "secondary" })}><BookOpen /> পড়া শুরু</Link>
          <Link href="/exams" className={buttonVariants({ variant: "secondary" })}><ClipboardCheck /> পরীক্ষা দাও</Link>
          <Link href="/planner" className={buttonVariants({ variant: "secondary" })}><BrainCircuit /> Study Planner</Link>
          <Link href="/profile" className={buttonVariants({ variant: "secondary" })}><User /> প্রোফাইল</Link>
        </div>
      </div>

      {(openAttempts.data ?? []).length > 0 && (
        <Card className="mb-6 border-amber-200 bg-amber-50 p-4">
          {(openAttempts.data as any[]).map((a) => (
            <div key={a.id} className="flex flex-wrap items-center justify-between gap-3">
              <p className="flex items-center gap-2 text-sm text-amber-900"><Hourglass className="size-4" /> <strong>{a.exams?.title}</strong> পরীক্ষাটি চলছে — সময় শেষ হওয়ার আগে জমা দাও।</p>
              <Link href={`/exams/${a.exam_id}/attempt/${a.id}`} className={buttonVariants({ size: "sm" })}><PlayCircle /> চালিয়ে যাও</Link>
            </div>
          ))}
        </Card>
      )}

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard icon={ClipboardCheck} label="সম্পন্ন পরীক্ষা" value={bn(res.length + (pendingAttempts.count ?? 0))} hint={pendingAttempts.count ? `${bn(pendingAttempts.count)}টি মূল্যায়নের অপেক্ষায়` : undefined} />
        <StatCard icon={BarChart3} label="গড় নম্বর" value={avg === null ? "—" : `${bn(Math.round(avg * 10) / 10)}%`} />
        <StatCard icon={Award} label="সর্বোচ্চ নম্বর" value={best === null ? "—" : `${bn(best)}%`} />
        <StatCard icon={BookOpen} label="সম্পন্ন অধ্যায়" value={bn(doneSet.size)} />
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader><CardTitle className="flex items-center gap-2"><BarChart3 className="size-5 text-brand" /> শেখার অগ্রগতি</CardTitle></CardHeader>
          <CardContent>
            {trend.length < 2 ? <EmptyState title="আরও পরীক্ষা দাও" description="অন্তত দুটি পরীক্ষার ফলাফল হলে এখানে উন্নতির গ্রাফ দেখা যাবে।" className="py-8" /> : <ScoreTrendChart data={trend} />}
          </CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle className="flex items-center gap-2"><Target className="size-5 text-amber-500" /> যেসব টপিকে অনুশীলন দরকার</CardTitle></CardHeader>
          <CardContent>
            {weak.length === 0 ? <p className="text-sm text-ink-muted">{res.length ? "দারুণ! এখন পর্যন্ত কোনো দুর্বল টপিক পাওয়া যায়নি।" : "পরীক্ষা দিলে দুর্বল টপিকগুলো এখানে দেখাবে।"}</p> : (
              <ul className="space-y-3">
                {weak.map((t, i) => (
                  <li key={i} className="text-sm">
                    <div className="flex justify-between gap-2"><span className="font-medium">{t.topic || t.chapter_title || "সাধারণ"}</span><span className="font-semibold text-amber-600">{bn(t.accuracy)}%</span></div>
                    <p className="text-xs text-ink-soft">{t.subject_name}{t.chapter_title ? ` · অধ্যায় ${bn(t.chapter_number)}` : ""}</p>
                    <Progress value={Number(t.accuracy)} className="mt-1 h-1.5" />
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader className="flex-row items-center justify-between"><CardTitle className="flex items-center gap-2"><Trophy className="size-5 text-brand" /> সাম্প্রতিক ফলাফল</CardTitle><Link href="/results" className="text-sm font-semibold text-brand hover:underline">সব দেখো</Link></CardHeader>
          <CardContent>
            {res.length === 0 ? <EmptyState icon={ClipboardCheck} title="এখনো কোনো ফলাফল নেই" action={<Link href="/exams" className={buttonVariants({ size: "sm" })}>প্রথম পরীক্ষা দাও</Link>} className="py-8" /> : (
              <ul className="divide-y divide-brand-100">
                {res.slice(0, 5).map((r) => (
                  <li key={r.attempt_id}><Link href={`/results/${r.attempt_id}`} className="flex items-center justify-between gap-3 py-3 hover:text-brand">
                    <div><p className="font-medium">{r.exams?.title}</p><p className="text-xs text-ink-soft">{formatDate(r.created_at, true)}</p></div>
                    <div className="text-right"><p className="font-bold">{bn(r.percentage)}%</p><p className="text-xs text-ink-soft">{bn(r.obtained_marks)}/{bn(r.total_marks)}</p></div>
                  </Link></li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle className="flex items-center gap-2"><CalendarClock className="size-5 text-brand" /> আসন্ন ও চলমান পরীক্ষা</CardTitle></CardHeader>
          <CardContent>
            {!upcoming.data?.length ? <p className="text-sm text-ink-muted">এই মুহূর্তে কোনো পরীক্ষা নির্ধারিত নেই।</p> : (
              <ul className="space-y-3">
                {upcoming.data.map((e) => {
                  const future = e.starts_at && e.starts_at > nowIso;
                  return (
                    <li key={e.id}><Link href={`/exams/${e.id}`} className="block rounded-xl border border-brand-100 p-3 hover:bg-brand-soft">
                      <p className="text-sm font-semibold">{e.title}</p>
                      <p className="text-xs text-ink-soft">{EXAM_CATEGORIES[e.category]} · {future ? `শুরু ${formatDate(e.starts_at, true)}` : "এখন দেওয়া যাবে"}</p>
                    </Link></li>
                  );
                })}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader><CardTitle className="flex items-center gap-2"><BookOpen className="size-5 text-brand" /> বিষয়ভিত্তিক অগ্রগতি</CardTitle></CardHeader>
          <CardContent>
            {subjectProgress.length === 0 ? <p className="text-sm text-ink-muted">অধ্যায় যোগ হলে এখানে অগ্রগতি দেখা যাবে। প্রতিটি অধ্যায় পড়া শেষে “সম্পন্ন” চিহ্ন দাও।</p> : (
              <ul className="grid gap-4 sm:grid-cols-2">
                {subjectProgress.map((s) => (
                  <li key={s.id}><Link href={`/subjects/${s.slug}`} className="block hover:text-brand">
                    <div className="mb-1 flex justify-between text-sm"><span className="font-medium">{s.name}</span><span className="text-ink-soft">{bn(s.done)}/{bn(s.total)}</span></div>
                    <Progress value={(s.done / s.total) * 100} />
                  </Link></li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex-row items-center justify-between"><CardTitle className="flex items-center gap-2"><FileText className="size-5 text-brand" /> নতুন নোট</CardTitle><Link href="/materials" className="text-sm font-semibold text-brand hover:underline">সব</Link></CardHeader>
          <CardContent>
            {!materials.data?.length ? <p className="text-sm text-ink-muted">এখনো কোনো নোট আপলোড হয়নি।</p> : (
              <ul className="space-y-2">
                {(materials.data as any[]).map((m) => (
                  <li key={m.id}><Link href={`/materials/${m.id}`} className="flex items-center justify-between gap-2 rounded-lg p-2 text-sm hover:bg-brand-soft">
                    <span><span className="font-medium">{m.title}</span><span className="block text-xs text-ink-soft">{m.subjects?.name}</span></span><ArrowRight className="size-4 text-ink-soft" />
                  </Link></li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>
      {pendingAttempts.count ? <p className="mt-6 flex items-center gap-2 text-sm text-ink-muted"><AlertTriangle className="size-4 text-amber-500" /> লিখিত উত্তর থাকা পরীক্ষার ফলাফল শিক্ষক মূল্যায়ন করার পর প্রকাশিত হবে।</p> : null}
    </div>
  );
}
