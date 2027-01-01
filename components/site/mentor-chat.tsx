"use client";

import { Fragment, useEffect, useRef, useState } from "react";
import { Bot, Paperclip, Send, User, X } from "lucide-react";
import katex from "katex";

type Attachment = { mimeType: string; data: string; name: string; preview?: string };
type Msg = { role: "user" | "assistant"; content: string; attachment?: Attachment };

const SUGGESTIONS = [
  "ত্রিকোণমিতির sin²θ + cos²θ = 1 প্রমাণ করো",
  "Present perfect tense সহজে বুঝিয়ে দাও",
  "নিউটনের দ্বিতীয় সূত্র উদাহরণসহ বুঝিয়ে দাও",
  "SSC গণিতে ভালো করার রুটিন বানিয়ে দাও",
];

/** Render AI Mentor replies with proper maths: $...$ inline and $$...$$ display
 *  LaTeX via KaTeX, so signs (√, ±, ≤, ×, ÷), fractions, powers, subscripts and
 *  variables (x, θ, π) show correctly instead of raw broken text. Plain Bangla
 *  text and **bold** are preserved; \(...\) / \[...\] delimiters are normalised. */
function renderMath(tex: string, displayMode: boolean): string {
  try {
    return katex.renderToString(tex, { displayMode, throwOnError: false, strict: false, trust: false });
  } catch {
    return tex;
  }
}

function renderPlain(text: string, keyPrefix: string) {
  // **bold** segments inside ordinary text
  return text.split(/(\*\*[^*]+\*\*)/g).map((part, i) =>
    part.startsWith("**") && part.endsWith("**") && part.length > 4 ? (
      <strong key={`${keyPrefix}-${i}`}>{part.slice(2, -2)}</strong>
    ) : (
      <Fragment key={`${keyPrefix}-${i}`}>{part}</Fragment>
    ),
  );
}

export function MathText({ content }: { content: string }) {
  const normalised = content
    .replace(/^#{1,6}\s+(.+)$/gm, "**$1**")
    .replace(/^-{3,}$/gm, "")
    .replace(/\\\[([\s\S]*?)\\\]/g, (_m, tex) => `$$${tex}$$`)
    .replace(/\\\(([\s\S]*?)\\\)/g, (_m, tex) => `$${tex}$`)
    .replace(/```(?:math|latex)\n?([\s\S]*?)```/g, (_m, tex) => `$$${tex}$$`);
  const parts = normalised.split(/(\$\$[\s\S]*?\$\$|\$[^$\n]+?\$)/g);
  return (
    <>
      {parts.map((part, i) => {
        if (part.startsWith("$$") && part.endsWith("$$") && part.length > 4) {
          return (
            <span
              key={i}
              className="my-2 block overflow-x-auto py-1"
              dangerouslySetInnerHTML={{ __html: renderMath(part.slice(2, -2).trim(), true) }}
            />
          );
        }
        if (part.startsWith("$") && part.endsWith("$") && part.length > 2) {
          return (
            <span
              key={i}
              dangerouslySetInnerHTML={{ __html: renderMath(part.slice(1, -1).trim(), false) }}
            />
          );
        }
        return <Fragment key={i}>{renderPlain(part, String(i))}</Fragment>;
      })}
    </>
  );
}

export function MentorChat() {
  const [messages, setMessages] = useState<Msg[]>([
    { role: "assistant", content: "আসসালামু আলাইকুম! আমি তোমার AI Mentor। কোন বিষয়ের কোন প্রশ্নটা বুঝতে অসুবিধা হচ্ছে, লিখে পাঠাও—ধাপে ধাপে বুঝিয়ে দিচ্ছি।" },
  ]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [attachment, setAttachment] = useState<Attachment | null>(null);
  const [fileError, setFileError] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);

  async function onFile(file: File | undefined) {
    setFileError("");
    if (!file) return;
    const isImage = file.type.startsWith("image/") || /\.(heic|heif)$/i.test(file.name);
    if (!isImage && file.type !== "application/pdf") { setFileError("শুধু ছবি বা PDF দেওয়া যাবে।"); return; }
    if (file.type === "application/pdf") {
      // Base64 inflates size ~33%; keep PDFs under the platform request limit.
      if (file.size > 3 * 1024 * 1024) { setFileError("PDF-টা বড় (সর্বোচ্চ 3MB)। ছোট PDF দাও, বা পৃষ্ঠার ছবি তুলে দাও।"); return; }
      const reader = new FileReader();
      reader.onload = () => {
        const dataUrl = String(reader.result);
        setAttachment({ mimeType: file.type, data: dataUrl.split(",")[1], name: file.name });
      };
      reader.readAsDataURL(file);
      return;
    }
    // Camera photos are often 5-15MB and HEIC; resize + re-encode to JPEG in
    // the browser so the upload fits and the AI can read it.
    try {
      const bitmap = await createImageBitmap(file);
      const maxSide = 1600;
      const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
      const canvas = document.createElement("canvas");
      canvas.width = Math.round(bitmap.width * scale);
      canvas.height = Math.round(bitmap.height * scale);
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("canvas");
      ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
      let dataUrl = canvas.toDataURL("image/jpeg", 0.85);
      if (dataUrl.length > 3_500_000) dataUrl = canvas.toDataURL("image/jpeg", 0.65);
      setAttachment({ mimeType: "image/jpeg", data: dataUrl.split(",")[1], name: file.name, preview: dataUrl });
    } catch {
      setFileError("এই ছবিটা পড়া যাচ্ছে না। JPG/PNG ছবি দাও, বা স্ক্রিনশট নিয়ে দাও।");
    }
  }
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, loading]);

  async function send(text: string) {
    const q = text.trim();
    if ((!q && !attachment) || loading) return;
    const next: Msg[] = [...messages, { role: "user", content: q, attachment: attachment ?? undefined }];
    setMessages(next);
    setInput("");
    setAttachment(null);
    setLoading(true);
    try {
      // Only the newest attachment is sent; resending every past photo bloats
      // the request past the platform limit and breaks follow-up questions.
      const payload = next.slice(1).map((m, i, arr) => ({
        role: m.role,
        content: m.content,
        attachment: i === arr.length - 1 && m.attachment ? { mimeType: m.attachment.mimeType, data: m.attachment.data, name: m.attachment.name } : undefined,
      }));
      const res = await fetch("/api/mentor", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: payload }),
      });
      const data = await res.json().catch(() => ({}));
      const fallback = res.status === 413
        ? "ছবি/ফাইলটা বেশি বড় হয়ে গেছে। আরেকবার ছবিটা দিয়ে পাঠাও, আমি ছোট করে নেব।"
        : "দুঃখিত, উত্তর পাওয়া যায়নি। আবার চেষ্টা করো।";
      setMessages([...next, { role: "assistant", content: data.reply || data.error || fallback }]);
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
              {m.attachment?.preview && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={m.attachment.preview} alt={m.attachment.name} className="mb-2 max-h-64 rounded-xl" />
              )}
              {m.attachment && !m.attachment.preview && <p className="mb-1 font-semibold">📄 {m.attachment.name}</p>}
              <MathText content={m.content} />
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
      {attachment && (
        <div className="flex items-center gap-3 border-t border-brand-100 px-4 pt-3">
          {attachment.preview ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={attachment.preview} alt={attachment.name} className="h-14 w-14 rounded-lg object-cover" />
          ) : (
            <span className="text-2xl">📄</span>
          )}
          <span className="min-w-0 flex-1 truncate text-sm text-ink-muted">{attachment.name}</span>
          <button type="button" onClick={() => setAttachment(null)} aria-label="ফাইল বাদ দাও" className="rounded-full p-1 text-ink-muted hover:bg-brand-soft"><X className="size-5" /></button>
        </div>
      )}
      {fileError && <p className="border-t border-brand-100 px-4 pt-2 text-sm text-red-600">{fileError}</p>}
      <form
        className="flex gap-2 border-t border-brand-100 p-3"
        onSubmit={(e) => { e.preventDefault(); send(input); }}
      >
        <input ref={fileRef} type="file" accept="image/*,application/pdf" className="hidden" onChange={(e) => { onFile(e.target.files?.[0]); e.target.value = ""; }} />
        <button type="button" onClick={() => fileRef.current?.click()} aria-label="ছবি বা PDF যোগ করো" title="ছবি বা PDF যোগ করো" className="flex items-center rounded-xl border border-brand-200 px-3 py-3 text-brand hover:bg-brand-soft">
          <Paperclip className="size-5" />
        </button>
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="প্রশ্ন লিখো, বা পাশের বাটনে ছবি/PDF দাও…"
          className="flex-1 rounded-xl border border-brand-200 px-4 py-3 text-sm outline-none focus:border-brand md:text-base"
          maxLength={4000}
        />
        <button type="submit" disabled={loading || (!input.trim() && !attachment)} className="flex items-center gap-2 rounded-xl bg-brand px-4 py-3 font-semibold text-white disabled:opacity-50">
          <Send className="size-5" /> <span className="hidden sm:inline">পাঠাও</span>
        </button>
      </form>
    </div>
  );
}
