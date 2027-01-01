"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { BarChart3, BookOpen, BrainCircuit, ChevronDown, ClipboardCheck, Crown, FileUp, Home, LayoutDashboard, LogOut, Menu, Search, Settings, Trophy, User, X } from "lucide-react";
import { Logo } from "./logo";
import { Button, buttonVariants } from "@/components/ui/button";
import { signOutAction } from "@/lib/actions/auth";
import { cn } from "@/lib/utils";

const LINKS: { href: string; label: string; premium?: boolean }[] = [
  { href: "/", label: "হোম" },
  { href: "/subjects", label: "বিষয়সমূহ" },
  { href: "/exams", label: "পরীক্ষা" },
  { href: "/planner", label: "Study Planner" },
  { href: "/mentor", label: "AI Mentor" },
  { href: "/materials", label: "PDF নোট" },
  { href: "/premium", label: "Premium", premium: true },
  { href: "/notices", label: "নোটিশ" },
];

export function NavbarClient({ user }: { user: { name: string; role: string } | null }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [menu, setMenu] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => { setOpen(false); setMenu(false); }, [pathname]);
  useEffect(() => {
    const onClick = (e: MouseEvent) => { if (menuRef.current && !menuRef.current.contains(e.target as Node)) setMenu(false); };
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") { setMenu(false); setOpen(false); } };
    document.addEventListener("mousedown", onClick);
    document.addEventListener("keydown", onKey);
    return () => { document.removeEventListener("mousedown", onClick); document.removeEventListener("keydown", onKey); };
  }, []);

  const isActive = (href: string) => (href === "/" ? pathname === "/" : pathname.startsWith(href));
  const staff = user?.role === "admin" || user?.role === "teacher";

  return (
    <header className="sticky top-0 z-50 border-b border-brand-100 bg-white/95 shadow-[0_1px_12px_rgba(23,107,69,0.06)] backdrop-blur">
      <nav className="container flex h-16 items-center justify-between gap-4" aria-label="প্রধান নেভিগেশন">
        <Logo />
        <ul className="hidden items-center gap-1 lg:flex">
          {LINKS.map((l) => (
            <li key={l.href}>
              <Link href={l.href} aria-current={isActive(l.href) ? "page" : undefined}
                className={cn("inline-flex items-center gap-1.5 rounded-full px-3 py-2 text-sm font-medium transition-colors",
                  l.premium
                    ? "bg-amber-400 font-bold text-amber-950 hover:bg-amber-300"
                    : cn("hover:bg-brand-soft hover:text-brand", isActive(l.href) ? "bg-brand-soft font-semibold text-brand" : "text-ink-muted"))}>
                {l.premium && <Crown className="size-4" aria-hidden />}{l.label}
              </Link>
            </li>
          ))}
        </ul>
        <div className="flex items-center gap-2">
          <Link href="/search" className={buttonVariants({ variant: "ghost", size: "icon" })} aria-label="খুঁজুন"><Search /></Link>
          {user ? (
            <div className="relative" ref={menuRef}>
              <Button variant="outline" onClick={() => setMenu((m) => !m)} aria-expanded={menu} aria-haspopup="menu" className="max-w-44">
                <User /><span className="hidden truncate sm:inline">{user.name}</span><ChevronDown />
              </Button>
              {menu && (
                <div role="menu" className="absolute right-0 mt-2 w-56 overflow-hidden rounded-xl border border-brand-100 bg-white py-1 shadow-lift">
                  <MenuLink href="/dashboard" icon={LayoutDashboard}>ড্যাশবোর্ড</MenuLink>
                  <MenuLink href="/planner" icon={BrainCircuit}>AI Study Planner</MenuLink>
                  <MenuLink href="/results" icon={BarChart3}>আমার ফলাফল</MenuLink>
                  <MenuLink href="/premium" icon={Crown}>Premium PDF</MenuLink>
                  <MenuLink href="/leaderboard" icon={Trophy}>লিডারবোর্ড</MenuLink>
                  <MenuLink href="/profile" icon={User}>প্রোফাইল</MenuLink>
                  {staff && <MenuLink href="/admin" icon={Settings}>অ্যাডমিন প্যানেল</MenuLink>}
                  {user.role === "admin" && <MenuLink href="/admin/upload" icon={FileUp}>PDF ও Exam আপলোড</MenuLink>}
                  <form action={signOutAction} className="border-t border-brand-100">
                    <button type="submit" role="menuitem" className="flex w-full items-center gap-2 px-4 py-2.5 text-sm text-red-600 hover:bg-red-50">
                      <LogOut className="size-4" /> লগআউট
                    </button>
                  </form>
                </div>
              )}
            </div>
          ) : (
            <div className="hidden items-center gap-2 sm:flex">
              <Link href="/login" className={buttonVariants({ variant: "ghost" })}>লগইন</Link>
              <Link href="/register" className={buttonVariants()}>রেজিস্ট্রেশন</Link>
            </div>
          )}
          <Button variant="ghost" size="icon" className="lg:hidden" onClick={() => setOpen((o) => !o)} aria-expanded={open} aria-controls="mobile-nav" aria-label="মেনু">
            {open ? <X /> : <Menu />}
          </Button>
        </div>
      </nav>
      {/* Mobile top quick links: PDF, Premium PDF, Login */}
      <div className="border-t border-brand-50 bg-white lg:hidden">
        <ul className="container grid grid-cols-3 gap-2 py-2" aria-label="দ্রুত লিংক">
          <li>
            <Link href="/materials" aria-current={isActive("/materials") ? "page" : undefined}
              className={cn("flex items-center justify-center gap-1.5 rounded-full px-2 py-2 text-sm font-semibold",
                isActive("/materials") ? "bg-brand text-white" : "bg-brand-soft text-brand")}>
              <BookOpen className="size-4 shrink-0" aria-hidden />PDF
            </Link>
          </li>
          <li>
            <Link href="/premium" aria-current={isActive("/premium") ? "page" : undefined}
              className="flex items-center justify-center gap-1.5 rounded-full bg-amber-400 px-2 py-2 text-sm font-bold text-amber-950">
              <Crown className="size-4 shrink-0" aria-hidden />Premium PDF
            </Link>
          </li>
          <li>
            {user ? (
              <Link href="/dashboard" className="flex items-center justify-center gap-1.5 rounded-full bg-brand px-2 py-2 text-sm font-semibold text-white">
                <LayoutDashboard className="size-4 shrink-0" aria-hidden />ড্যাশবোর্ড
              </Link>
            ) : (
              <Link href="/login" className="flex items-center justify-center gap-1.5 rounded-full bg-brand px-2 py-2 text-sm font-semibold text-white">
                <User className="size-4 shrink-0" aria-hidden />লগইন
              </Link>
            )}
          </li>
        </ul>
      </div>
      {open && (
        <div id="mobile-nav" className="border-t border-brand-100 bg-white lg:hidden">
          <ul className="container flex flex-col py-2">
            {LINKS.map((l) => (
              <li key={l.href}>
                <Link href={l.href} className={cn("flex items-center gap-2 rounded-lg px-3 py-3 font-medium",
                  l.premium ? "bg-amber-50 font-bold text-amber-800" : isActive(l.href) ? "bg-brand-soft text-brand" : "text-ink")}>
                  {l.premium && <Crown className="size-4" aria-hidden />}{l.label}
                  {l.premium && <span className="ml-auto rounded-full bg-amber-400 px-2 py-0.5 text-[11px] font-bold text-amber-950">PDF বই</span>}
                </Link>
              </li>
            ))}
            {!user && (
              <li className="mt-2 grid grid-cols-2 gap-2 border-t border-brand-100 pt-3">
                <Link href="/login" className={buttonVariants({ variant: "outline" })}>লগইন</Link>
                <Link href="/register" className={buttonVariants()}>রেজিস্ট্রেশন</Link>
              </li>
            )}
          </ul>
        </div>
      )}
      {/* Mobile bottom navigation */}
      <nav aria-label="মোবাইল নেভিগেশন" className="fixed inset-x-0 bottom-0 z-50 border-t border-brand-100 bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden">
        <ul className="grid grid-cols-5">
          {[
            { href: "/", label: "হোম", icon: Home },
            { href: "/subjects", label: "বিষয়", icon: BookOpen },
            { href: "/exams", label: "পরীক্ষা", icon: ClipboardCheck },
            { href: "/premium", label: "Premium", icon: Crown },
            { href: "/planner", label: "Planner", icon: BrainCircuit },
          ].map((l) => (
            <li key={l.href}>
              <Link href={l.href} aria-current={isActive(l.href) ? "page" : undefined}
                className={cn("flex flex-col items-center gap-0.5 py-2.5 text-xs font-medium",
                  l.href === "/premium" ? "font-bold text-amber-700" : isActive(l.href) ? "text-brand" : "text-ink-muted")}>
                <l.icon className="size-5" aria-hidden />{l.label}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
    </header>
  );
}

function MenuLink({ href, icon: Icon, children }: { href: string; icon: typeof User; children: React.ReactNode }) {
  return (
    <Link href={href} role="menuitem" className="flex items-center gap-2 px-4 py-2.5 text-sm text-ink hover:bg-brand-soft hover:text-brand">
      <Icon className="size-4" /> {children}
    </Link>
  );
}
