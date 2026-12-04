import Link from "next/link";
import { Facebook, Mail, Youtube } from "lucide-react";
import { Logo } from "./logo";
import { SITE } from "@/lib/constants";

export function Footer() {
  return (
    <footer className="mt-auto border-t border-brand-100 bg-brand-soft">
      <div className="container grid gap-8 py-12 md:grid-cols-4">
        <div className="md:col-span-2">
          <Logo />
          <p className="mt-3 max-w-sm text-sm text-ink-muted">{SITE.tagline} দশম শ্রেণির শিক্ষার্থীদের জন্য গোছানো পড়াশোনা, অনুশীলন ও অনলাইন পরীক্ষার প্ল্যাটফর্ম।</p>
        </div>
        <div>
          <h2 className="mb-3 font-semibold text-ink">দ্রুত লিংক</h2>
          <ul className="space-y-2 text-sm text-ink-muted">
            <li><Link className="hover:text-brand" href="/subjects">বিষয়সমূহ</Link></li>
            <li><Link className="hover:text-brand" href="/exams">পরীক্ষা</Link></li>
            <li><Link className="hover:text-brand" href="/notices">নোটিশ</Link></li>
            <li><Link className="hover:text-brand" href="/about">আমাদের সম্পর্কে</Link></li>
          </ul>
        </div>
        <div>
          <h2 className="mb-3 font-semibold text-ink">যোগাযোগ</h2>
          <ul className="space-y-2 text-sm text-ink-muted">
            <li><a className="inline-flex items-center gap-2 hover:text-brand" href={`mailto:${SITE.email}`}><Mail className="size-4" />{SITE.email}</a></li>
            <li><Link className="hover:text-brand" href="/privacy">গোপনীয়তা নীতি</Link></li>
            <li><Link className="hover:text-brand" href="/terms">ব্যবহারের শর্তাবলি</Link></li>
          </ul>
          <div className="mt-4 flex gap-2">
            {/* Replace href values with your real pages before launch. */}
            <a href="https://facebook.com" target="_blank" rel="noopener noreferrer" aria-label="Facebook" className="rounded-lg bg-white p-2 text-brand hover:bg-brand-100"><Facebook className="size-4" /></a>
            <a href="https://youtube.com" target="_blank" rel="noopener noreferrer" aria-label="YouTube" className="rounded-lg bg-white p-2 text-brand hover:bg-brand-100"><Youtube className="size-4" /></a>
          </div>
        </div>
      </div>
      <div className="border-t border-brand-100 py-4 text-center text-xs text-ink-soft">© {new Date().getFullYear()} সহজপাঠ (ShohojPath)। সর্বস্বত্ব সংরক্ষিত।</div>
    </footer>
  );
}
