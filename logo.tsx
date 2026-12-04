import Link from "next/link";
import { cn } from "@/lib/utils";

export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 40 40" className={cn("size-9", className)} aria-hidden>
      <rect width="40" height="40" rx="11" fill="#176B45" />
      <path d="M10 13.5c3.5-1.6 7-1.6 10 .6 3-2.2 6.5-2.2 10-.6v14c-3.5-1.6-7-1.6-10 .6-3-2.2-6.5-2.2-10-.6z" fill="#fff" />
      <path d="M20 14.1v14.6" stroke="#36A269" strokeWidth="2" />
      <circle cx="29" cy="11" r="3.2" fill="#36A269" stroke="#fff" strokeWidth="1.4" />
    </svg>
  );
}

export function Logo({ href = "/", className }: { href?: string; className?: string }) {
  return (
    <Link href={href} className={cn("flex items-center gap-2.5", className)} aria-label="সহজপাঠ — হোম">
      <LogoMark />
      <span className="flex flex-col leading-none">
        <span className="text-xl font-bold text-brand">সহজপাঠ</span>
        <span className="text-[10px] font-medium tracking-wider text-ink-soft">SHOHOJPATH</span>
      </span>
    </Link>
  );
}
