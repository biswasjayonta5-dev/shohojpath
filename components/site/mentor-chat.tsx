"use client";

import { useEffect, useRef, useState } from "react";
import { Bot, Send, User } from "lucide-react";

type Msg = { role: "user" | "assistant"; content: string };

const SUGGESTIONS = [
  "ত্রিকোণমিতির sin²θ + cos²θ = 1 প্রমাণ করো",
  "Present perfect tense সহজে বুঝিয়ে দাও",
  "নিউটনের দ্বিতীয় সূত্র উদাহরণসহ বুঝিয়ে দাও",
  "SSC গণিতে ভালো করার রুটিন বানিয়ে দাও",
];

export function MentorChat() {
  const [messages, setMessages] = useState<Msg[]>([
    { role: "assistant", content: "আসসালামু আলাইকুম! আমি তোমার AI Mentor। কোন বিষয়ের কোন প্রশ্নটা বুঝতে অসুবিধা হচ্ছে, লিখে পাঠাও—ধাপে ধাপে বুঝিয়ে দিচ্ছি।" },
  ]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, loading]);

  async function send(text: string) {
    const q = text.trim();
    if (!q || loading) return;
    const next: Msg[] = [...messages, { role: "user", content: q }];
    setMessages(next);
    setInput("");
    setLoading(true);
    try {
      const res = await fetch("/api/mentor", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: next.slice(1) }),
      });
      const data = await res.json().catch(() => ({}));
      setMessages([...next, { role: "assistant", content: data.reply || data.error || "দুঃখিত, উত্তর পাওয়া যায়নি।" }]);
    } catch {
      setMessages([...next, { role: "assistant", content: "ইন্টারনেট সংযোগে সমস্যা হচ্ছে। আবার চেষ্টা করো।" }]);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="mt-6 overflow-hidden rounded-2xl border border-brand-100 bg-white shadow-sm">
      <div className="h-[55vh] space-y-4 overflow-y-auto p-4 md:p-6">
        {messages.map((m, i) => (
          <div key={i} className={`flex gap-3 ${m.role === "user" ? "flex-row-reverse" : ""}`}>
            <span className={`flex size-9 shrink-0 items-center justify-center rounded-full ${m.role === "user" ? "bg-brand text-white" : "bg-brand-soft text-brand"}`}>
              {m.role === "user" ? <User className="size-5" /> : <Bot className="size-5" />}
            </span>
            <div className={`max-w-[85%] whitespace-pre-wrap rounded-2xl px-4 py-3 text-sm leading-relaxed md:text-base ${m.role === "user" ? "bg-brand text-white" : "bg-brand-soft/60 text-ink"}`}>
              {m.content}
            </div>
          </div>
        ))}
        {loading && <p className="pl-12 text-sm text-ink-muted">AI Mentor ভাবছেন…</p>}
        <div ref={bottomRef} />
      </div>
      {messages.length <= 1 && (
        <div className="flex flex-wrap gap-2 border-t border-brand-100 px-4 pt-3">
          {SUGGESTIONS.map((s) => (
            <button key={s} onClick={() => send(s)} className="rounded-full border border-brand-200 px-3 py-1.5 text-xs text-brand hover:bg-brand-soft md:text-sm">
              {s}
            </button>
          ))}
        </div>
      )}
      <form
        className="flex gap-2 border-t border-brand-100 p-3"
        onSubmit={(e) => { e.preventDefault(); send(input); }}
      >
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="তোমার প্রশ্ন লিখো… (যেমন: বীজগণিতের এই অঙ্কটা বুঝিয়ে দাও)"
          className="flex-1 rounded-xl border border-brand-200 px-4 py-3 text-sm outline-none focus:border-brand md:text-base"
          maxLength={4000}
        />
        <button type="submit" disabled={loading || !input.trim()} className="flex items-center gap-2 rounded-xl bg-brand px-4 py-3 font-semibold text-white disabled:opacity-50">
          <Send className="size-5" /> <span className="hidden sm:inline">পাঠাও</span>
        </button>
      </form>
    </div>
  );
}
