import { Megaphone } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Checkbox, Input, Label, Textarea } from "@/components/ui/form";
import { EmptyState, PageHeader } from "@/components/ui/misc";
import { ActionForm, FieldError, SubmitButton } from "@/components/action-form";
import { DeleteButton } from "@/components/admin/common";
import { requireStaff } from "@/lib/auth";
import { db } from "@/lib/db";
import { deleteAnnouncement, saveAnnouncement } from "@/lib/actions/admin";
import { formatDate } from "@/lib/utils";

export const metadata = { title: "নোটিশ" };

function NoticeForm({ notice }: { notice?: any }) {
  const id = notice?.id ?? "new";
  return (
    <ActionForm action={saveAnnouncement.bind(null, notice?.id ?? null)} resetOnSuccess={!notice} className="space-y-3">
      <div><Label htmlFor={`t-${id}`}>শিরোনাম</Label><Input id={`t-${id}`} name="title" defaultValue={notice?.title} required maxLength={200} /><FieldError name="title" /></div>
      <div><Label htmlFor={`b-${id}`}>বিস্তারিত</Label><Textarea id={`b-${id}`} name="body" defaultValue={notice?.body} maxLength={20000} className="min-h-28" /></div>
      <div className="flex flex-wrap gap-4"><Checkbox name="is_published" label="প্রকাশিত" defaultChecked={notice?.is_published ?? true} /><Checkbox name="is_pinned" label="গুরুত্বপূর্ণ (উপরে পিন)" defaultChecked={notice?.is_pinned ?? false} /></div>
      <SubmitButton size="sm">{notice ? "হালনাগাদ" : "প্রকাশ করুন"}</SubmitButton>
    </ActionForm>
  );
}

export default async function Announcements() {
  await requireStaff();
  const supabase = await db();
  const { data } = await supabase.from("announcements").select("*").order("is_pinned", { ascending: false }).order("created_at", { ascending: false });
  return (
    <div>
      <PageHeader title="নোটিশ ও ঘোষণা" description="হোমপেজ ও নোটিশ বোর্ডে দেখানো ঘোষণা।" />
      <div className="grid gap-6 xl:grid-cols-[1fr_420px]">
        <div className="order-2 space-y-3 xl:order-1">
          {!data?.length ? <EmptyState icon={Megaphone} title="কোনো নোটিশ নেই" /> : data.map((n) => (
            <Card key={n.id} className="p-5">
              <div className="mb-3 flex items-center gap-2 text-xs text-ink-soft">{formatDate(n.created_at, true)}{n.is_pinned && <Badge variant="warning">পিন করা</Badge>}{!n.is_published && <Badge variant="outline">অপ্রকাশিত</Badge>}<span className="ml-auto"><DeleteButton action={deleteAnnouncement.bind(null, n.id)} /></span></div>
              <NoticeForm notice={n} />
            </Card>
          ))}
        </div>
        <Card className="order-1 h-fit xl:order-2"><CardHeader><CardTitle>নতুন নোটিশ</CardTitle></CardHeader><CardContent><NoticeForm /></CardContent></Card>
      </div>
    </div>
  );
}
