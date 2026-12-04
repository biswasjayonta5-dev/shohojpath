import Link from "next/link";
import { BarChart3 } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState, PageHeader } from "@/components/ui/misc";
import { AccuracyBarChart } from "@/components/charts/charts";
import { Table, Td } from "@/components/admin/common";
import { requireStaff } from "@/lib/auth";
import { db } from "@/lib/db";
import { bn } from "@/lib/utils";

export const metadata = { title: "পারফরম্যান্স রিপোর্ট" };

export default async function Reports() {
  await requireStaff();
  const supabase = await db();
  const { data } = await supabase.from("results").select("user_id, exam_id, percentage, obtained_marks, is_final, exams(title, pass_percentage, subjects(name)), profiles(full_name, school_name)").eq("is_final", true).limit(5000);
  const rows = (data ?? []) as any[];
  if (!rows.length) return <div><PageHeader title="পারফরম্যান্স রিপোর্ট" /><EmptyState icon={BarChart3} title="এখনো কোনো চূড়ান্ত ফলাফল নেই" /></div>;

  const group = <K extends string>(key: (r: any) => K) => {
    const m = new Map<K, { n: number; sum: number; pass: number; sample: any }>();
    for (const r of rows) { const k = key(r); const e = m.get(k) ?? { n: 0, sum: 0, pass: 0, sample: r }; e.n++; e.sum += Number(r.percentage); if (Number(r.percentage) >= Number(r.exams?.pass_percentage ?? 33)) e.pass++; m.set(k, e); }
    return [...m.entries()].map(([k, v]) => ({ key: k, n: v.n, avg: Math.round((v.sum / v.n) * 10) / 10, passRate: Math.round((v.pass / v.n) * 1000) / 10, sample: v.sample }));
  };
  const bySubject = group((r) => r.exams?.subjects?.name ?? "একাধিক বিষয়").sort((a, b) => a.avg - b.avg);
  const byExam = group((r) => r.exam_id).sort((a, b) => b.n - a.n);
  const byStudent = group((r) => r.user_id).filter((s) => s.n >= 1).sort((a, b) => b.avg - a.avg);

  return (
    <div>
      <PageHeader title="পারফরম্যান্স রিপোর্ট" description={`${bn(rows.length)}টি চূড়ান্ত ফলাফলের ভিত্তিতে`} />
      <div className="grid gap-6 xl:grid-cols-2">
        <Card><CardHeader><CardTitle>বিষয়ভিত্তিক গড় নম্বর</CardTitle></CardHeader><CardContent><AccuracyBarChart data={bySubject.map((s) => ({ label: s.key, accuracy: s.avg }))} /></CardContent></Card>
        <Card><CardHeader><CardTitle>পরীক্ষাভিত্তিক সারসংক্ষেপ</CardTitle></CardHeader><CardContent>
          <Table head={["পরীক্ষা", "অংশগ্রহণ", "গড়", "পাসের হার"]} minWidth={420}>
            {byExam.slice(0, 15).map((e) => <tr key={e.key}><Td><Link href={`/admin/exams/${e.key}`} className="text-brand hover:underline">{e.sample.exams?.title}</Link></Td><Td>{bn(e.n)}</Td><Td>{bn(e.avg)}%</Td><Td>{bn(e.passRate)}%</Td></tr>)}
          </Table>
        </CardContent></Card>
      </div>
      <Card className="mt-6"><CardHeader><CardTitle>শিক্ষার্থীভিত্তিক পারফরম্যান্স</CardTitle></CardHeader><CardContent>
        <Table head={["শিক্ষার্থী", "স্কুল", "পরীক্ষা", "গড়", "পাসের হার"]} minWidth={600}>
          {byStudent.slice(0, 100).map((s) => <tr key={s.key}><Td>{s.sample.profiles?.full_name ?? "—"}</Td><Td>{s.sample.profiles?.school_name ?? "—"}</Td><Td>{bn(s.n)}</Td><Td>{bn(s.avg)}%</Td><Td>{bn(s.passRate)}%</Td></tr>)}
        </Table>
        <p className="mt-3 text-xs text-ink-soft">কম গড় নম্বরের শিক্ষার্থীদের তালিকার নিচের দিকে দেখুন — তাদের বাড়তি সহায়তা প্রয়োজন হতে পারে।</p>
      </CardContent></Card>
    </div>
  );
}
