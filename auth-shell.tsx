import { LogoMark } from "@/components/site/logo";

export function AuthShell({ title, subtitle, children, footer }: { title: string; subtitle?: string; children: React.ReactNode; footer?: React.ReactNode }) {
  return (
    <div className="flex min-h-[calc(100vh-4rem)] items-start justify-center bg-brand-soft px-4 py-10 sm:items-center">
      <div className="w-full max-w-lg rounded-3xl border border-brand-100 bg-white p-6 shadow-lift sm:p-8">
        <div className="mb-6 text-center">
          <LogoMark className="mx-auto size-12" />
          <h1 className="mt-4 text-2xl font-bold">{title}</h1>
          {subtitle && <p className="mt-1 text-sm text-ink-muted">{subtitle}</p>}
        </div>
        {children}
        {footer && <div className="mt-6 text-center text-sm text-ink-muted">{footer}</div>}
      </div>
    </div>
  );
}
