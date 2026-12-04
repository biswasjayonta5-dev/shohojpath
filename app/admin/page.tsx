import Link from "next/link";
import { BookOpen, ClipboardCheck, ClipboardList, FileText, ListOrdered, PenSquare, UserCheck, Users } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { PageHeader, StatCard } from "@/components/ui/misc";
import { requireStaff } from "@/lib/auth";
import { db } from "@/lib/db";
import { bn, formatDate } from "@/lib/utils";

export default async function AdminHome() {
  const { profile } = await requireStaff();
  const supabase = await db();
  await supabase.rpc("close_expired_attempts");
  const [{ data: o }, { data: recent }, { data: newStudents }] = await Promise.all([
    supabase.rpc("admin_overview"),
    supabase.from("exam_attempts").select("id, status, started_at, submitted_at, profiles(full_name, school_name), exams(title)").order("started_at", { ascending: false }).limit(10),
    supabase.from("profiles").select("id, full_name, school_name, created_at").eq("role", "student").order("created_at", { ascending: false }).limit(6),
  ]);
  const s = (o ?? {}) as Record<string, number>;
  return (
    <div>
      <PageHeader title={`স্বাগতম, ${profile.full_name || "অ্যাডমিন"}`} description={profile.role === "teacher" ? "আপনাকে বরাদ্দ দেওয়া বিষয়গুলোর কনটেন্ট ও পরীক্ষা এখান থেকে পরিচালনা করুন।" : "প্ল্যাটফর্মের সার্বিক অবস্থা"} />
      <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
        <StatCard icon={Users} label="মোট শিক্ষার্থী" value={bn(s.students ?? 0)} />
        <StatCard icon={UserCheck} label="সক্রিয় শিক্ষার্থী (৭ দিন)" value={bn(s.active_students ?? 0)} />
        <StatCard icon={BookOpen} label="বিষয়" value={bn(s.subjects ?? 0)} />
        <StatCard icon={ListOrdered} label="অধ্যায়" value={bn(s.chapters ?? 0)} />
        <StatCard icon={FileText} label="নোট ও রিসোর্স" value={bn(s.materials ?? 0)} />
        <StatCard icon={ClipboardList} label="প্রশ্ন" value={bn(s.questions ?? 0)} />
        <StatCard icon={ClipboardCheck} label="পরীক্ষা" value={bn(s.exams ?? 0)} />
        <Link href="/admin/reviews"><StatCard icon={PenSquare} label="মূল্যায়নের অপেক্ষায়" value={bn(s.pending_reviews ?? 0)} hint="লিখিত উত্তর" /></Link>
      </div>
      <div className="mt-6 grid gap-6 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <CardHeader><CardTitle>সাম্প্রতিক শিক্ষার্থী কার্যক্রম</CardTitle></CardHeader>
          <CardContent>
            {!recent?.length ? <p className="text-sm text-ink-muted">এখনো কোনো পরীক্ষা দেওয়া হয়নি।</p> : (
              <ul className="divide-y divide-brand-100">
                {(recent as any[]).map((a) => (
                  <li key={a.id} className="flex items-center justify-between gap-3 py-3 text-sm">
                    <div className="min-w-0"><p className="truncate font-medium">{a.profiles?.full_name ?? "শিক্ষার্থী"} · <span className="text-ink-muted">{a.exams?.title}</span></p><p className="text-xs text-ink-soft">{formatDate(a.submitted_at ?? a.started_at, true)}</p></div>
                    <Badge variant={a.status === "graded" ? "default" : a.status === "submitted" ? "warning" : "info"}>{a.status === "graded" ? "মূল্যায়িত" : a.status === "submitted" ? "মূল্যায়ন বাকি" : "চলমান"}</Badge>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle>নতুন শিক্ষার্থী</CardTitle></CardHeader>
          <CardContent>
            {!newStudents?.length ? <p className="text-sm text-ink-muted">এখনো কেউ নিবন্ধন করেনি।</p> : (
              <ul className="space-y-3 text-sm">{newStudents.map((p) => <li key={p.id}><p className="font-medium">{p.full_name}</p><p className="text-xs text-ink-soft">{p.school_name ?? "—"} · {formatDate(p.created_at)}</p></li>)}</ul>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
