"use client";

import { useEffect, useMemo, useState } from "react";
import {
  BrainCircuit,
  CalendarDays,
  CheckCircle2,
  Clock3,
  Printer,
  RotateCcw,
  Sparkles,
  Target,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { bn, cn } from "@/lib/utils";

type Group = "science" | "humanities" | "business";

type PlannerState = {
  examDate: string;
  dailyMinutes: number;
  group: Group;
  weakSubjects: string[];
  completed: string[];
  generatedAt: string;
};

const STORAGE_KEY = "shohojpath-ai-study-planner-v1";

const COMMON_SUBJECTS = [
  "বাংলা ১ম পত্র",
  "বাংলা ২য় পত্র",
  "English 1st Paper",
  "English 2nd Paper",
  "গণিত",
  "বাংলাদেশ ও বিশ্বপরিচয়",
  "তথ্য ও যোগাযোগ প্রযুক্তি",
  "ধর্ম ও নৈতিক শিক্ষা",
];

const GROUP_SUBJECTS: Record<Group, string[]> = {
  science: ["পদার্থবিজ্ঞান", "রসায়ন", "জীববিজ্ঞান", "উচ্চতর গণিত"],
  humanities: [],
  business: [],
};

const GROUP_LABELS: Record<Group, string> = {
  science: "বিজ্ঞান",
  humanities: "মানবিক",
  business: "ব্যবসায় শিক্ষা",
};

const TASK_TYPES = [
  { title: "অধ্যায় পড়া", detail: "একটি অধ্যায়ের মূল ধারণা পড়ে গুরুত্বপূর্ণ পয়েন্ট নোট করো।" },
  { title: "MCQ অনুশীলন", detail: "টাইমার দিয়ে MCQ অনুশীলন করো এবং ভুলগুলো আবার দেখো।" },
  { title: "সৃজনশীল / লিখিত অনুশীলন", detail: "একটি সৃজনশীল বা লিখিত প্রশ্ন সময় ধরে লিখে নিজে যাচাই করো।" },
  { title: "রিভিশন", detail: "আগের পড়া, সূত্র, সংজ্ঞা ও ভুল করা প্রশ্নগুলো ঝালাই করো।" },
];

function defaultExamDate() {
  const date = new Date();
  date.setDate(date.getDate() + 90);
  return date.toISOString().slice(0, 10);
}

function subjectsFor(group: Group) {
  return [...COMMON_SUBJECTS, ...GROUP_SUBJECTS[group]];
}

function dateLabel(date: Date) {
  return new Intl.DateTimeFormat("bn-BD", {
    timeZone: "Asia/Dhaka",
    weekday: "long",
    day: "numeric",
    month: "long",
  }).format(date);
}

function buildPlan(state: PlannerState) {
  const subjects = subjectsFor(state.group);
  const weighted = subjects.flatMap((subject) =>
    state.weakSubjects.includes(subject) ? [subject, subject] : [subject],
  );
  const blocksPerDay = state.dailyMinutes >= 240 ? 4 : state.dailyMinutes >= 150 ? 3 : 2;
  const blockMinutes = Math.max(30, Math.round(state.dailyMinutes / blocksPerDay / 5) * 5);

  return Array.from({ length: 7 }, (_, dayIndex) => {
    const date = new Date();
    date.setDate(date.getDate() + dayIndex);
    const isReviewDay = dayIndex === 6;
    const tasks = Array.from({ length: blocksPerDay }, (_, blockIndex) => {
      const subject = weighted[(dayIndex * blocksPerDay + blockIndex) % weighted.length];
      const type = isReviewDay
        ? TASK_TYPES[3]
        : TASK_TYPES[(dayIndex + blockIndex) % TASK_TYPES.length];
      return {
        id: `${date.toISOString().slice(0, 10)}-${blockIndex}-${subject}`,
        subject,
        minutes: blockMinutes,
        weak: state.weakSubjects.includes(subject),
        ...type,
      };
    });
    return { date, label: dateLabel(date), tasks, isReviewDay };
  });
}

export function StudyPlanner() {
  const [state, setState] = useState<PlannerState>({
    examDate: defaultExamDate(),
    dailyMinutes: 180,
    group: "science",
    weakSubjects: ["গণিত", "English 2nd Paper"],
    completed: [],
    generatedAt: "",
  });
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY);
      if (saved) setState((current) => ({ ...current, ...JSON.parse(saved) }));
    } catch {
      // A fresh planner is still usable if browser storage is unavailable.
    }
    setLoaded(true);
  }, []);

  useEffect(() => {
    if (!loaded) return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Keep the planner usable in private browsing or restricted storage.
    }
  }, [loaded, state]);

  const subjects = subjectsFor(state.group);
  const plan = useMemo(() => buildPlan(state), [state]);
  const allTasks = plan.flatMap((day) => day.tasks);
  const completedCount = allTasks.filter((task) => state.completed.includes(task.id)).length;
  const progress = allTasks.length ? Math.round((completedCount / allTasks.length) * 100) : 0;
  const daysLeft = Math.max(
    0,
    Math.ceil((new Date(`${state.examDate}T00:00:00+06:00`).getTime() - Date.now()) / 86400000),
  );

  const toggleWeak = (subject: string) =>
    setState((current) => ({
      ...current,
      weakSubjects: current.weakSubjects.includes(subject)
        ? current.weakSubjects.filter((item) => item !== subject)
        : [...current.weakSubjects, subject],
      completed: [],
    }));

  const toggleTask = (id: string) =>
    setState((current) => ({
      ...current,
      completed: current.completed.includes(id)
        ? current.completed.filter((item) => item !== id)
        : [...current.completed, id],
    }));

  const regenerate = () =>
    setState((current) => ({
      ...current,
      completed: [],
      generatedAt: new Date().toISOString(),
    }));

  return (
    <div className="container py-8 md:py-12">
      <section className="overflow-hidden rounded-3xl bg-brand p-6 text-white shadow-lift md:p-10">
        <div className="flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
          <div className="max-w-2xl">
            <p className="mb-3 inline-flex items-center gap-2 rounded-full bg-white/15 px-3 py-1 text-sm font-semibold">
              <Sparkles className="size-4" /> নতুন ফিচার
            </p>
            <h1 className="text-3xl font-bold leading-tight md:text-5xl">AI Study Planner</h1>
            <p className="mt-4 text-white/85 md:text-lg">
              পরীক্ষার তারিখ, প্রতিদিনের সময় আর দুর্বল বিষয় অনুযায়ী তোমার জন্য ৭ দিনের স্মার্ট পড়ার রুটিন তৈরি করো।
            </p>
          </div>
          <div className="grid grid-cols-3 gap-3 text-center">
            <div className="rounded-2xl bg-white/10 p-4">
              <p className="text-2xl font-bold">{bn(daysLeft)}</p>
              <p className="text-xs text-white/75">দিন বাকি</p>
            </div>
            <div className="rounded-2xl bg-white/10 p-4">
              <p className="text-2xl font-bold">{bn(Math.round((state.dailyMinutes * 7) / 60))} ঘণ্টা</p>
              <p className="text-xs text-white/75">সাপ্তাহিক পড়া</p>
            </div>
            <div className="rounded-2xl bg-white/10 p-4">
              <p className="text-2xl font-bold">{bn(progress)}%</p>
              <p className="text-xs text-white/75">সম্পন্ন</p>
            </div>
          </div>
        </div>
        <div className="mt-6 h-3 overflow-hidden rounded-full bg-white/20" aria-label={`রুটিনের ${bn(progress)} শতাংশ সম্পন্ন`}>
          <div className="h-full rounded-full bg-amber-300 transition-all" style={{ width: `${progress}%` }} />
        </div>
      </section>

      <div className="mt-6 grid gap-6 lg:grid-cols-[380px_1fr]">
        <Card className="h-fit lg:sticky lg:top-24">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <BrainCircuit className="size-5 text-brand" /> তোমার তথ্য দাও
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-5">
            <label className="block text-sm font-semibold text-ink">
              SSC পরীক্ষার সম্ভাব্য তারিখ
              <input
                type="date"
                value={state.examDate}
                onChange={(event) => setState((current) => ({ ...current, examDate: event.target.value }))}
                className="mt-2 h-11 w-full rounded-xl border border-brand-200 bg-white px-3 font-normal outline-none focus:border-brand focus:ring-2 focus:ring-brand-100"
              />
            </label>

            <label className="block text-sm font-semibold text-ink">
              প্রতিদিন কতক্ষণ পড়তে পারবে?
              <select
                value={state.dailyMinutes}
                onChange={(event) =>
                  setState((current) => ({ ...current, dailyMinutes: Number(event.target.value), completed: [] }))
                }
                className="mt-2 h-11 w-full rounded-xl border border-brand-200 bg-white px-3 font-normal outline-none focus:border-brand focus:ring-2 focus:ring-brand-100"
              >
                <option value={90}>১.৫ ঘণ্টা</option>
                <option value={120}>২ ঘণ্টা</option>
                <option value={180}>৩ ঘণ্টা</option>
                <option value={240}>৪ ঘণ্টা</option>
                <option value={300}>৫ ঘণ্টা</option>
                <option value={360}>৬ ঘণ্টা</option>
              </select>
            </label>

            <fieldset>
              <legend className="text-sm font-semibold text-ink">তোমার বিভাগ</legend>
              <div className="mt-2 grid grid-cols-3 gap-2">
                {(Object.keys(GROUP_LABELS) as Group[]).map((group) => (
                  <button
                    key={group}
                    type="button"
                    onClick={() =>
                      setState((current) => ({
                        ...current,
                        group,
                        weakSubjects: current.weakSubjects.filter((subject) => subjectsFor(group).includes(subject)),
                        completed: [],
                      }))
                    }
                    className={cn(
                      "rounded-xl border px-2 py-2.5 text-sm font-semibold transition-colors",
                      state.group === group
                        ? "border-brand bg-brand text-white"
                        : "border-brand-200 bg-white text-ink-muted hover:bg-brand-soft hover:text-brand",
                    )}
                  >
                    {GROUP_LABELS[group]}
                  </button>
                ))}
              </div>
              {state.group !== "science" && (
                <p className="mt-2 text-xs text-ink-soft">
                  বিভাগভিত্তিক বিষয় যোগ হলে সেগুলোও রুটিনে আসবে; এখন সাধারণ বিষয়গুলো দিয়ে পরিকল্পনা হচ্ছে।
                </p>
              )}
            </fieldset>

            <fieldset>
              <legend className="flex items-center gap-2 text-sm font-semibold text-ink">
                <Target className="size-4 text-amber-500" /> কোন বিষয়ে বেশি অনুশীলন দরকার?
              </legend>
              <div className="mt-3 flex flex-wrap gap-2">
                {subjects.map((subject) => {
                  const selected = state.weakSubjects.includes(subject);
                  return (
                    <button
                      key={subject}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => toggleWeak(subject)}
                      className={cn(
                        "rounded-full border px-3 py-1.5 text-sm transition-colors",
                        selected
                          ? "border-amber-300 bg-amber-50 font-semibold text-amber-800"
                          : "border-brand-100 bg-white text-ink-muted hover:bg-brand-soft hover:text-brand",
                      )}
                    >
                      {subject}
                    </button>
                  );
                })}
              </div>
            </fieldset>

            <div className="grid grid-cols-2 gap-2 pt-1">
              <Button type="button" onClick={regenerate}>
                <RotateCcw /> নতুন রুটিন
              </Button>
              <Button type="button" variant="outline" onClick={() => window.print()}>
                <Printer /> প্রিন্ট করো
              </Button>
            </div>
            <p className="text-xs leading-5 text-ink-soft">
              তোমার রুটিন ও সম্পন্ন কাজ এই ব্রাউজারেই সেভ থাকে। অন্য ডিভাইসে একই রুটিন পেতে আবার তথ্য দিতে হবে।
            </p>
          </CardContent>
        </Card>

        <section aria-label="সাত দিনের পড়ার রুটিন" className="space-y-4">
          {plan.map((day, dayIndex) => (
            <Card key={day.label} className={cn(dayIndex === 0 && "border-brand-200 ring-1 ring-brand-100")}>
              <CardHeader className="flex-row items-center justify-between gap-3">
                <CardTitle className="flex items-center gap-2 text-base md:text-lg">
                  <CalendarDays className="size-5 text-brand" />
                  {dayIndex === 0 ? "আজ" : day.label}
                  {day.isReviewDay && (
                    <span className="rounded-full bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-700">
                      সাপ্তাহিক রিভিশন
                    </span>
                  )}
                </CardTitle>
                <span className="inline-flex items-center gap-1 text-sm text-ink-soft">
                  <Clock3 className="size-4" /> {bn(day.tasks.reduce((sum, task) => sum + task.minutes, 0))} মিনিট
                </span>
              </CardHeader>
              <CardContent>
                <ul className="grid gap-3 md:grid-cols-2">
                  {day.tasks.map((task) => {
                    const done = state.completed.includes(task.id);
                    return (
                      <li key={task.id}>
                        <button
                          type="button"
                          aria-pressed={done}
                          onClick={() => toggleTask(task.id)}
                          className={cn(
                            "flex h-full w-full gap-3 rounded-2xl border p-4 text-left transition-colors",
                            done
                              ? "border-brand-200 bg-brand-soft"
                              : "border-brand-100 bg-white hover:border-brand-200 hover:bg-brand-soft/60",
                          )}
                        >
                          <CheckCircle2 className={cn("mt-0.5 size-5 shrink-0", done ? "text-brand" : "text-brand-200")} />
                          <span>
                            <span className={cn("block font-bold text-ink", done && "line-through opacity-70")}>
                              {task.subject}
                              {task.weak && <span className="ml-2 text-xs font-semibold text-amber-600">বেশি অনুশীলন</span>}
                            </span>
                            <span className="mt-1 block text-sm font-semibold text-brand">
                              {task.title} · {bn(task.minutes)} মিনিট
                            </span>
                            <span className="mt-1 block text-sm leading-6 text-ink-muted">{task.detail}</span>
                          </span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </CardContent>
            </Card>
          ))}
        </section>
      </div>
    </div>
  );
}
