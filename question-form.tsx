"use client";
import { useState } from "react";
import { Plus, X } from "lucide-react";
import { ActionForm, FieldError, SubmitButton } from "@/components/action-form";
import { Button } from "@/components/ui/button";
import { Input, Label, Select, Textarea } from "@/components/ui/form";
import { QUESTION_TYPES } from "@/lib/constants";
import { bn, cn } from "@/lib/utils";
import type { ActionState } from "@/lib/action-state";

type Opt = { id: string; text: string };
const IDS = ["a", "b", "c", "d", "e", "f", "g", "h"];
const LETTERS = ["ক", "খ", "গ", "ঘ", "ঙ", "চ", "ছ", "জ"];

export function QuestionForm({ action, question, chapters, submitLabel }: {
  action: (prev: ActionState, fd: FormData) => Promise<ActionState>;
  question?: any;
  chapters: { id: string; chapter_number: number; title: string }[];
  submitLabel: string;
}) {
  const [type, setType] = useState<string>(question?.type ?? "mcq_single");
  const [options, setOptions] = useState<Opt[]>(question?.options?.length ? question.options : IDS.slice(0, 4).map((id) => ({ id, text: "" })));
  const [correct, setCorrect] = useState<string[]>(question?.correct_options ?? []);
  const objective = type === "mcq_single" || type === "mcq_multi";

  const toggleCorrect = (id: string) =>
    setCorrect((c) => (type === "mcq_single" ? [id] : c.includes(id) ? c.filter((x) => x !== id) : [...c, id]));
  const addOption = () => {
    const free = IDS.find((id) => !options.some((o) => o.id === id));
    if (free) setOptions([...options, { id: free, text: "" }]);
  };
  const removeOption = (id: string) => { setOptions(options.filter((o) => o.id !== id)); setCorrect(correct.filter((c) => c !== id)); };
  const resetAll = () => { if (!question) { setOptions(IDS.slice(0, 4).map((id) => ({ id, text: "" }))); setCorrect([]); } };

  return (
    <ActionForm action={action} resetOnSuccess={!question} onSuccess={resetAll} className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-3">
        <div><Label htmlFor="type">প্রশ্নের ধরন</Label>
          <Select id="type" name="type" value={type} onChange={(e) => { setType(e.target.value); if (e.target.value === "mcq_single") setCorrect(correct.slice(0, 1)); }}>
            {Object.entries(QUESTION_TYPES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </Select></div>
        <div><Label htmlFor="difficulty">কাঠিন্য</Label>
          <Select id="difficulty" name="difficulty" defaultValue={question?.difficulty ?? "medium"}><option value="easy">সহজ</option><option value="medium">মাঝারি</option><option value="hard">কঠিন</option></Select></div>
        <div><Label htmlFor="default_marks">নম্বর</Label><Input id="default_marks" name="default_marks" type="number" step="0.25" min={0.25} max={100} defaultValue={question?.default_marks ?? 1} required /><FieldError name="default_marks" /></div>
      </div>
      <div><Label htmlFor="body">প্রশ্ন</Label><Textarea id="body" name="body" defaultValue={question?.body} required maxLength={10000} className="min-h-24" /><FieldError name="body" /></div>

      {objective && (
        <fieldset>
          <legend className="mb-1.5 text-sm font-semibold">অপশন — সঠিক উত্তরের পাশের বৃত্তে ক্লিক করুন {type === "mcq_multi" && "(একাধিক হতে পারে)"}</legend>
          <div className="space-y-2">
            {options.map((o, i) => (
              <div key={o.id} className="flex items-center gap-2">
                <button type="button" onClick={() => toggleCorrect(o.id)} aria-pressed={correct.includes(o.id)} aria-label={`অপশন ${LETTERS[i]} সঠিক উত্তর`}
                  className={cn("flex size-8 shrink-0 items-center justify-center rounded-full border-2 text-sm font-bold", correct.includes(o.id) ? "border-brand bg-brand text-white" : "border-brand-200 text-brand hover:bg-brand-soft")}>{LETTERS[i]}</button>
                <Input value={o.text} onChange={(e) => setOptions(options.map((x) => (x.id === o.id ? { ...x, text: e.target.value } : x)))} placeholder={`অপশন ${LETTERS[i]}`} maxLength={1000} aria-label={`অপশন ${LETTERS[i]}`} />
                {options.length > 2 && <Button type="button" variant="ghost" size="icon" onClick={() => removeOption(o.id)} aria-label="অপশন সরান"><X /></Button>}
              </div>
            ))}
          </div>
          {options.length < 8 && <Button type="button" variant="ghost" size="sm" className="mt-2" onClick={addOption}><Plus /> অপশন যোগ করুন</Button>}
          <FieldError name="options" /><FieldError name="correct_options" />
        </fieldset>
      )}
      <input type="hidden" name="options" value={JSON.stringify(objective ? options : [])} />
      <input type="hidden" name="correct_options" value={JSON.stringify(objective ? correct : [])} />

      <div className="grid gap-4 sm:grid-cols-2">
        <div><Label htmlFor="chapter_id">অধ্যায়</Label>
          <Select id="chapter_id" name="chapter_id" defaultValue={question?.chapter_id ?? ""}><option value="">— নির্দিষ্ট নয় —</option>{chapters.map((c) => <option key={c.id} value={c.id}>{bn(c.chapter_number)}. {c.title}</option>)}</Select></div>
        <div><Label htmlFor="topic">টপিক (দুর্বলতা বিশ্লেষণের জন্য)</Label><Input id="topic" name="topic" defaultValue={question?.topic ?? ""} maxLength={120} placeholder="যেমন: সমীকরণ সমাধান" /></div>
      </div>
      <div><Label htmlFor="explanation">{objective ? "উত্তরের ব্যাখ্যা" : "মূল্যায়ন নির্দেশনা (ঐচ্ছিক)"}</Label><Textarea id="explanation" name="explanation" defaultValue={question?.explanation ?? ""} maxLength={5000} className="min-h-20" /></div>
      {!objective && <div><Label htmlFor="model_answer">নমুনা উত্তর</Label><Textarea id="model_answer" name="model_answer" defaultValue={question?.model_answer ?? ""} maxLength={10000} /></div>}
      <SubmitButton>{submitLabel}</SubmitButton>
    </ActionForm>
  );
}
