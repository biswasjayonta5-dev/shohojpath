import { Navbar } from "@/components/site/navbar";
import { Footer } from "@/components/site/footer";
import { InstallApp } from "@/components/site/install-app";

export default function SiteLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <Navbar />
      <main id="main" className="flex-1 pb-16 lg:pb-0">{children}</main>
      <Footer />
      <InstallApp />
    </>
  );
}
