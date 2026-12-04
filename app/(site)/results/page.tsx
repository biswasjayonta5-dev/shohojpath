import Link from "next/link";
import type { Metadata } from "next";
import { BarChart3, ClipboardCheck, Hourglass } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { EmptyState, PageHeader } from "@/components/ui/misc";
import { ScoreTrendChart } from "@/components/charts/charts";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { EXAM_CATEGORIES } from "@/lib/constants";
import { bn, formatDate, formatDuration } from "@/lib/utils";

export const metadata: Metadata = { title: "আমার ফলাফল" };

export default async function ResultsPage() {
  const { user } = await requireUser("/results");
  const supabase = await db();
  await supabase.rpc("close_expired_attempts");
  const [{ data: attempts }, { data: results }] = await Promise.all([
    supabase.from("exam_attempts").select("id, status, submitted_at, started_at, exam_id, exams(title, category, pass_percentage)").eq("user_id", user.id).neq("status", "in_progress").order("started_at", { ascending: false }).limit(100),
    supabase.from("results").select("attempt_id, percentage, obtained_marks, total_marks, time_spent_seconds, created_at").eq("user_id", user.id),
  ]);
  const byAttempt = new Map((results ?? []).map((r) => [r.attempt_id, r]));
  const list = (attempts ?? []) as any[];
  const trend = list.filter((a) => byAttempt.has(a.id)).slice(0, 15).reverse().map((a, i) => ({ label: bn(i + 1), percentage: Number(byAttempt.get(a.id)!.percentage) }));

  return (
    <div className="container py-8">
      <PageHeader title="আমার ফলাফল" description="তোমার সব পরীক্ষার ফলাফল ও অগ্রগতি।" actions={<Link href="/exams" className={buttonVariants()}><ClipboardCheck /> নতুন পরীক্ষা</Link>} />
      {trend.length >= 2 && (
        <Card className="mb-6 p-5">
          <h2 className="mb-2 flex items-center gap-2 font-bold"><BarChart3 className="size-5 text-brand" /> আগের পরীক্ষার সঙ্গে তুলনা</h2>
          <ScoreTrendChart data={trend} />
        </Card>
      )}
      {list.length === 0 ? <EmptyState icon={ClipboardCheck} title="এখনো কোনো পরীক্ষা দাওনি" action={<Link href="/exams" className={buttonVariants({ size: "sm" })}>পরীক্ষা দাও</Link>} /> : (
        <div className="overflow-x-auto rounded-2xl border border-brand-100 bg-white">
          <table className="w-full min-w-[640px] text-sm">
            <thead className="bg-brand-soft text-left text-ink-muted">
              <tr><th className="px-4 py-3 font-semibold">পরীক্ষা</th><th className="px-4 py-3 font-semibold">তারিখ</th><th className="px-4 py-3 font-semibold">নম্বর</th><th className="px-4 py-3 font-semibold">শতকরা</th><th className="px-4 py-3 font-semibold">সময়</th><th className="px-4 py-3"><span className="sr-only">বিস্তারিত</span></th></tr>
            </thead>
            <tbody className="divide-y divide-brand-100">
              {list.map((a) => {
                const r = byAttempt.get(a.id);
                const passed = r && Number(r.percentage) >= Number(a.exams?.pass_percentage ?? 33);
                return (
                  <tr key={a.id} className="hover:bg-brand-soft/50">
                    <td className="px-4 py-3"><p className="font-medium">{a.exams?.title}</p><p className="text-xs text-ink-soft">{EXAM_CATEGORIES[a.exams?.category]}</p></td>
                    <td className="px-4 py-3 text-ink-muted">{formatDate(a.submitted_at ?? a.started_at, true)}</td>
                    {r ? (<>
                      <td className="px-4 py-3">{bn(r.obtained_marks)}/{bn(r.total_marks)}</td>
                      <td className="px-4 py-3"><Badge variant={passed ? "default" : "danger"}>{bn(r.percentage)}%</Badge></td>
                      <td className="px-4 py-3 text-ink-muted">{formatDuration(r.time_spent_seconds)}</td>
                    </>) : (
                      <td colSpan={3} className="px-4 py-3 text-ink-muted"><span className="inline-flex items-center gap-1"><Hourglass className="size-4 text-amber-500" /> {a.status === "submitted" ? "শিক্ষকের মূল্যায়নের অপেক্ষায়" : "ফলাফল প্রকাশের অপেক্ষায়"}</span></td>
                    )}
                    <td className="px-4 py-3 text-right"><Link href={`/results/${a.id}`} className="font-semibold text-brand hover:underline">বিস্তারিত</Link></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
