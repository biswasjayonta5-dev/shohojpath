import Link from "next/link";
import type { Metadata } from "next";
import { AlertCircle, CalendarClock, CheckCircle2, Clock, ListChecks, MinusCircle, PlayCircle, RotateCcw, Trophy } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { RichText } from "@/components/ui/misc";
import { ActionForm, SubmitButton } from "@/components/action-form";
import { db, orNotFound } from "@/lib/db";
import { getSession } from "@/lib/auth";
import { startExamAction } from "@/lib/actions/student";
import { EXAM_CATEGORIES } from "@/lib/constants";
import { bn, formatDate } from "@/lib/utils";

type Props = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) return { title: "পরীক্ষা" };
  const { data } = await (await db()).from("exams").select("title").eq("id", id).maybeSingle();
  return { title: data?.title ?? "পরীক্ষা" };
}

export default async function ExamDetailPage({ params }: Props) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) orNotFound(null);
  const supabase = await db();
  const exam = orNotFound((await supabase.from("exams").select("*, subjects(name, slug), chapters(chapter_number, title)").eq("id", id).maybeSingle()).data) as any;
  const { user } = await getSession();
  if (user) await supabase.rpc("close_expired_attempts");
  const { data: attempts } = user
    ? await supabase.from("exam_attempts").select("id, attempt_no, status, started_at, deadline").eq("exam_id", id).eq("user_id", user.id).order("attempt_no", { ascending: false })
    : { data: [] as any[] };
  const { data: results } = user && attempts?.length
    ? await supabase.from("results").select("attempt_id, percentage, obtained_marks").in("attempt_id", attempts.map((a) => a.id))
    : { data: [] as any[] };
  const resultBy = new Map((results ?? []).map((r) => [r.attempt_id, r]));

  const now = new Date();
  const notStarted = exam.starts_at && new Date(exam.starts_at) > now;
  const ended = exam.ends_at && new Date(exam.ends_at) <= now;
  const open = (attempts ?? []).find((a) => a.status === "in_progress" && new Date(a.deadline) > now);
  const used = attempts?.length ?? 0;
  const canStart = !notStarted && !ended && exam.question_count > 0 && used < exam.max_attempts;

  return (
    <div className="container max-w-4xl py-10">
      <div className="flex flex-wrap gap-2">
        <Badge>{EXAM_CATEGORIES[exam.category]}</Badge>
        {exam.subjects && <Link href={`/subjects/${exam.subjects.slug}`}><Badge variant="outline">{exam.subjects.name}</Badge></Link>}
        {exam.chapters && <Badge variant="outline">অধ্যায় {bn(exam.chapters.chapter_number)}</Badge>}
      </div>
      <h1 className="mt-3 text-2xl font-bold md:text-3xl">{exam.title}</h1>
      {exam.description && <p className="mt-2 text-ink-muted">{exam.description}</p>}

      <div className="mt-6 grid grid-cols-2 gap-3 md:grid-cols-4">
        <Info icon={ListChecks} label="প্রশ্ন" value={`MCQ ${bn(exam.mcq_count ?? exam.question_count)}টি${exam.cq_count ? ` · CQ ${bn(exam.cq_count)}টি` : ""}`} />
        <Info icon={Trophy} label="মোট নম্বর" value={bn(exam.total_marks)} />
        <Info icon={Clock} label="সময়" value={`${bn(exam.duration_minutes)} মিনিট`} />
        <Info icon={MinusCircle} label="নেগেটিভ মার্কিং" value={Number(exam.negative_marking) > 0 ? `ভুলে −${bn(exam.negative_marking)}` : "নেই"} />
      </div>

      {(exam.starts_at || exam.ends_at) && (
        <p className="mt-4 flex items-center gap-2 text-sm text-ink-muted"><CalendarClock className="size-4 text-brand" />
          {exam.starts_at && <>শুরু: {formatDate(exam.starts_at, true)}</>} {exam.ends_at && <>· শেষ: {formatDate(exam.ends_at, true)}</>}
        </p>
      )}

      <Card className="mt-6 p-6">
        <h2 className="mb-3 font-bold">নির্দেশনা</h2>
        {exam.instructions ? <RichText text={exam.instructions} className="text-ink-muted" /> : null}
        <ul className="mt-3 list-disc space-y-1 pl-5 text-sm text-ink-muted">
          <li>পরীক্ষা শুরু করলে টাইমার চালু হবে; পেজ বন্ধ করলেও সময় চলতে থাকবে।</li>
          <li>প্রতিটি উত্তর স্বয়ংক্রিয়ভাবে সংরক্ষণ হয়। সময় শেষ হলে পরীক্ষা নিজে থেকে জমা হয়ে যাবে।</li>
          {exam.cq_count > 0 && <li>সৃজনশীল প্রশ্নের (CQ) উত্তর এখানে লিখে অথবা খাতায় লিখে ছবি তুলে আপলোড করে জমা দিতে পারবে (প্রতিটি CQ {bn(10)} নম্বর, {bn(10)} মিনিট)। জমা দেওয়ার পর AI তোমার CQ খাতা কেটে অংশ অনুযায়ী নম্বর ও মন্তব্য দেবে (শিক্ষক চাইলে নম্বর বদলাতে পারবেন); MCQ-এর ফলাফল জমা দেওয়ার পরপরই দেখা যাবে। খাতার ছবি দিলে ভালো আলোতে, সোজা করে, পুরো পৃষ্ঠা দেখা যায় এমনভাবে ছবি তোলো — লেখা পরিষ্কার হলে AI ঠিকমতো পড়তে পারবে।</li>}
          <li>মোট {bn(exam.max_attempts)} বার অংশ নেওয়া যাবে{user ? ` (তুমি ${bn(used)} বার নিয়েছ)` : ""}।</li>
        </ul>
        <div className="mt-6">
          {!user ? (
            <Link href={`/login?next=/exams/${id}`} className={buttonVariants({ size: "lg" })}>পরীক্ষা দিতে লগইন করো</Link>
          ) : open ? (
            <Link href={`/exams/${id}/attempt/${open.id}`} className={buttonVariants({ size: "lg" })}><PlayCircle /> পরীক্ষা চালিয়ে যাও</Link>
          ) : canStart ? (
            <ActionForm action={startExamAction.bind(null, id)} confirmMessage={`পরীক্ষা শুরু করবে? শুরু করলেই ${exam.duration_minutes} মিনিটের টাইমার চালু হবে।`}>
              <SubmitButton size="lg" pendingText="শুরু হচ্ছে…">{used > 0 ? <><RotateCcw /> আবার পরীক্ষা দাও</> : <><PlayCircle /> পরীক্ষা শুরু করো</>}</SubmitButton>
            </ActionForm>
          ) : (
            <p className="flex items-center gap-2 rounded-xl bg-brand-soft px-4 py-3 text-sm text-ink-muted"><AlertCircle className="size-4 text-brand" />
              {notStarted ? `পরীক্ষাটি ${formatDate(exam.starts_at, true)} এ শুরু হবে।` : ended ? "পরীক্ষার সময় শেষ হয়ে গেছে।" : exam.question_count === 0 ? "এই পরীক্ষায় এখনো প্রশ্ন যোগ করা হয়নি।" : "তুমি সর্বোচ্চ সংখ্যক বার অংশ নিয়েছ।"}
            </p>
          )}
        </div>
      </Card>

      {user && (attempts?.length ?? 0) > 0 && (
        <section className="mt-8">
          <h2 className="mb-3 font-bold">তোমার অংশগ্রহণ</h2>
          <ul className="divide-y divide-brand-100 rounded-2xl border border-brand-100">
            {attempts!.map((a) => {
              const r = resultBy.get(a.id);
              return (
                <li key={a.id} className="flex items-center justify-between gap-3 px-4 py-3">
                  <div><p className="font-medium">প্রচেষ্টা {bn(a.attempt_no)}</p><p className="text-xs text-ink-soft">{formatDate(a.started_at, true)}</p></div>
                  {a.status === "in_progress" ? <Badge variant="warning">চলমান</Badge>
                    : r ? <Link href={`/results/${a.id}`} className="inline-flex items-center gap-1 font-semibold text-brand hover:underline"><CheckCircle2 className="size-4" />{bn(r.percentage)}% · ফলাফল দেখো</Link>
                    : <Link href={`/results/${a.id}`} className="text-sm text-ink-muted hover:text-brand">ফলাফল প্রকাশের অপেক্ষায়</Link>}
                </li>
              );
            })}
          </ul>
        </section>
      )}
    </div>
  );
}

function Info({ icon: Icon, label, value }: { icon: typeof Clock; label: string; value: string }) {
  return <div className="rounded-xl bg-brand-soft p-4"><Icon className="size-5 text-brand" /><p className="mt-2 text-xs text-ink-muted">{label}</p><p className="font-bold">{value}</p></div>;
}
