import Link from "next/link";
import { cn } from "@/lib/utils";
import { LOGO_DATA_URI } from "@/lib/logo-data";

export function LogoMark({ className }: { className?: string }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={LOGO_DATA_URI} alt="" aria-hidden className={cn("size-9 rounded-[10px] object-cover", className)} />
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
