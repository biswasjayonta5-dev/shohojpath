import "server-only";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { supabaseConfigured } from "@/lib/auth";

/** Supabase server client; throws a clear error if env vars are missing. */
export async function db() {
  await connection(); // always render per-request (user-specific data)
  if (!supabaseConfigured()) {
    throw new Error("Supabase is not configured. Set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY (see README).");
  }
  return createClient();
}

export function orNotFound<T>(v: T | null | undefined): T {
  if (v === null || v === undefined) notFound();
  return v;
}

/** Escape user text for PostgREST ilike patterns. */
export function likePattern(q: string) {
  return `%${q.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;
}
