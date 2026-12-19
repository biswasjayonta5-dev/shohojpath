"use client";
import { useEffect, useState } from "react";
import { Download, X } from "lucide-react";

export function InstallApp() {
  const [prompt, setPrompt] = useState<any>(null);
  const [hidden, setHidden] = useState(false);
  useEffect(() => {
    const on = (e: any) => { e.preventDefault(); setPrompt(e); };
    window.addEventListener("beforeinstallprompt", on);
    return () => window.removeEventListener("beforeinstallprompt", on);
  }, []);
  if (!prompt || hidden) return null;
  return (
    <div className="fixed inset-x-3 bottom-20 z-50 flex items-center gap-3 rounded-2xl bg-brand p-4 text-white shadow-xl md:left-auto md:right-6 md:bottom-6 md:max-w-sm">
      <div className="flex-1">
        <p className="font-bold">ShohojPath অ্যাপ ইনস্টল করো</p>
        <p className="text-sm text-white/85">হোম স্ক্রিন থেকে এক ট্যাপে পড়া শুরু করো।</p>
      </div>
      <button onClick={async () => { prompt.prompt(); await prompt.userChoice; setPrompt(null); }} className="flex items-center gap-1 rounded-xl bg-white px-3 py-2 font-semibold text-brand">
        <Download className="size-4" /> ইনস্টল
      </button>
      <button onClick={() => setHidden(true)} aria-label="বন্ধ করো" className="p-1 text-white/80"><X className="size-5" /></button>
    </div>
  );
}
