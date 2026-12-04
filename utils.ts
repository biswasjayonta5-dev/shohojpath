import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

const bnNumber = new Intl.NumberFormat("bn-BD", { maximumFractionDigits: 2 });
export function bn(n: number | string | null | undefined) {
  if (n === null || n === undefined || n === "") return "—";
  const v = typeof n === "string" ? Number(n) : n;
  return Number.isFinite(v) ? bnNumber.format(v) : String(n);
}

const TZ = "Asia/Dhaka";
export function formatDate(d: string | Date | null | undefined, withTime = false) {
  if (!d) return "—";
  return new Intl.DateTimeFormat("bn-BD", {
    timeZone: TZ,
    day: "numeric",
    month: "long",
    year: "numeric",
    ...(withTime ? { hour: "numeric", minute: "2-digit" } : {}),
  }).format(new Date(d));
}

export function formatDuration(seconds: number | null | undefined) {
  if (seconds === null || seconds === undefined) return "—";
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return m > 0 ? `${bn(m)} মিনিট ${bn(s)} সেকেন্ড` : `${bn(s)} সেকেন্ড`;
}

export function formatBytes(bytes: number) {
  if (bytes < 1024 * 1024) return `${bn(Math.round(bytes / 1024))} KB`;
  return `${bn(Math.round((bytes / 1024 / 1024) * 10) / 10)} MB`;
}

/** Datetime-local value (interpreted as Bangladesh time, UTC+6, no DST) → ISO string. */
export function dhakaLocalToIso(v: string | null | undefined) {
  if (!v) return null;
  const d = new Date(`${v}:00+06:00`);
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
}

/** ISO → datetime-local value in Bangladesh time. */
export function isoToDhakaLocal(iso: string | null | undefined) {
  if (!iso) return "";
  const d = new Date(new Date(iso).getTime() + 6 * 3600 * 1000);
  return d.toISOString().slice(0, 16);
}

export function slugify(s: string) {
  return s.toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
}

export function siteUrl() {
  return (process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000").replace(/\/$/, "");
}

/** Only allow same-site relative redirects. */
export function safeNext(next: string | null | undefined, fallback = "/dashboard") {
  if (!next || !next.startsWith("/") || next.startsWith("//") || next.startsWith("/\\")) return fallback;
  return next;
}
