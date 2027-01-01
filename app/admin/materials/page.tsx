import Link from "next/link";
import { Crown, ExternalLink, FileText, Lock } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Checkbox, Input, Select } from "@/components/ui/form";
import { Button } from "@/components/ui/button";
import { EmptyState, PageHeader } from "@/components/ui/misc";
import { ActionForm, SubmitButton } from "@/components/action-form";
import { DeleteButton, Table, Td } from "@/components/admin/common";
import { MaterialUpload } from "@/components/admin/material-upload";
import { requireStaff } from "@/lib/auth";
import { db } from "@/lib/db";
import { deleteMaterial, updateMaterial } from "@/lib/actions/admin";
import { bn, formatBytes, formatDate } from "@/lib/utils";

export const metadata = { title: "নোট ও PDF" };

export default async function AdminMaterials({ searchParams }: { searchParams: Promise<{ subject?: string }> }) {
  const { profile, user } = await requireStaff();
  const sp = await searchParams;
  const supabase = await db();
  let subjectsQ = supabase.from("subjects").select("id, name").order("sort_order");
  if (profile.role === "teacher") {
    const { data: ts } = await supabase.from("teacher_subjects").select("subject_id").eq("teacher_id", user.id);
    subjectsQ = subjectsQ.in("id", (ts ?? []).map((t) => t.subject_id).concat("00000000-0000-0000-0000-000000000000"));
  }
  const { data: subjects } = await subjectsQ;
  const ids = (subjects ?? []).map((s) => s.id);
  const { data: chapters } = ids.length ? await supabase.from("chapters").select("id, subject_id, chapter_number, title").in("subject_id", ids).order("chapter_number") : { data: [] };
  let mq = supabase.from("study_materials").select("id, title, description, file_name, file_size, mime_type, is_important, is_premium, premium_price, is_published, created_at, subject_id, chapter_id, subjects(name), chapters(chapter_number)").order("created_at", { ascending: false }).limit(200);
  if (sp.subject && /^[0-9a-f-]{36}$/i.test(sp.subject)) mq = mq.eq("subject_id", sp.subject);
  else if (profile.role === "teacher") mq = mq.in("subject_id", ids.concat("00000000-0000-0000-0000-000000000000"));
  const { data: materials } = await mq;

  return (
    <div>
      <PageHeader title="নোট ও PDF" description="শিক্ষার্থীদের জন্য PDF নোট, ছবি ও অন্যান্য রিসোর্স আপলোড করুন। ফাইলগুলো প্রাইভেট স্টোরেজে থাকে; শুধু লগইন করা শিক্ষার্থীরা দেখতে পায়।" />
      <div className="grid gap-6 xl:grid-cols-[1fr_400px]">
        <div className="order-2 xl:order-1">
          <form className="mb-4 flex gap-2" action="/admin/materials">
            <label htmlFor="f-subject" className="sr-only">বিষয়</label>
            <Select id="f-subject" name="subject" defaultValue={sp.subject ?? ""} className="max-w-xs"><option value="">সব বিষয়</option>{(subjects ?? []).map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</Select>
            <Button type="submit" variant="outline">ফিল্টার</Button>
          </form>
          {!materials?.length ? <EmptyState icon={FileText} title="কোনো নোট নেই" /> : (
            <Table head={["ফাইল", "বিষয়", "অবস্থা ও সম্পাদনা", ""]} minWidth={760}>
              {(materials as any[]).map((m) => (
                <tr key={m.id}>
                  <Td><p className="font-medium">{m.title}</p><p className="text-xs text-ink-soft">{m.file_name} · {formatBytes(m.file_size)} · {formatDate(m.created_at)}</p>
                    <Link href={`/materials/${m.id}`} target="_blank" className="mt-1 inline-flex items-center gap-1 text-xs text-brand hover:underline">দেখুন <ExternalLink className="size-3" /></Link></Td>
                  <Td>{m.subjects?.name}{m.chapters ? <span className="block text-xs text-ink-soft">অধ্যায় {bn(m.chapters.chapter_number)}</span> : null}</Td>
                  <Td>
                    <ActionForm action={updateMaterial.bind(null, m.id)} className="space-y-1">
                      <input type="hidden" name="title" value={m.title} />
                      <input type="hidden" name="description" value={m.description ?? ""} />
                      <input type="hidden" name="chapter_id" value={m.chapter_id ?? ""} />
                      <Checkbox name="is_published" label="প্রকাশিত" defaultChecked={m.is_published} />
                      <Checkbox name="is_important" label="গুরুত্বপূর্ণ" defaultChecked={m.is_important} className="ml-3" />
                      <Checkbox name="is_premium" label="Premium (লক)" defaultChecked={m.is_premium} className="ml-3" />
                      <label className="mt-1 flex items-center gap-2 text-xs text-ink-muted">Premium দাম (৳, ফাঁকা = সাধারণ দাম)
                        <Input name="premium_price" type="number" min="1" step="any" inputMode="decimal" defaultValue={m.premium_price ?? ""} className="h-8 w-24" />
                      </label>
                      <div><SubmitButton size="sm" variant="secondary">সংরক্ষণ</SubmitButton></div>
                    </ActionForm>
                    <div className="mt-1 flex flex-wrap gap-1">{!m.is_published && <Badge variant="outline">লুকানো</Badge>}{m.is_premium && <Badge className="bg-amber-500 text-white"><Crown className="size-3" /> Premium <Lock className="size-3" /></Badge>}{m.is_important && <Badge variant="warning">গুরুত্বপূর্ণ</Badge>}</div>
                  </Td>
                  <Td><DeleteButton action={deleteMaterial.bind(null, m.id)} /></Td>
                </tr>
              ))}
            </Table>
          )}
        </div>
        <Card className="order-1 h-fit xl:order-2"><CardHeader><CardTitle>নতুন ফাইল আপলোড</CardTitle></CardHeader><CardContent>
          {subjects?.length ? <MaterialUpload subjects={subjects} chapters={(chapters ?? []) as any} /> : <p className="text-sm text-ink-muted">আপলোড করতে আগে একটি বিষয় প্রয়োজন / বরাদ্দ থাকতে হবে।</p>}
        </CardContent></Card>
      </div>
    </div>
  );
}
