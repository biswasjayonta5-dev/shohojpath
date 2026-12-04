import Link from "next/link";
import type { Metadata } from "next";
import { Medal, Trophy } from "lucide-react";
import { EmptyState, PageHeader } from "@/components/ui/misc";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { bn, cn } from "@/lib/utils";

export const metadata: Metadata = { title: "লিডারবোর্ড" };

const PERIODS = { weekly: "সাপ্তাহিক (গত ৭ দিন)", monthly: "মাসিক (গত ৩০ দিন)", overall: "সর্বকালীন" } as const;

export default async function LeaderboardPage({ searchParams }: { searchParams: Promise<{ period?: string }> }) {
  await requireUser("/leaderboard");
  const sp = await searchParams;
  const period = (sp.period && sp.period in PERIODS ? sp.period : "weekly") as keyof typeof PERIODS;
  const supabase = await db();
  const { data, error } = await supabase.rpc("get_leaderboard", { p_period: period, p_limit: 50 });
  const disabled = error?.message.includes("LEADERBOARD_DISABLED");
  const rows = (data ?? []) as { rank: number; display_name: string; school_name: string | null; points: number; exams: number; is_me: boolean }[];
  const me = rows.find((r) => r.is_me);

  return (
    <div className="container max-w-3xl py-8">
      <PageHeader title="লিডারবোর্ড" description="প্রকাশিত ফলাফলের মোট প্রাপ্ত নম্বরের ভিত্তিতে র‍্যাংকিং। শুধু প্রদর্শন নাম দেখানো হয়।" />
      {disabled ? <EmptyState icon={Trophy} title="লিডারবোর্ড বর্তমানে বন্ধ আছে" /> : (
        <>
          <div className="mb-6 flex flex-wrap gap-2" role="tablist">
            {Object.entries(PERIODS).map(([k, v]) => (
              <Link key={k} role="tab" aria-selected={period === k} href={`/leaderboard?period=${k}`}
                className={cn("rounded-full px-4 py-1.5 text-sm font-medium", period === k ? "bg-brand text-white" : "bg-brand-soft text-brand hover:bg-brand-100")}>{v}</Link>
            ))}
          </div>
          {me && <p className="mb-4 rounded-xl bg-brand-soft px-4 py-3 text-sm">তোমার অবস্থান: <strong className="text-brand">#{bn(me.rank)}</strong> · মোট পয়েন্ট {bn(me.points)}</p>}
          {rows.length === 0 ? <EmptyState icon={Trophy} title="এই সময়ে কোনো ফলাফল নেই" description="পরীক্ষা দিয়ে লিডারবোর্ডে জায়গা করে নাও!" /> : (
            <ol className="divide-y divide-brand-100 overflow-hidden rounded-2xl border border-brand-100 bg-white">
              {rows.map((r) => (
                <li key={`${r.rank}-${r.display_name}-${r.is_me}`} className={cn("flex items-center gap-4 px-4 py-3", r.is_me && "bg-brand-soft")}>
                  <span className={cn("flex size-9 shrink-0 items-center justify-center rounded-full font-bold",
                    r.rank === 1 ? "bg-amber-100 text-amber-700" : r.rank === 2 ? "bg-slate-100 text-slate-600" : r.rank === 3 ? "bg-orange-100 text-orange-700" : "bg-brand-soft text-brand")}>
                    {r.rank <= 3 ? <Medal className="size-5" aria-label={`${r.rank} নম্বর`} /> : bn(r.rank)}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-semibold">{r.display_name}{r.is_me && <span className="ml-2 text-xs text-brand">(তুমি)</span>}</p>
                    {r.school_name && <p className="truncate text-xs text-ink-soft">{r.school_name}</p>}
                  </div>
                  <div className="text-right"><p className="font-bold">{bn(r.points)}</p><p className="text-xs text-ink-soft">{bn(r.exams)}টি পরীক্ষা</p></div>
                </li>
              ))}
            </ol>
          )}
        </>
      )}
    </div>
  );
}
