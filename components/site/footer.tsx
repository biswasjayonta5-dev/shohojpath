import Link from "next/link";
import { Crown, Facebook, Mail } from "lucide-react";
import { Logo } from "./logo";
import { SITE } from "@/lib/constants";

const COLUMNS: { title: string; links: { href: string; label: string; premium?: boolean }[] }[] = [
  {
    title: "পড়াশোনা",
    links: [
      { href: "/subjects", label: "বিষয়সমূহ" },
      { href: "/exams", label: "MCQ+CQ পরীক্ষা" },
      { href: "/materials", label: "PDF নোট ও বই" },
      { href: "/premium", label: "Premium PDF", premium: true },
      { href: "/notices", label: "নোটিশ বোর্ড" },
    ],
  },
  {
    title: "AI সহায়তা",
    links: [
      { href: "/mentor", label: "AI Mentor" },
      { href: "/planner", label: "AI Study Planner" },
      { href: "/exams", label: "AI CQ খাতা মূল্যায়ন" },
      { href: "/leaderboard", label: "লিডারবোর্ড" },
    ],
  },
  {
    title: "JayoVerse",
    links: [
      { href: "/instructors", label: "Instructor Panel" },
      { href: "/about", label: "আমাদের সম্পর্কে" },
      { href: "/privacy", label: "গোপনীয়তা নীতি" },
      { href: "/terms", label: "ব্যবহারের শর্তাবলি" },
    ],
  },
];

export function Footer() {
  return (
    <footer className="mt-auto bg-neutral-900 text-white">
      <div className="container grid gap-10 py-12 sm:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr_1fr]">
        <div>
          <Logo />
          <p className="mt-3 max-w-sm text-sm leading-relaxed text-white/70">
            {SITE.tagline} দশম শ্রেণির শিক্ষার্থীদের জন্য গোছানো নোট, MCQ+CQ পরীক্ষা,
            AI খাতা মূল্যায়ন আর স্মার্ট রুটিনের প্ল্যাটফর্ম।
          </p>
          <div className="mt-5 flex flex-wrap gap-2">
            <a
              href="https://facebook.com/jayoverse"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-2 rounded-xl bg-white/10 px-4 py-2.5 text-sm font-semibold transition hover:bg-brand"
            >
              <Facebook className="size-4" aria-hidden /> Facebook পেজ
            </a>
            <Link
              href="/premium"
              className="inline-flex items-center gap-2 rounded-xl bg-amber-400 px-4 py-2.5 text-sm font-bold text-amber-950 transition hover:bg-amber-300"
            >
              <Crown className="size-4" aria-hidden /> Premium PDF
            </Link>
          </div>
          {!SITE.email.endsWith(".example") && (
            <a className="mt-4 inline-flex items-center gap-2 text-sm text-white/70 hover:text-brand-light" href={`mailto:${SITE.email}`}>
              <Mail className="size-4" aria-hidden />{SITE.email}
            </a>
          )}
        </div>
        {COLUMNS.map((col) => (
          <nav key={col.title} aria-label={col.title}>
            <h2 className="mb-3 font-semibold text-white">{col.title}</h2>
            <ul className="space-y-2.5 text-sm text-white/70">
              {col.links.map((l) => (
                <li key={`${l.href}-${l.label}`}>
                  <Link
                    className={
                      l.premium
                        ? "inline-flex items-center gap-1.5 font-semibold text-amber-300 hover:text-amber-200"
                        : "hover:text-brand-light"
                    }
                    href={l.href}
                  >
                    {l.premium && <Crown className="size-3.5" aria-hidden />}
                    {l.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        ))}
      </div>
      {/* Extra bottom padding keeps content clear of the mobile bottom nav */}
      <div className="border-t border-white/10 py-4 pb-24 text-center text-xs text-white/50 lg:pb-4">
        © {new Date().getFullYear()} JayoVerse। সর্বস্বত্ব সংরক্ষিত।
        {" · "}
        <Link className="hover:text-brand-light" href="/privacy">গোপনীয়তা নীতি</Link>
        {" · "}
        <Link className="hover:text-brand-light" href="/terms">ব্যবহারের শর্তাবলি</Link>
      </div>
    </footer>
  );
}
