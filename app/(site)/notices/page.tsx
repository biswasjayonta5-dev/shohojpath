import Link from "next/link";
import type { Metadata } from "next";
import { Megaphone } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { EmptyState, PageHeader } from "@/components/ui/misc";
import { db } from "@/lib/db";
import { formatDate } from "@/lib/utils";

export const metadata: Metadata = { title: "নোটিশ ও ঘোষণা" };

export default async function NoticesPage() {
  const supabase = await db();
  const { data } = await supabase.from("announcements").select("id, title, body, created_at, is_pinned").eq("is_published", true)
    .order("is_pinned", { ascending: false }).order("created_at", { ascending: false }).limit(100);
  return (
    <div className="container max-w-3xl py-10">
      <PageHeader title="নোটিশ ও ঘোষণা" description="পরীক্ষার সময়সূচি, নতুন নোট ও গুরুত্বপূর্ণ আপডেট।" />
      {!data?.length ? <EmptyState icon={Megaphone} title="কোনো নোটিশ নেই" /> : (
        <ul className="space-y-3">
          {data.map((n) => (
            <li key={n.id}>
              <Link href={`/notices/${n.id}`}><Card className="card-hover p-5">
                <div className="flex items-center gap-2 text-xs text-ink-soft">{formatDate(n.created_at)}{n.is_pinned && <Badge variant="warning">গুরুত্বপূর্ণ</Badge>}</div>
                <h2 className="mt-1 font-bold">{n.title}</h2>
                <p className="mt-1 line-clamp-2 text-sm text-ink-muted">{n.body}</p>
              </Card></Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
