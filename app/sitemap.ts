import type { MetadataRoute } from "next";
import { createClient } from "@supabase/supabase-js";
import { siteUrl } from "@/lib/utils";

export const revalidate = 3600;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = siteUrl();
  const pages: MetadataRoute.Sitemap = ["", "/subjects", "/exams", "/planner", "/premium", "/materials", "/notices", "/about", "/privacy", "/terms"].map((p) => ({ url: `${base}${p}` }));
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return pages;
  try {
    const sb = createClient(url, key, { auth: { persistSession: false } });
    const { data: subjects } = await sb.from("subjects").select("slug, updated_at, chapters(chapter_number, updated_at, is_published)").eq("is_published", true);
    for (const s of (subjects ?? []) as any[]) {
      pages.push({ url: `${base}/subjects/${s.slug}`, lastModified: s.updated_at });
      for (const c of s.chapters ?? []) if (c.is_published) pages.push({ url: `${base}/subjects/${s.slug}/${c.chapter_number}`, lastModified: c.updated_at });
    }
  } catch { /* fall back to static pages */ }
  return pages;
}
