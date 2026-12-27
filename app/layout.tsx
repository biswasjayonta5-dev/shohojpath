import type { Metadata, Viewport } from "next";
import "@fontsource/hind-siliguri/400.css";
import "@fontsource/hind-siliguri/500.css";
import "@fontsource/hind-siliguri/600.css";
import "@fontsource/hind-siliguri/700.css";
import "./globals.css";
import { Toaster } from "sonner";
import { SITE } from "@/lib/constants";
import { siteUrl } from "@/lib/utils";
import { Analytics } from "@vercel/analytics/next";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl()),
  title: { default: `${SITE.name} — SSC প্রস্তুতির অনলাইন প্ল্যাটফর্ম`, template: `%s | ${SITE.name}` },
  description: "দশম শ্রেণি ও SSC পরীক্ষার্থীদের জন্য বিষয়ভিত্তিক নোট, অনুশীলন ও অনলাইন পরীক্ষা। শেখা হোক সহজ, প্রস্তুতি হোক সম্পূর্ণ।",
  icons: { icon: "/icon.svg", apple: "/api/app-icon/192" },
  manifest: "/manifest.webmanifest",
  appleWebApp: { capable: true, title: "JayoVerse", statusBarStyle: "default" },
  openGraph: { siteName: SITE.name, locale: "bn_BD", type: "website" },
};

export const viewport: Viewport = { themeColor: "#176B45", width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="bn">
      <body className="flex min-h-screen flex-col">
        <script dangerouslySetInnerHTML={{ __html: "if('serviceWorker' in navigator){window.addEventListener('load',function(){navigator.serviceWorker.register('/sw.js')})}" }} />
        <a href="#main" className="skip-link">মূল কনটেন্টে যাও</a>
        {children}
        <Toaster position="top-center" richColors closeButton toastOptions={{ style: { fontFamily: '"Hind Siliguri", sans-serif' } }} />
        <Analytics />
      </body>
    </html>
  );
}
