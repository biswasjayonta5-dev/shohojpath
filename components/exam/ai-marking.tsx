"use client";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, RefreshCw, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";

type Item = { questionId: string; status: string; attempts: number };

async function requestMarking(attemptId: string, questionId: string, force = false) {
  try {
    const res = await fetch("/api/cq-marking", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ attemptId, questionId, force }),
    });
    return await res.json().catch(() => ({}));
  } catch {
    return { status: "failed" };
  }
}

/**
 * On the result page: automatically ask AI to mark each pending CQ (one at a
 * time so a request never times out), refreshing after each. If another tab
 * is already marking, poll until it lands.
 */
export function AiMarkingTrigger({ attemptId, items }: { attemptId: string; items: Item[] }) {
  const router = useRouter();
  const started = useRef(false);
  const pending = items.filter((i) => i.status === "pending");
  const marking = items.some((i) => i.status === "marking");
  const pendingKey = pending.map((i) => i.questionId).join(",");

  useEffect(() => {
    if (!pending.length || started.current) return;
    started.current = true;
    (async () => {
      for (const item of pending) {
        await requestMarking(attemptId, item.questionId);
        router.refresh();
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pendingKey]);

  useEffect(() => {
    if (!marking || pending.length) return;
    let n = 0;
    const id = setInterval(() => {
      n++;
      router.refresh();
      if (n >= 24) clearInterval(id);
    }, 5000);
    return () => clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [marking]);

  if (!pending.length && !marking) return null;
  return (
    <p className="mt-4 flex items-center gap-2 rounded-xl bg-sky-50 px-4 py-3 text-sm font-medium text-sky-900" role="status">
      <Loader2 className="size-4 animate-spin" aria-hidden />
      <Sparkles className="size-4" aria-hidden />
      AI খাতা দেখছে… CQ উত্তর মূল্যায়ন হচ্ছে, একটু অপেক্ষা করো। পেজ বন্ধ করলেও মূল্যায়ন হারাবে না — ফিরে এলেই ফলাফল দেখতে পাবে।
    </p>
  );
}

export function AiRetryButton({
  attemptId, questionId, force = false, label = "আবার AI মূল্যায়ন চেষ্টা করো",
}: { attemptId: string; questionId: string; force?: boolean; label?: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  return (
    <Button
      type="button" variant="outline" size="sm" disabled={busy}
      onClick={async () => {
        setBusy(true);
        await requestMarking(attemptId, questionId, force);
        setBusy(false);
        router.refresh();
      }}
    >
      {busy ? <Loader2 className="animate-spin" /> : <RefreshCw />} {busy ? "AI খাতা দেখছে…" : label}
    </Button>
  );
}
