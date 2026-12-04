"use client";
import { AlertTriangle, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function AdminError({ error, reset }: { error: Error; reset: () => void }) {
  return (
    <div className="mx-auto max-w-lg py-16 text-center">
      <AlertTriangle className="mx-auto size-10 text-amber-500" />
      <h1 className="mt-3 text-xl font-bold">পেজটি লোড করা যায়নি</h1>
      <p className="mt-1 text-sm text-ink-muted">{error.message?.includes("Supabase is not configured") ? "Supabase env ভেরিয়েবল সেট করা হয়নি।" : "আবার চেষ্টা করো।"}</p>
      <Button className="mt-4" onClick={reset}><RotateCcw /> আবার চেষ্টা</Button>
    </div>
  );
}
