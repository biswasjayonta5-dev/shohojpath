"use client";
import { useEffect } from "react";
import { AlertTriangle, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function SiteError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => { console.error(error); }, [error]);
  const notConfigured = error.message?.includes("Supabase is not configured");
  return (
    <div className="container flex max-w-lg flex-col items-center py-20 text-center">
      <AlertTriangle className="size-12 text-amber-500" />
      <h1 className="mt-4 text-2xl font-bold">কিছু একটা সমস্যা হয়েছে</h1>
      <p className="mt-2 text-ink-muted">{notConfigured ? "সার্ভার এখনো কনফিগার করা হয়নি (Supabase env ভেরিয়েবল নেই)। README দেখো।" : "পেজটি লোড করা যায়নি। ইন্টারনেট সংযোগ দেখে আবার চেষ্টা করো।"}</p>
      <Button className="mt-6" onClick={reset}><RotateCcw /> আবার চেষ্টা করো</Button>
    </div>
  );
}
