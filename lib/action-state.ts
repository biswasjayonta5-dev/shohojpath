export type ActionState = { error?: string; success?: string; fieldErrors?: Record<string, string>; ts?: number } | null;

export const fail = (error: string, fieldErrors?: Record<string, string>): ActionState => ({ error, fieldErrors, ts: Date.now() });
export const done = (success: string): ActionState => ({ success, ts: Date.now() });

export function zodFieldErrors(issues: { path: (string | number)[]; message: string }[]) {
  const out: Record<string, string> = {};
  for (const i of issues) {
    const k = String(i.path[0] ?? "form");
    if (!out[k]) out[k] = i.message;
  }
  return out;
}
