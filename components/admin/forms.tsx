import { ActionForm, FieldError, SubmitButton } from "@/components/action-form";
import { Checkbox, Input, Label, Select, Textarea } from "@/components/ui/form";
import { SUBJECT_ICON_KEYS } from "@/components/site/subject-icon";
import { EXAM_CATEGORIES, SECTION_KINDS, SUBJECT_GROUPS, VISIBILITY } from "@/lib/constants";
import { bn, isoToDhakaLocal } from "@/lib/utils";
import type { ActionState } from "@/lib/action-state";

type Act = (prev: ActionState, fd: FormData) => Promise<ActionState>;

export function SubjectForm({ action, subject, submitLabel = "সংরক্ষণ", reset }: { action: Act; subject?: any; submitLabel?: string; reset?: boolean }) {
  return (
    <ActionForm action={action} resetOnSuccess={reset} className="grid gap-4 sm:grid-cols-2">
      <div><Label htmlFor="name">বিষয়ের নাম</Label><Input id="name" name="name" defaultValue={subject?.name} required maxLength={120} /><FieldError name="name" /></div>
      <div><Label htmlFor="slug">URL slug (ইংরেজি)</Label><Input id="slug" name="slug" defaultValue={subject?.slug} required pattern="[a-z0-9]+(-[a-z0-9]+)*" placeholder="higher-math" /><FieldError name="slug" /></div>
      <div><Label htmlFor="code">বিষয় কোড (ঐচ্ছিক)</Label><Input id="code" name="code" defaultValue={subject?.code ?? ""} maxLength={20} /></div>
      <div><Label htmlFor="student_group">বিভাগ</Label>
        <Select id="student_group" name="student_group" defaultValue={subject?.student_group ?? "common"}>{Object.entries(SUBJECT_GROUPS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select></div>
      <div><Label htmlFor="icon">আইকন</Label>
        <Select id="icon" name="icon" defaultValue={subject?.icon ?? "book"}>{SUBJECT_ICON_KEYS.map((k) => <option key={k} value={k}>{k}</option>)}</Select></div>
      <div><Label htmlFor="sort_order">ক্রম</Label><Input id="sort_order" name="sort_order" type="number" min={0} max={999} defaultValue={subject?.sort_order ?? 0} /></div>
      <div className="sm:col-span-2"><Label htmlFor="description">বিবরণ</Label><Textarea id="description" name="description" defaultValue={subject?.description ?? ""} maxLength={1000} className="min-h-20" /></div>
      <Checkbox name="is_published" label="শিক্ষার্থীদের জন্য প্রকাশিত" defaultChecked={subject?.is_published ?? true} />
      <div className="sm:col-span-2"><SubmitButton>{submitLabel}</SubmitButton></div>
    </ActionForm>
  );
}

export function ChapterForm({ action, chapter, submitLabel = "সংরক্ষণ", reset }: { action: Act; chapter?: any; submitLabel?: string; reset?: boolean }) {
  return (
    <ActionForm action={action} resetOnSuccess={reset} className="grid gap-4 sm:grid-cols-[120px_1fr]">
      <div><Label htmlFor="chapter_number">অধ্যায় নং</Label><Input id="chapter_number" name="chapter_number" type="number" min={0} max={999} defaultValue={chapter?.chapter_number} required /><FieldError name="chapter_number" /></div>
      <div><Label htmlFor="title">অধ্যায়ের শিরোনাম</Label><Input id="title" name="title" defaultValue={chapter?.title} required maxLength={200} placeholder="পাঠ্যবই থেকে হুবহু শিরোনাম" /><FieldError name="title" /></div>
      <div className="sm:col-span-2"><Label htmlFor="summary">সংক্ষিপ্ত পরিচিতি</Label><Textarea id="summary" name="summary" defaultValue={chapter?.summary ?? ""} maxLength={1000} className="min-h-16" /></div>
      <div className="sm:col-span-2"><Label htmlFor="objectives">শিখনফল (প্রতি লাইনে একটি)</Label><Textarea id="objectives" name="objectives" defaultValue={chapter?.objectives ?? ""} maxLength={4000} /></div>
      <Checkbox name="is_published" label="প্রকাশিত" defaultChecked={chapter?.is_published ?? true} />
      <div className="sm:col-span-2"><SubmitButton>{submitLabel}</SubmitButton></div>
    </ActionForm>
  );
}

export function SectionForm({ action, section, reset }: { action: Act; section?: any; reset?: boolean }) {
  const id = section?.id ?? "new";
  return (
    <ActionForm action={action} resetOnSuccess={reset} className="grid gap-3 sm:grid-cols-[200px_1fr_100px]">
      <div><Label htmlFor={`kind-${id}`}>ধরন</Label><Select id={`kind-${id}`} name="kind" defaultValue={section?.kind ?? "explanation"}>{Object.entries(SECTION_KINDS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select></div>
      <div><Label htmlFor={`title-${id}`}>শিরোনাম / প্রশ্ন</Label><Input id={`title-${id}`} name="title" defaultValue={section?.title} required maxLength={200} /><FieldError name="title" /></div>
      <div><Label htmlFor={`sort-${id}`}>ক্রম</Label><Input id={`sort-${id}`} name="sort_order" type="number" min={0} defaultValue={section?.sort_order ?? 0} /></div>
      <div className="sm:col-span-3"><Label htmlFor={`body-${id}`}>বিস্তারিত / উত্তর</Label><Textarea id={`body-${id}`} name="body" defaultValue={section?.body ?? ""} maxLength={20000} className="min-h-32" /></div>
      <div className="sm:col-span-3"><SubmitButton size="sm">{section ? "হালনাগাদ" : "অংশ যোগ করো"}</SubmitButton></div>
    </ActionForm>
  );
}

export function ExamForm({ action, exam, subjects, chapters, submitLabel }: { action: Act; exam?: any; subjects: { id: string; name: string }[]; chapters: { id: string; chapter_number: number; title: string; subject_id: string }[]; submitLabel: string }) {
  return (
    <ActionForm action={action} className="grid gap-4 md:grid-cols-2">
      <div className="md:col-span-2"><Label htmlFor="title">পরীক্ষার নাম</Label><Input id="title" name="title" defaultValue={exam?.title} required maxLength={200} /><FieldError name="title" /></div>
      <div><Label htmlFor="category">ধরন</Label><Select id="category" name="category" defaultValue={exam?.category ?? "chapter"}>{Object.entries(EXAM_CATEGORIES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select></div>
      <div><Label htmlFor="subject_id">বিষয়</Label><Select id="subject_id" name="subject_id" defaultValue={exam?.subject_id ?? ""}><option value="">— একাধিক বিষয় (শুধু অ্যাডমিন) —</option>{subjects.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</Select><FieldError name="subject_id" /></div>
      <div className="md:col-span-2"><Label htmlFor="chapter_id">অধ্যায় (ঐচ্ছিক)</Label>
        <Select id="chapter_id" name="chapter_id" defaultValue={exam?.chapter_id ?? ""}><option value="">— নির্দিষ্ট অধ্যায় নয় —</option>
          {subjects.map((s) => { const cs = chapters.filter((c) => c.subject_id === s.id); return cs.length ? <optgroup key={s.id} label={s.name}>{cs.map((c) => <option key={c.id} value={c.id}>{bn(c.chapter_number)}. {c.title}</option>)}</optgroup> : null; })}
        </Select></div>
      <div><Label htmlFor="duration_minutes">সময় (মিনিট)</Label><Input id="duration_minutes" name="duration_minutes" type="number" min={1} max={600} defaultValue={exam?.duration_minutes ?? 30} required /><FieldError name="duration_minutes" /></div>
      <div><Label htmlFor="negative_marking">প্রতি ভুল MCQ-তে নম্বর কাটা</Label><Input id="negative_marking" name="negative_marking" type="number" step="0.05" min={0} max={100} defaultValue={exam?.negative_marking ?? 0} /></div>
      <div><Label htmlFor="pass_percentage">পাস নম্বর (%)</Label><Input id="pass_percentage" name="pass_percentage" type="number" min={0} max={100} defaultValue={exam?.pass_percentage ?? 33} /></div>
      <div><Label htmlFor="max_attempts">সর্বোচ্চ কতবার দেওয়া যাবে</Label><Input id="max_attempts" name="max_attempts" type="number" min={1} max={100} defaultValue={exam?.max_attempts ?? 1} /></div>
      <div><Label htmlFor="starts_at">শুরুর সময় (বাংলাদেশ সময়, ঐচ্ছিক)</Label><Input id="starts_at" name="starts_at" type="datetime-local" defaultValue={isoToDhakaLocal(exam?.starts_at)} /></div>
      <div><Label htmlFor="ends_at">শেষের সময় (ঐচ্ছিক)</Label><Input id="ends_at" name="ends_at" type="datetime-local" defaultValue={isoToDhakaLocal(exam?.ends_at)} /><FieldError name="ends_at" /></div>
      <div><Label htmlFor="answer_visibility">সঠিক উত্তর দেখানো হবে</Label><Select id="answer_visibility" name="answer_visibility" defaultValue={exam?.answer_visibility ?? "immediate"}>{Object.entries(VISIBILITY).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select></div>
      <div className="flex flex-col justify-end gap-2">
        <Checkbox name="auto_publish_results" label="জমা দেওয়ার পরই ফলাফল প্রকাশ" defaultChecked={exam?.auto_publish_results ?? true} />
        <Checkbox name="shuffle_questions" label="প্রশ্ন এলোমেলো ক্রমে দেখাও" defaultChecked={exam?.shuffle_questions ?? false} />
        {exam && <Checkbox name="is_published" label="শিক্ষার্থীদের জন্য প্রকাশিত" defaultChecked={exam.is_published} />}
      </div>
      <div className="md:col-span-2"><Label htmlFor="description">বিবরণ</Label><Textarea id="description" name="description" defaultValue={exam?.description ?? ""} maxLength={2000} className="min-h-16" /></div>
      <div className="md:col-span-2"><Label htmlFor="instructions">নির্দেশনা</Label><Textarea id="instructions" name="instructions" defaultValue={exam?.instructions ?? ""} maxLength={5000} /></div>
      <div className="md:col-span-2"><SubmitButton>{submitLabel}</SubmitButton></div>
    </ActionForm>
  );
}
