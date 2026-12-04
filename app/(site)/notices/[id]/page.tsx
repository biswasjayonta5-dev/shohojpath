import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { RichText } from "@/components/ui/misc";
import { db, orNotFound } from "@/lib/db";
import { formatDate } from "@/lib/utils";

export default async function NoticePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) orNotFound(null);
  const supabase = await db();
  const n = orNotFound((await supabase.from("announcements").select("*").eq("id", id).maybeSingle()).data);
  return (
    <article className="container max-w-3xl py-10">
      <Link href="/notices" className="mb-6 inline-flex items-center gap-1 text-sm text-brand hover:underline"><ArrowLeft className="size-4" /> সব নোটিশ</Link>
      <p className="text-sm text-ink-soft">{formatDate(n.created_at, true)}</p>
      <h1 className="mt-1 text-2xl font-bold md:text-3xl">{n.title}</h1>
      <RichText text={n.body} className="mt-6 text-lg" />
    </article>
  );
}
