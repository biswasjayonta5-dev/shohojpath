export default function Loading() {
  return (
    <div className="container py-10" aria-busy="true" aria-live="polite">
      <span className="sr-only">লোড হচ্ছে…</span>
      <div className="h-8 w-64 animate-pulse rounded-lg bg-brand-100" />
      <div className="mt-3 h-4 w-96 max-w-full animate-pulse rounded bg-brand-soft" />
      <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 6 }).map((_, i) => <div key={i} className="h-32 animate-pulse rounded-2xl bg-brand-soft" />)}
      </div>
    </div>
  );
}
