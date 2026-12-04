import Link from "next/link";
import type { Metadata } from "next";
import { BookOpen } from "lucide-react";
import { Card } from "@/components/ui/card";
import { EmptyState, PageHeader } from "@/components/ui/misc";
import { SubjectIcon } from "@/components/site/subject-icon";
import { db } from "@/lib/db";
import { SUBJECT_GROUPS } from "@/lib/constants";
import { bn, cn } from "@/lib/utils";

export const metadata: Metadata = { title: "বিষয়সমূহ", description: "দশম শ্রেণির বিষয়ভিত্তিক নোট, অধ্যায় ও অনুশীলন।" };

export default async function SubjectsPage({ searchParams }: { searchParams: Promise<{ group?: string }> }) {
  const { group } = await searchParams;
  const supabase = await db();
  let query = supabase.from("subjects").select("id, name, slug, icon, description, student_group, chapters(count)").eq("is_published", true).order("sort_order");
  if (group && SUBJECT_GROUPS[group]) query = query.in("student_group", group === "common" ? ["common"] : [group, "common"]);
  const { data: subjects } = await query;

  return (
    <div className="container py-10">
      <PageHeader title="বিষয়সমূহ" description="তোমার বিভাগ অনুযায়ী বিষয় বেছে নিয়ে অধ্যায়ভিত্তিক পড়া শুরু করো।" />
      <div className="mb-6 flex flex-wrap gap-2" role="group" aria-label="বিভাগ অনুযায়ী ফিল্টার">
        <FilterChip href="/subjects" active={!group}>সব</FilterChip>
        {["science", "humanities", "business"].map((g) => (
          <FilterChip key={g} href={`/subjects?group=${g}`} active={group === g}>{SUBJECT_GROUPS[g]}</FilterChip>
        ))}
      </div>
      {!subjects?.length ? (
        <EmptyState icon={BookOpen} title="কোনো বিষয় পাওয়া যায়নি" description="অ্যাডমিন বিষয় যোগ করলে এখানে দেখা যাবে।" />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {subjects.map((s) => {
            const count = (s.chapters as unknown as { count: number }[])?.[0]?.count ?? 0;
            return (
              <Link key={s.id} href={`/subjects/${s.slug}`} className="group">
                <Card className="card-hover flex h-full gap-4 p-5">
                  <div className="h-fit rounded-xl bg-brand-soft p-3 text-brand group-hover:bg-brand group-hover:text-white"><SubjectIcon name={s.icon} className="size-6" /></div>
                  <div>
                    <h2 className="font-bold text-ink">{s.name}</h2>
                    <p className="mt-0.5 text-xs text-ink-soft">{SUBJECT_GROUPS[s.student_group]} · {bn(count)}টি অধ্যায়</p>
                    {s.description && <p className="mt-2 line-clamp-2 text-sm text-ink-muted">{s.description}</p>}
                  </div>
                </Card>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}

function FilterChip({ href, active, children }: { href: string; active: boolean; children: React.ReactNode }) {
  return (
    <Link href={href} aria-current={active ? "true" : undefined}
      className={cn("rounded-full border px-4 py-1.5 text-sm font-medium transition-colors", active ? "border-brand bg-brand text-white" : "border-brand-200 text-ink-muted hover:bg-brand-soft")}>
      {children}
    </Link>
  );
}
