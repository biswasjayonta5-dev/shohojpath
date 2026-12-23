import Link from "next/link";
import { Mail } from "lucide-react";
import { Logo } from "./logo";
import { SITE } from "@/lib/constants";

export function Footer() {
  return (
    <footer className="mt-auto bg-neutral-900 text-white">
      <div className="container grid gap-8 py-12 md:grid-cols-4">
        <div className="md:col-span-2">
          <Logo />
          <p className="mt-3 max-w-sm text-sm text-white/70">{SITE.tagline} দশম শ্রেণির শিক্ষার্থীদের জন্য গোছানো পড়াশোনা, অনুশীলন ও অনলাইন পরীক্ষার প্ল্যাটফর্ম।</p>
        </div>
        <div>
          <h2 className="mb-3 font-semibold text-white">দ্রুত লিংক</h2>
          <ul className="space-y-2 text-sm text-white/70">
            <li><Link className="hover:text-brand-light" href="/subjects">বিষয়সমূহ</Link></li>
            <li><Link className="hover:text-brand-light" href="/exams">পরীক্ষা</Link></li>
            <li><Link className="hover:text-brand-light" href="/planner">AI Study Planner</Link></li>
            <li><Link className="hover:text-brand-light" href="/notices">নোটিশ</Link></li>
            <li><Link className="hover:text-brand-light" href="/instructors">Instructor Panel</Link></li>
            <li><Link className="hover:text-brand-light" href="/about">আমাদের সম্পর্কে</Link></li>
          </ul>
        </div>
        <div>
          <h2 className="mb-3 font-semibold text-white">যোগাযোগ</h2>
          <ul className="space-y-2 text-sm text-white/70">
            {!SITE.email.endsWith(".example") && <li><a className="inline-flex items-center gap-2 hover:text-brand-light" href={`mailto:${SITE.email}`}><Mail className="size-4" />{SITE.email}</a></li>}
            <li><Link className="hover:text-brand-light" href="/privacy">গোপনীয়তা নীতি</Link></li>
            <li><Link className="hover:text-brand-light" href="/terms">ব্যবহারের শর্তাবলি</Link></li>
          </ul>
        </div>
      </div>
      <div className="border-t border-white/10 py-4 text-center text-xs text-white/50">© {new Date().getFullYear()} JayoVerse। সর্বস্বত্ব সংরক্ষিত।</div>
    </footer>
  );
}
