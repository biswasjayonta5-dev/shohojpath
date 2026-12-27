import Link from "next/link";
import { cn } from "@/lib/utils";

export function LogoMark({ className }: { className?: string }) {
  return (
    // Served as a cached image; inlining the base64 logo repeated ~17 KB
    // in every page's HTML.
    // eslint-disable-next-line @next/next/no-img-element
    <img src="/api/app-icon/96" alt="" aria-hidden width={36} height={36} className={cn("size-9 rounded-[10px] object-cover", className)} />
  );
}

export function Logo({ href = "/", className }: { href?: string; className?: string }) {
  return (
    <Link href={href} className={cn("flex items-center gap-2.5", className)} aria-label="JayoVerse — হোম">
      <LogoMark />
      <span className="text-xl font-bold text-brand">JayoVerse</span>
    </Link>
  );
}
