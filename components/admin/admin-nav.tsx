"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { BarChart3, BookOpen, ClipboardCheck, ClipboardList, FileText, FileUp, Home, LayoutDashboard, Megaphone, Menu, PenSquare, Settings, Users, Wallet, X } from "lucide-react";
import { Logo } from "@/components/site/logo";
import { cn } from "@/lib/utils";

const ITEMS = [
  { href: "/admin", label: "ওভারভিউ", icon: LayoutDashboard },
  { href: "/admin/upload", label: "PDF ও Exam আপলোড", icon: FileUp, adminOnly: true },
  { href: "/admin/subjects", label: "বিষয় ও অধ্যায়", icon: BookOpen },
  { href: "/admin/materials", label: "নোট ও PDF", icon: FileText },
  { href: "/admin/questions", label: "প্রশ্ন ব্যাংক", icon: ClipboardList },
  { href: "/admin/exams", label: "পরীক্ষা", icon: ClipboardCheck },
  { href: "/admin/reviews", label: "CQ উত্তর মূল্যায়ন", icon: PenSquare },
  { href: "/admin/reports", label: "পারফরম্যান্স রিপোর্ট", icon: BarChart3 },
  { href: "/admin/announcements", label: "নোটিশ", icon: Megaphone },
  { href: "/admin/students", label: "শিক্ষার্থী ও ভূমিকা", icon: Users, adminOnly: true },
  { href: "/admin/payments", label: "Premium পেমেন্ট", icon: Wallet, adminOnly: true },
  { href: "/admin/settings", label: "সেটিংস", icon: Settings, adminOnly: true },
];

export function AdminNav({ role, name, pendingReviews, pendingPayments = 0 }: { role: "admin" | "teacher"; name: string; pendingReviews: number; pendingPayments?: number }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  useEffect(() => setOpen(false), [pathname]);
  const items = ITEMS.filter((i) => !i.adminOnly || role === "admin");
  const active = (href: string) => (href === "/admin" ? pathname === "/admin" : pathname.startsWith(href));

  const nav = (
    <nav aria-label="অ্যাডমিন নেভিগেশন" className="flex flex-col gap-1">
      {items.map((i) => (
        <Link key={i.href} href={i.href} aria-current={active(i.href) ? "page" : undefined}
          className={cn("flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors", active(i.href) ? "bg-brand text-white" : "text-ink-muted hover:bg-brand-soft hover:text-brand")}>
          <i.icon className="size-4" aria-hidden /> <span className="flex-1">{i.label}</span>
          {i.href === "/admin/reviews" && pendingReviews > 0 && <span className={cn("rounded-full px-2 text-xs", active(i.href) ? "bg-white text-brand" : "bg-amber-100 text-amber-700")}>{pendingReviews}</span>}
          {i.href === "/admin/payments" && pendingPayments > 0 && <span className={cn("rounded-full px-2 text-xs", active(i.href) ? "bg-white text-brand" : "bg-amber-100 text-amber-700")}>{pendingPayments}</span>}
        </Link>
      ))}
      <Link href="/" className="mt-4 flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm text-ink-muted hover:bg-brand-soft"><Home className="size-4" /> ওয়েবসাইটে ফিরে যাও</Link>
    </nav>
  );

  return (
    <>
      <header className="sticky top-0 z-40 flex h-14 items-center justify-between border-b border-brand-100 bg-white px-4 lg:hidden">
        <Logo href="/admin" />
        <button onClick={() => setOpen((o) => !o)} className="rounded-lg p-2 hover:bg-brand-soft" aria-label="মেনু" aria-expanded={open}>{open ? <X /> : <Menu />}</button>
      </header>
      {open && <div className="border-b border-brand-100 bg-white p-4 lg:hidden">{nav}</div>}
      <aside className="sticky top-0 hidden h-screen w-64 shrink-0 flex-col border-r border-brand-100 bg-white p-4 lg:flex">
        <Logo href="/admin" />
        <div className="mb-4 mt-5 rounded-xl bg-brand-soft p-3 text-sm"><p className="truncate font-semibold">{name}</p><p className="text-xs text-ink-soft">{role === "admin" ? "অ্যাডমিন" : "শিক্ষক"}</p></div>
        <div className="flex-1 overflow-y-auto">{nav}</div>
      </aside>
    </>
  );
}
