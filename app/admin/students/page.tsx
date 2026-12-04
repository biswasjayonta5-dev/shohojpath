import { Search, Users } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/form";
import { EmptyState, PageHeader } from "@/components/ui/misc";
import { ActionForm, SubmitButton } from "@/components/action-form";
import { Table, Td } from "@/components/admin/common";
import { requireAdmin } from "@/lib/auth";
import { db, likePattern } from "@/lib/db";
import { setTeacherSubjects, setUserRole } from "@/lib/actions/admin";
import { ROLES, STUDENT_GROUPS } from "@/lib/constants";
import { bn, formatDate } from "@/lib/utils";

export const metadata = { title: "শিক্ষার্থী ও ভূমিকা" };

export default async function Students({ searchParams }: { searchParams: Promise<{ q?: string; role?: string }> }) {
  const { user } = await requireAdmin();
  const sp = await searchParams;
  const supabase = await db();
  let q = supabase.from("profiles").select("id, full_name, email, phone, school_name, student_group, role, created_at").order("created_at", { ascending: false }).limit(200);
  if (sp.role && ROLES[sp.role]) q = q.eq("role", sp.role);
  if (sp.q?.trim()) { const p = likePattern(sp.q.trim().slice(0, 80)); q = q.or(`full_name.ilike.${JSON.stringify(p)},email.ilike.${JSON.stringify(p)},phone.ilike.${JSON.stringify(p)},school_name.ilike.${JSON.stringify(p)}`); }
  const [{ data: people }, { data: subjects }, { data: assignments }, { data: stats }] = await Promise.all([
    q,
    supabase.from("subjects").select("id, name").order("sort_order"),
    supabase.from("teacher_subjects").select("teacher_id, subject_id"),
    supabase.from("results").select("user_id, percentage").eq("is_final", true).limit(5000),
  ]);
  const agg = new Map<string, { n: number; sum: number }>();
  for (const r of stats ?? []) { const a = agg.get(r.user_id) ?? { n: 0, sum: 0 }; a.n++; a.sum += Number(r.percentage); agg.set(r.user_id, a); }

  return (
    <div>
      <PageHeader title="শিক্ষার্থী ও ভূমিকা" description="ব্যবহারকারীর ভূমিকা পরিবর্তন করুন এবং শিক্ষকদের বিষয় বরাদ্দ দিন।" />
      <form className="mb-4 flex flex-wrap gap-2" action="/admin/students">
        <label htmlFor="q" className="sr-only">খুঁজুন</label>
        <Input id="q" name="q" defaultValue={sp.q} placeholder="নাম, ইমেইল, ফোন বা স্কুল…" className="max-w-sm" maxLength={80} />
        <label htmlFor="role" className="sr-only">ভূমিকা</label>
        <Select id="role" name="role" defaultValue={sp.role ?? ""} className="max-w-[160px]"><option value="">সব ভূমিকা</option>{Object.entries(ROLES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select>
        <Button type="submit" variant="outline"><Search /> খুঁজুন</Button>
      </form>
      {!people?.length ? <EmptyState icon={Users} title="কাউকে পাওয়া যায়নি" /> : (
        <Table head={["নাম ও যোগাযোগ", "স্কুল", "পরীক্ষা / গড়", "ভূমিকা", "শিক্ষকের বিষয়"]} minWidth={980}>
          {people.map((p) => {
            const a = agg.get(p.id);
            const mine = new Set((assignments ?? []).filter((x) => x.teacher_id === p.id).map((x) => x.subject_id));
            return (
              <tr key={p.id}>
                <Td><p className="font-medium">{p.full_name || "—"}</p><p className="text-xs text-ink-soft">{p.email}</p><p className="text-xs text-ink-soft">{p.phone}</p><p className="text-xs text-ink-soft">যোগদান {formatDate(p.created_at)}</p></Td>
                <Td>{p.school_name ?? "—"}{p.student_group && <p className="text-xs text-ink-soft">{STUDENT_GROUPS[p.student_group]}</p>}</Td>
                <Td>{a ? <>{bn(a.n)}টি · {bn(Math.round((a.sum / a.n) * 10) / 10)}%</> : "—"}</Td>
                <Td>
                  {p.id === user.id ? <Badge variant="solid">{ROLES[p.role]} (আপনি)</Badge> : (
                    <ActionForm action={setUserRole.bind(null, p.id)} className="flex items-center gap-1" confirmMessage="ভূমিকা পরিবর্তন করবেন?">
                      <label htmlFor={`role-${p.id}`} className="sr-only">ভূমিকা</label>
                      <Select id={`role-${p.id}`} name="role" defaultValue={p.role} className="h-8 w-28 text-xs">{Object.entries(ROLES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select>
                      <SubmitButton size="sm" variant="secondary">বদলান</SubmitButton>
                    </ActionForm>
                  )}
                </Td>
                <Td>
                  {p.role === "teacher" ? (
                    <ActionForm action={setTeacherSubjects.bind(null, p.id)}>
                      <details><summary className="cursor-pointer text-sm text-brand">{mine.size ? `${bn(mine.size)}টি বিষয়` : "বিষয় বরাদ্দ দিন"}</summary>
                        <div className="mt-2 max-h-48 space-y-1 overflow-y-auto">
                          {(subjects ?? []).map((s) => <label key={s.id} className="flex items-center gap-2 text-xs"><input type="checkbox" name="subject_ids" value={s.id} defaultChecked={mine.has(s.id)} className="accent-brand" />{s.name}</label>)}
                        </div>
                        <SubmitButton size="sm" className="mt-2">সংরক্ষণ</SubmitButton>
                      </details>
                    </ActionForm>
                  ) : p.role === "admin" ? <span className="text-xs text-ink-soft">সব বিষয়</span> : <span className="text-xs text-ink-soft">—</span>}
                </Td>
              </tr>
            );
          })}
        </Table>
      )}
    </div>
  );
}
