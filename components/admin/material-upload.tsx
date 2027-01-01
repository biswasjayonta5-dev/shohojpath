"use client";
import { useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { Loader2, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox, Input, Label, Select, Textarea } from "@/components/ui/form";
import { createClient } from "@/lib/supabase/client";
import { createMaterialRecord } from "@/lib/actions/admin";
import { bn } from "@/lib/utils";

const ALLOWED: Record<string, string> = {
  "application/pdf": "PDF", "image/png": "PNG", "image/jpeg": "JPG", "image/webp": "WEBP",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document": "DOCX",
  "application/vnd.openxmlformats-officedocument.presentationml.presentation": "PPTX",
};
const MAX = 25 * 1024 * 1024;

export function MaterialUpload({ subjects, chapters }: { subjects: { id: string; name: string }[]; chapters: { id: string; subject_id: string; chapter_number: number; title: string }[] }) {
  const supabase = useMemo(() => createClient(), []);
  const formRef = useRef<HTMLFormElement>(null);
  const [subject, setSubject] = useState(subjects[0]?.id ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    const fd = new FormData(e.currentTarget);
    const file = fd.get("file") as File | null;
    if (!file || file.size === 0) return setError("একটি ফাইল বেছে নিন।");
    if (!ALLOWED[file.type]) return setError("শুধু PDF, ছবি (PNG/JPG/WEBP), DOCX বা PPTX ফাইল আপলোড করা যাবে।");
    if (file.size > MAX) return setError("ফাইলের আকার সর্বোচ্চ ২৫ MB হতে পারে।");
    if (!String(fd.get("title") ?? "").trim()) return setError("শিরোনাম লিখুন।");

    setBusy(true);
    const safeName = file.name.normalize("NFKD").replace(/[^\w.\-]+/g, "_").slice(-100) || "file";
    const path = `${subject}/${crypto.randomUUID()}-${safeName}`;
    const up = await supabase.storage.from("materials").upload(path, file, { contentType: file.type, upsert: false });
    if (up.error) {
      setBusy(false);
      return setError(up.error.message.includes("row-level security") ? "এই বিষয়ে আপলোডের অনুমতি নেই।" : "ফাইল আপলোড করা যায়নি।");
    }
    fd.delete("file");
    fd.set("file_path", path);
    fd.set("file_name", file.name.slice(0, 255));
    fd.set("mime_type", file.type);
    fd.set("file_size", String(file.size));
    const res = await createMaterialRecord(fd);
    setBusy(false);
    if (res?.error) return setError(res.error);
    toast.success(res?.success ?? "আপলোড হয়েছে।");
    formRef.current?.reset();
  }

  const subjectChapters = chapters.filter((c) => c.subject_id === subject);
  return (
    <form ref={formRef} onSubmit={onSubmit} className="space-y-4" noValidate>
      {error && <p className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700" role="alert">{error}</p>}
      <div><Label htmlFor="file">ফাইল (PDF, ছবি, DOCX, PPTX · সর্বোচ্চ ২৫ MB)</Label>
        <Input id="file" name="file" type="file" required accept={Object.keys(ALLOWED).join(",")} className="h-auto py-2 file:mr-3 file:rounded-lg file:border-0 file:bg-brand-soft file:px-3 file:py-1 file:text-brand" /></div>
      <div><Label htmlFor="m-title">শিরোনাম</Label><Input id="m-title" name="title" required maxLength={200} placeholder="যেমন: অধ্যায় ৩ — সারসংক্ষেপ নোট" /></div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div><Label htmlFor="m-subject">বিষয়</Label>
          <Select id="m-subject" name="subject_id" value={subject} onChange={(e) => setSubject(e.target.value)} required>{subjects.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</Select></div>
        <div><Label htmlFor="m-chapter">অধ্যায় (ঐচ্ছিক)</Label>
          <Select id="m-chapter" name="chapter_id" defaultValue=""><option value="">— সাধারণ —</option>{subjectChapters.map((c) => <option key={c.id} value={c.id}>{bn(c.chapter_number)}. {c.title}</option>)}</Select></div>
      </div>
      <div><Label htmlFor="m-desc">বিবরণ (ঐচ্ছিক)</Label><Textarea id="m-desc" name="description" maxLength={1000} className="min-h-16" /></div>
      <div className="flex flex-wrap gap-x-5 gap-y-2">
        <Checkbox name="is_important" label="গুরুত্বপূর্ণ হিসেবে চিহ্নিত করুন" />
        <Checkbox name="is_premium" label="Premium PDF (লক থাকবে)" />
      </div>
      <Button type="submit" disabled={busy || !subjects.length}>{busy ? <Loader2 className="animate-spin" /> : <Upload />} {busy ? "আপলোড হচ্ছে…" : "আপলোড করুন"}</Button>
    </form>
  );
}
