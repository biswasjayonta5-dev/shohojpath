"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { AlertTriangle, Bookmark, BookmarkCheck, Camera, CheckCircle2, ChevronLeft, ChevronRight, CloudOff, Grid3x3, ImagePlus, Loader2, PenLine, Send, Timer, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/form";
import { createClient } from "@/lib/supabase/client";
import { dbErrorMessage } from "@/lib/constants";
import { bn, cn } from "@/lib/utils";

type Option = { id: string; text: string };
type Question = {
  id: string;
  type: "mcq_single" | "mcq_multi" | "short" | "descriptive";
  body: string;
  marks: number;
  options: Option[];
  answer: { selected: string[]; text: string | null; marked: boolean; images?: string[] } | null;
};
export type AttemptPayload = {
  attempt_id: string;
  server_now: string;
  deadline: string;
  exam: { id: string; title: string; instructions: string | null; total_marks: number; duration_minutes: number; negative_marking: number; mcq_count?: number; cq_count?: number };
  questions: Question[];
};
type Answer = { selected: string[]; text: string; marked: boolean; images: string[] };
type SaveState = "idle" | "saving" | "saved" | "error";

const LETTERS = ["ক", "খ", "গ", "ঘ", "ঙ", "চ", "ছ", "জ"];
const isObjective = (t: Question["type"]) => t === "mcq_single" || t === "mcq_multi";
const isAnswered = (q: Question, a?: Answer) => (a ? (isObjective(q.type) ? a.selected.length > 0 : a.text.trim().length > 0 || a.images.length > 0) : false);
const MAX_CQ_PHOTOS = 6;
const MAX_PHOTO_BYTES = 8 * 1024 * 1024;
const PHOTO_TYPES = ["image/jpeg", "image/png", "image/webp", "image/heic", "image/heif"];

function fmt(ms: number) {
  const s = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  const pad = (n: number) => bn(n).padStart(2, "০");
  return h > 0 ? `${bn(h)}:${pad(m)}:${pad(sec)}` : `${pad(m)}:${pad(sec)}`;
}

export function ExamRunner({ data }: { data: AttemptPayload }) {
  const router = useRouter();
  const supabase = useMemo(() => createClient(), []);
  const questions = data.questions;

  const [answers, setAnswers] = useState<Record<string, Answer>>(() =>
    Object.fromEntries(questions.map((q) => [q.id, { selected: q.answer?.selected ?? [], text: q.answer?.text ?? "", marked: q.answer?.marked ?? false, images: q.answer?.images ?? [] }])),
  );
  const [current, setCurrent] = useState(0);
  const [saveState, setSaveState] = useState<SaveState>("idle");
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [panelOpen, setPanelOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [announce, setAnnounce] = useState("");
  const [photoUrls, setPhotoUrls] = useState<Record<string, string>>({});
  const [uploading, setUploading] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  // Signed preview URLs for previously uploaded CQ photos (private bucket).
  useEffect(() => {
    const paths = questions.flatMap((x) => x.answer?.images ?? []);
    if (!paths.length) return;
    supabase.storage.from("cq-answers").createSignedUrls(paths, 3600).then(({ data }) => {
      if (data) setPhotoUrls(Object.fromEntries(data.filter((d) => d.signedUrl).map((d) => [d.path, d.signedUrl])));
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Clock: trust the server's deadline; correct for client clock skew.
  const offset = useRef(new Date(data.server_now).getTime() - Date.now());
  const deadline = new Date(data.deadline).getTime();
  const [remaining, setRemaining] = useState(() => deadline - (Date.now() + offset.current));

  const answersRef = useRef(answers);
  answersRef.current = answers;
  const timers = useRef<Record<string, ReturnType<typeof setTimeout>>>({});
  const submittedRef = useRef(false);

  const submit = useCallback(async (auto: boolean) => {
    if (submittedRef.current) return;
    submittedRef.current = true;
    setSubmitting(true);
    setConfirmOpen(false);
    Object.values(timers.current).forEach(clearTimeout);
    const payload = Object.entries(answersRef.current).map(([question_id, a]) => ({ question_id, selected: a.selected, text: a.text || null, marked: a.marked, images: a.images }));
    for (let attempt = 0; attempt < 3; attempt++) {
      const { error } = await supabase.rpc("submit_exam", { p_attempt_id: data.attempt_id, p_answers: payload });
      if (!error) {
        toast.success(auto ? "সময় শেষ — পরীক্ষা স্বয়ংক্রিয়ভাবে জমা হয়েছে।" : "পরীক্ষা জমা হয়েছে!");
        router.replace(`/results/${data.attempt_id}`);
        router.refresh();
        return;
      }
      if (error.message.includes("ATTEMPT_NOT_FOUND")) break;
      await new Promise((r) => setTimeout(r, 1200 * (attempt + 1)));
    }
    submittedRef.current = false;
    setSubmitting(false);
    toast.error("জমা দেওয়া যায়নি। ইন্টারনেট সংযোগ দেখে আবার “জমা দাও” চাপো।");
  }, [data.attempt_id, router, supabase]);

  // Countdown
  useEffect(() => {
    const tick = () => {
      const left = deadline - (Date.now() + offset.current);
      setRemaining(left);
      if (left <= 0) submit(true);
    };
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [deadline, submit]);

  // Time warnings for screen readers & toasts
  const warned = useRef<Set<number>>(new Set());
  useEffect(() => {
    for (const mins of [5, 1]) {
      if (remaining <= mins * 60_000 && remaining > 0 && !warned.current.has(mins)) {
        warned.current.add(mins);
        const msg = `আর মাত্র ${bn(mins)} মিনিট বাকি!`;
        setAnnounce(msg);
        toast.warning(msg);
      }
    }
  }, [remaining]);

  // Warn before leaving
  useEffect(() => {
    const h = (e: BeforeUnloadEvent) => { if (!submittedRef.current) { e.preventDefault(); e.returnValue = ""; } };
    window.addEventListener("beforeunload", h);
    return () => window.removeEventListener("beforeunload", h);
  }, []);

  const save = useCallback((qid: string, delay: number) => {
    clearTimeout(timers.current[qid]);
    setSaveState("saving");
    timers.current[qid] = setTimeout(async () => {
      const a = answersRef.current[qid];
      const { error } = await supabase.rpc("save_answer", {
        p_attempt_id: data.attempt_id, p_question_id: qid, p_selected: a.selected, p_text: a.text || null, p_marked: a.marked, p_images: a.images,
      });
      if (!error) return setSaveState("saved");
      if (/TIME_UP|ATTEMPT_CLOSED/.test(error.message)) {
        toast.error(dbErrorMessage(error.message));
        submit(true);
        return;
      }
      setSaveState("error");
    }, delay);
  }, [data.attempt_id, submit, supabase]);

  const update = (qid: string, patch: Partial<Answer>, delay = 500) => {
    if (submittedRef.current) return;
    setAnswers((prev) => ({ ...prev, [qid]: { ...prev[qid], ...patch } }));
    save(qid, delay);
  };

  const q = questions[current];
  const a = answers[q.id];
  const answeredCount = questions.filter((x) => isAnswered(x, answers[x.id])).length;
  const markedCount = questions.filter((x) => answers[x.id]?.marked).length;
  const unanswered = questions.length - answeredCount;
  const cqQuestions = questions.filter((x) => !isObjective(x.type));
  const unansweredCq = cqQuestions.filter((x) => !isAnswered(x, answers[x.id])).length;
  const low = remaining < 5 * 60_000;

  const toggleOption = (optId: string) => {
    if (q.type === "mcq_single") update(q.id, { selected: a.selected[0] === optId ? [] : [optId] }, 250);
    else update(q.id, { selected: a.selected.includes(optId) ? a.selected.filter((x) => x !== optId) : [...a.selected, optId] }, 250);
  };

  const goto = (i: number) => { setCurrent(Math.max(0, Math.min(questions.length - 1, i))); setPanelOpen(false); };

  const uploadPhotos = async (files: FileList | null) => {
    if (!files?.length || uploading) return;
    const qid = q.id;
    const existing = answersRef.current[qid].images;
    const picked = [...files].slice(0, MAX_CQ_PHOTOS - existing.length);
    if (files.length > picked.length) toast.warning(`একটি CQ-তে সর্বোচ্চ ${bn(MAX_CQ_PHOTOS)}টি ছবি দেওয়া যাবে।`);
    setUploading(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error("AUTH");
      const added: string[] = [];
      for (const file of picked) {
        const ext = (file.name.split(".").pop() || "jpg").toLowerCase().replace(/[^a-z0-9]/g, "") || "jpg";
        if (file.size > MAX_PHOTO_BYTES) { toast.error(`“${file.name}” ৮ MB-এর বেশি — ছোট ছবি দাও।`); continue; }
        if (file.type && !PHOTO_TYPES.includes(file.type)) { toast.error(`“${file.name}” ছবি নয় — JPG/PNG/WEBP ছবি দাও।`); continue; }
        const path = `${user.id}/${data.attempt_id}/${qid}/${crypto.randomUUID()}.${ext}`;
        const { error } = await supabase.storage.from("cq-answers").upload(path, file, { contentType: file.type || "image/jpeg" });
        if (error) { toast.error("ছবি আপলোড হয়নি। ইন্টারনেট দেখে আবার চেষ্টা করো।"); continue; }
        added.push(path);
        setPhotoUrls((prev) => ({ ...prev, [path]: URL.createObjectURL(file) }));
      }
      if (added.length) {
        update(qid, { images: [...answersRef.current[qid].images, ...added] }, 100);
        toast.success(`${bn(added.length)}টি ছবি যোগ হয়েছে।`);
      }
    } catch {
      toast.error("ছবি আপলোড হয়নি। আবার চেষ্টা করো।");
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  };

  const removePhoto = async (path: string) => {
    update(q.id, { images: answersRef.current[q.id].images.filter((x) => x !== path) }, 100);
    await supabase.storage.from("cq-answers").remove([path]);
  };

  return (
    <div className="min-h-[calc(100vh-4rem)] bg-brand-soft">
      <p className="sr-only" aria-live="assertive">{announce}</p>
      {/* Sticky exam header */}
      <div className="sticky top-16 z-40 border-b border-brand-100 bg-white">
        <div className="container flex h-14 items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="truncate font-bold">{data.exam.title}</p>
            <p className="hidden text-xs text-ink-soft sm:block">মোট নম্বর {bn(data.exam.total_marks)} · MCQ {bn(questions.length - cqQuestions.length)}টি · CQ {bn(cqQuestions.length)}টি · উত্তর দেওয়া হয়েছে {bn(answeredCount)}/{bn(questions.length)}</p>
          </div>
          <div className="flex items-center gap-2">
            <SaveIndicator state={saveState} />
            <div className={cn("flex items-center gap-1.5 rounded-xl px-3 py-1.5 font-bold tabular-nums", low ? "bg-red-50 text-red-600" : "bg-brand-soft text-brand")} role="timer" aria-label={`বাকি সময় ${fmt(remaining)}`}>
              <Timer className="size-4" aria-hidden /> {fmt(remaining)}
            </div>
            <Button variant="outline" size="icon" className="lg:hidden" onClick={() => setPanelOpen((o) => !o)} aria-label="প্রশ্ন তালিকা" aria-expanded={panelOpen}><Grid3x3 /></Button>
            <Button onClick={() => setConfirmOpen(true)} disabled={submitting} className="hidden sm:inline-flex"><Send /> জমা দাও</Button>
          </div>
        </div>
      </div>

      <div className="container grid gap-6 py-6 lg:grid-cols-[1fr_300px]">
        {/* Question */}
        <section aria-labelledby="q-title" className="rounded-2xl border border-brand-100 bg-white p-5 shadow-card md:p-7">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <p id="q-title" className="text-sm font-semibold text-brand">প্রশ্ন {bn(current + 1)} / {bn(questions.length)} <span className="ml-1 rounded-full bg-brand-soft px-2 py-0.5 text-xs">{isObjective(q.type) ? "MCQ" : "সৃজনশীল প্রশ্ন (CQ)"}</span></p>
            <p className="text-xs text-ink-soft">
              {bn(q.marks)} নম্বর
              {q.type === "mcq_multi" && " · একাধিক উত্তর সঠিক হতে পারে"}
              {isObjective(q.type) && Number(data.exam.negative_marking) > 0 && ` · ভুলে −${bn(data.exam.negative_marking)}`}
            </p>
          </div>
          <p className="whitespace-pre-line text-lg font-medium leading-relaxed">{q.body}</p>

          {isObjective(q.type) ? (
            <fieldset className="mt-6 space-y-3">
              <legend className="sr-only">উত্তর বেছে নাও</legend>
              {q.options.map((o, i) => {
                const checked = a.selected.includes(o.id);
                return (
                  <label key={o.id} className={cn("flex cursor-pointer items-start gap-3 rounded-xl border-2 px-4 py-3 transition-colors focus-within:ring-2 focus-within:ring-brand-light",
                    checked ? "border-brand bg-brand-soft" : "border-brand-100 hover:border-brand-200 hover:bg-brand-soft/50")}>
                    <input type={q.type === "mcq_single" ? "radio" : "checkbox"} name={`q-${q.id}`} value={o.id} checked={checked}
                      onChange={() => toggleOption(o.id)} onClick={(e) => { if (q.type === "mcq_single" && checked) { e.preventDefault(); toggleOption(o.id); } }}
                      className="sr-only" disabled={submitting} />
                    <span className={cn("flex size-7 shrink-0 items-center justify-center rounded-full text-sm font-bold", checked ? "bg-brand text-white" : "bg-brand-soft text-brand")} aria-hidden>{LETTERS[i] ?? i + 1}</span>
                    <span className="pt-0.5">{o.text}</span>
                  </label>
                );
              })}
            </fieldset>
          ) : (
            <div className="mt-6 space-y-5">
              <div>
                <label htmlFor={`ans-${q.id}`} className="mb-1.5 flex items-center gap-1.5 text-sm font-semibold"><PenLine className="size-4 text-brand" /> এখানে লিখে উত্তর দাও</label>
                <Textarea id={`ans-${q.id}`} value={a.text} onChange={(e) => update(q.id, { text: e.target.value.slice(0, 10000) }, 1200)}
                  className={q.type === "descriptive" ? "min-h-56" : "min-h-32"} placeholder="ক, খ, গ, ঘ — ধাপে ধাপে এখানে উত্তর লেখো…" disabled={submitting} maxLength={10000} />
                <p className="mt-1 text-xs text-ink-soft">উত্তর লিখলেই স্বয়ংক্রিয়ভাবে সংরক্ষণ হয়। {bn(a.text.length)}/১০,০০০ অক্ষর</p>
              </div>
              <div className="rounded-xl border border-dashed border-brand-200 bg-brand-soft/40 p-4">
                <p className="flex items-center gap-1.5 text-sm font-semibold"><Camera className="size-4 text-brand" /> অথবা খাতায় লিখে ছবি তুলে দাও</p>
                <p className="mt-1 text-xs text-ink-muted">ক্যামেরা বা গ্যালারি থেকে সর্বোচ্চ {bn(MAX_CQ_PHOTOS)}টি ছবি (প্রতিটি সর্বোচ্চ ৮ MB)। লেখা ও ছবি — দুটোই দিতে পারো।</p>
                {a.images.length > 0 && (
                  <ul className="mt-3 grid grid-cols-3 gap-2 sm:grid-cols-4">
                    {a.images.map((path, i) => (
                      <li key={path} className="relative overflow-hidden rounded-lg border border-brand-100 bg-white">
                        {photoUrls[path]
                          ? <a href={photoUrls[path]} target="_blank" rel="noreferrer"><img src={photoUrls[path]} alt={`CQ উত্তরের ছবি ${bn(i + 1)}`} className="aspect-[3/4] w-full object-cover" /></a>
                          : <div className="flex aspect-[3/4] items-center justify-center text-xs text-ink-soft">ছবি {bn(i + 1)}</div>}
                        <button type="button" onClick={() => removePhoto(path)} disabled={submitting || uploading}
                          className="absolute right-1 top-1 rounded-full bg-white/90 p-1.5 text-red-600 shadow" aria-label={`ছবি ${bn(i + 1)} মুছো`}><Trash2 className="size-3.5" /></button>
                      </li>
                    ))}
                  </ul>
                )}
                <input ref={fileRef} type="file" accept="image/*" multiple className="sr-only" id={`photo-${q.id}`}
                  onChange={(e) => uploadPhotos(e.target.files)} disabled={submitting || uploading || a.images.length >= MAX_CQ_PHOTOS} />
                <label htmlFor={`photo-${q.id}`}
                  className="mt-3 inline-flex cursor-pointer items-center gap-2 rounded-xl bg-brand px-4 py-2.5 text-sm font-semibold text-white aria-disabled:opacity-50">
                  {uploading ? <Loader2 className="size-4 animate-spin" /> : <ImagePlus className="size-4" />}
                  {uploading ? "ছবি আপলোড হচ্ছে…" : a.images.length ? "আরও ছবি যোগ করো" : "ছবি আপলোড করো"}
                </label>
                <p className="mt-2 text-xs text-ink-soft">জমা দেওয়ার পর AI এই খাতা কেটে নম্বর ও মন্তব্য দেবে। ভালো আলোতে সোজা করে ছবি তোলো, যাতে হাতের লেখা পরিষ্কার পড়া যায়।</p>
              </div>
            </div>
          )}

          <div className="mt-8 flex flex-wrap items-center justify-between gap-3 border-t border-brand-100 pt-5">
            <Button variant="outline" onClick={() => goto(current - 1)} disabled={current === 0}><ChevronLeft /> আগের</Button>
            <div className="flex gap-2">
              {isAnswered(q, a) && isObjective(q.type) && <Button variant="ghost" onClick={() => update(q.id, { selected: [] }, 250)}>উত্তর মুছো</Button>}
              <Button variant={a.marked ? "secondary" : "ghost"} onClick={() => update(q.id, { marked: !a.marked }, 250)} aria-pressed={a.marked}>
                {a.marked ? <BookmarkCheck className="text-amber-500" /> : <Bookmark />} {a.marked ? "রিভিউ চিহ্নিত" : "রিভিউর জন্য রাখো"}
              </Button>
            </div>
            {current < questions.length - 1
              ? <Button onClick={() => goto(current + 1)}>পরের <ChevronRight /></Button>
              : <Button onClick={() => setConfirmOpen(true)} disabled={submitting}><Send /> জমা দাও</Button>}
          </div>
        </section>

        {/* Navigation panel */}
        <aside className={cn("lg:block", panelOpen ? "block" : "hidden")} aria-label="প্রশ্ন নেভিগেশন">
          <div className="rounded-2xl border border-brand-100 bg-white p-5 shadow-card lg:sticky lg:top-36">
            <p className="mb-3 font-bold">প্রশ্ন তালিকা</p>
            <div className="grid grid-cols-6 gap-2">
              {questions.map((x, i) => {
                const ans = isAnswered(x, answers[x.id]);
                const mk = answers[x.id]?.marked;
                return (
                  <button key={x.id} onClick={() => goto(i)} aria-current={i === current ? "step" : undefined}
                    aria-label={`প্রশ্ন ${i + 1}${ans ? ", উত্তর দেওয়া হয়েছে" : ", উত্তর দেওয়া হয়নি"}${mk ? ", রিভিউর জন্য চিহ্নিত" : ""}`}
                    className={cn("relative flex aspect-square items-center justify-center rounded-lg text-sm font-semibold transition-colors",
                      ans ? "bg-brand-light text-white" : "border border-brand-200 bg-white text-ink hover:bg-brand-soft",
                      i === current && "ring-2 ring-brand ring-offset-2")}>
                    {bn(i + 1)}
                    {mk && <span className="absolute -right-1 -top-1 size-3 rounded-full border-2 border-white bg-amber-400" aria-hidden />}
                  </button>
                );
              })}
            </div>
            <ul className="mt-4 space-y-1.5 text-xs text-ink-muted">
              <li className="flex items-center gap-2"><span className="size-3 rounded bg-brand-light" /> উত্তর দেওয়া: {bn(answeredCount)}</li>
              <li className="flex items-center gap-2"><span className="size-3 rounded border border-brand-200" /> বাকি: {bn(unanswered)}</li>
              <li className="flex items-center gap-2"><span className="size-3 rounded-full bg-amber-400" /> রিভিউ চিহ্নিত: {bn(markedCount)}</li>
            </ul>
            <Button className="mt-4 w-full" onClick={() => setConfirmOpen(true)} disabled={submitting}><Send /> পরীক্ষা জমা দাও</Button>
          </div>
        </aside>
      </div>

      {confirmOpen && (
        <ConfirmDialog
          unanswered={unanswered}
          unansweredCq={unansweredCq}
          marked={markedCount}
          submitting={submitting}
          onCancel={() => setConfirmOpen(false)}
          onConfirm={() => submit(false)}
        />
      )}
      {submitting && !confirmOpen && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-white/70" role="status"><Loader2 className="size-8 animate-spin text-brand" /><span className="sr-only">জমা হচ্ছে</span></div>
      )}
    </div>
  );
}

function SaveIndicator({ state }: { state: SaveState }) {
  if (state === "idle") return null;
  return (
    <span className="hidden items-center gap-1 text-xs text-ink-soft md:inline-flex" aria-live="polite">
      {state === "saving" && <><Loader2 className="size-3.5 animate-spin" /> সংরক্ষণ হচ্ছে</>}
      {state === "saved" && <><CheckCircle2 className="size-3.5 text-brand-light" /> সংরক্ষিত</>}
      {state === "error" && <span className="inline-flex items-center gap-1 text-red-600"><CloudOff className="size-3.5" /> সংরক্ষণ হয়নি — জমা দেওয়ার সময় আবার চেষ্টা হবে</span>}
    </span>
  );
}

function ConfirmDialog({ unanswered, unansweredCq, marked, submitting, onCancel, onConfirm }: { unanswered: number; unansweredCq: number; marked: number; submitting: boolean; onCancel: () => void; onConfirm: () => void }) {
  const ref = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    ref.current?.focus();
    const k = (e: KeyboardEvent) => { if (e.key === "Escape") onCancel(); };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [onCancel]);
  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-ink/40 p-4" role="dialog" aria-modal="true" aria-labelledby="confirm-title">
      <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-lift">
        <h2 id="confirm-title" className="text-xl font-bold">পরীক্ষা জমা দেবে?</h2>
        <p className="mt-2 text-ink-muted">জমা দেওয়ার পর আর কোনো উত্তর পরিবর্তন করা যাবে না।</p>
        {(unanswered > 0 || marked > 0) && (
          <div className="mt-4 space-y-1 rounded-xl bg-amber-50 p-3 text-sm text-amber-900">
            {unanswered > 0 && <p className="flex items-center gap-2"><AlertTriangle className="size-4" /> {bn(unanswered)}টি প্রশ্নের উত্তর দেওয়া হয়নি।</p>}
            {unansweredCq > 0 && <p className="flex items-center gap-2"><PenLine className="size-4" /> এর মধ্যে {bn(unansweredCq)}টি সৃজনশীল প্রশ্নের (CQ) উত্তর ফাঁকা — লিখে বা ছবি তুলে দিতে চাইলে ফিরে যাও। তবু জমা দিতে পারো।</p>}
            {marked > 0 && <p className="flex items-center gap-2"><Bookmark className="size-4" /> {bn(marked)}টি প্রশ্ন রিভিউর জন্য চিহ্নিত।</p>}
          </div>
        )}
        <div className="mt-6 flex justify-end gap-2">
          <Button ref={ref} variant="outline" onClick={onCancel} disabled={submitting}>ফিরে যাও</Button>
          <Button onClick={onConfirm} disabled={submitting}>{submitting ? <Loader2 className="animate-spin" /> : <Send />} হ্যাঁ, জমা দাও</Button>
        </div>
      </div>
    </div>
  );
}
