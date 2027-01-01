"use client";
import Link from "next/link";
import { useActionState, useState } from "react";
import { CheckCircle2, Eye, EyeOff, Loader2 } from "lucide-react";
import { Input, Label } from "@/components/ui/form";
import { Button } from "@/components/ui/button";
import { loginAction, registerAction, forgotPasswordAction, resetPasswordAction } from "@/lib/actions/auth";
import type { ActionState } from "@/lib/action-state";

function Err({ state, name }: { state: ActionState; name: string }) {
  const e = state?.fieldErrors?.[name];
  return e ? <p id={`${name}-error`} className="mt-1 text-xs font-medium text-red-600" role="alert">{e}</p> : null;
}

function FormAlert({ state }: { state: ActionState }) {
  if (!state?.error) return null;
  return <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700" role="alert">{state.error}</div>;
}

function PasswordInput({ id, name, autoComplete, state, minLength = 8 }: { id: string; name: string; autoComplete: string; state: ActionState; minLength?: number }) {
  const [show, setShow] = useState(false);
  return (
    <div className="relative">
      <Input id={id} name={name} type={show ? "text" : "password"} autoComplete={autoComplete} required minLength={minLength} maxLength={72}
        aria-invalid={Boolean(state?.fieldErrors?.[name])} aria-describedby={`${name}-error`} className="pr-10" />
      <button type="button" onClick={() => setShow((s) => !s)} className="absolute inset-y-0 right-0 flex w-10 items-center justify-center text-ink-soft hover:text-brand" aria-label={show ? "পাসওয়ার্ড লুকাও" : "পাসওয়ার্ড দেখাও"}>
        {show ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
      </button>
    </div>
  );
}

function Submit({ pending, children }: { pending: boolean; children: React.ReactNode }) {
  return <Button type="submit" size="lg" className="w-full" disabled={pending} aria-busy={pending}>{pending && <Loader2 className="animate-spin" />}{children}</Button>;
}

export function LoginForm({ next }: { next?: string }) {
  const [state, action, pending] = useActionState(loginAction, null);
  return (
    <form action={action} className="space-y-4" noValidate>
      <FormAlert state={state} />
      <input type="hidden" name="next" value={next ?? ""} />
      <div>
        <Label htmlFor="identifier">ইমেইল বা মোবাইল নম্বর</Label>
        <Input id="identifier" name="identifier" autoComplete="username" required placeholder="you@example.com বা 01XXXXXXXXX" aria-invalid={Boolean(state?.fieldErrors?.identifier)} aria-describedby="identifier-error" />
        <Err state={state} name="identifier" />
      </div>
      <div>
        <Label htmlFor="password">পাসওয়ার্ড</Label>
        <PasswordInput id="password" name="password" autoComplete="current-password" state={state} minLength={1} />
        <p className="mt-1 text-xs text-ink-soft">শিক্ষার্থীদের জন্য যেকোনো পাসওয়ার্ডেই লগইন হবে — মনে রাখার ঝামেলা নেই। নতুন ইমেইল হলে অ্যাকাউন্ট নিজে নিজেই তৈরি হয়ে যাবে।</p>
        <Err state={state} name="password" />
      </div>
      <Submit pending={pending}>লগইন</Submit>
    </form>
  );
}

export function RegisterForm() {
  const [state, action, pending] = useActionState(registerAction, null);
  if (state?.success) {
    return (
      <div className="rounded-2xl bg-brand-soft p-6 text-center" role="status">
        <CheckCircle2 className="mx-auto size-10 text-brand" />
        <p className="mt-3 font-semibold">{state.success}</p>
        <Link href="/login" className="mt-4 inline-block text-sm font-semibold text-brand hover:underline">লগইন পেজে যাও</Link>
      </div>
    );
  }
  const f = (name: string, label: string, props: React.InputHTMLAttributes<HTMLInputElement>) => (
    <div>
      <Label htmlFor={name}>{label}</Label>
      <Input id={name} name={name} required aria-invalid={Boolean(state?.fieldErrors?.[name])} aria-describedby={`${name}-error`} {...props} />
      <Err state={state} name={name} />
    </div>
  );
  return (
    <form action={action} className="space-y-4" noValidate>
      <FormAlert state={state} />
      {f("full_name", "পূর্ণ নাম", { autoComplete: "name", maxLength: 120, placeholder: "তোমার পূর্ণ নাম" })}
      <div className="grid gap-4 sm:grid-cols-2">
        {f("email", "ইমেইল", { type: "email", autoComplete: "email", placeholder: "you@example.com" })}
        {f("phone", "মোবাইল নম্বর (ঐচ্ছিক)", { type: "tel", autoComplete: "tel", inputMode: "numeric", placeholder: "01XXXXXXXXX", maxLength: 14, required: false })}
      </div>
      {f("school_name", "স্কুলের নাম (ঐচ্ছিক)", { maxLength: 160, placeholder: "তোমার স্কুলের নাম", required: false })}
      <div className="grid gap-4 sm:grid-cols-2">
        <div><Label htmlFor="password">পাসওয়ার্ড (যেকোনো)</Label><PasswordInput id="password" name="password" autoComplete="new-password" state={state} minLength={1} /><Err state={state} name="password" /></div>
        <div><Label htmlFor="confirm">পাসওয়ার্ড নিশ্চিত করো</Label><PasswordInput id="confirm" name="confirm" autoComplete="new-password" state={state} minLength={1} /><Err state={state} name="confirm" /></div>
      </div>
      <p className="text-xs text-ink-soft">যেকোনো পাসওয়ার্ড দিলেই হবে, ইমেইল যাচাইয়ের ঝামেলা নেই—রেজিস্ট্রেশন করলেই সরাসরি লগইন হয়ে যাবে। পরেও যেকোনো পাসওয়ার্ডে লগইন করা যাবে। রেজিস্ট্রেশন করে তুমি আমাদের <Link href="/terms" className="text-brand underline">শর্তাবলি</Link> ও <Link href="/privacy" className="text-brand underline">গোপনীয়তা নীতি</Link> মেনে নিচ্ছ।</p>
      <Submit pending={pending}>অ্যাকাউন্ট তৈরি করো</Submit>
    </form>
  );
}

export function ForgotForm() {
  const [state, action, pending] = useActionState(forgotPasswordAction, null);
  if (state?.success) return <div className="rounded-2xl bg-brand-soft p-6 text-center" role="status"><CheckCircle2 className="mx-auto size-10 text-brand" /><p className="mt-3">{state.success}</p></div>;
  return (
    <form action={action} className="space-y-4" noValidate>
      <FormAlert state={state} />
      <div><Label htmlFor="email">ইমেইল</Label><Input id="email" name="email" type="email" autoComplete="email" required aria-describedby="email-error" /><Err state={state} name="email" /></div>
      <Submit pending={pending}>রিসেট লিংক পাঠাও</Submit>
    </form>
  );
}

export function ResetForm() {
  const [state, action, pending] = useActionState(resetPasswordAction, null);
  return (
    <form action={action} className="space-y-4" noValidate>
      <FormAlert state={state} />
      <div><Label htmlFor="password">নতুন পাসওয়ার্ড</Label><PasswordInput id="password" name="password" autoComplete="new-password" state={state} /><Err state={state} name="password" /></div>
      <div><Label htmlFor="confirm">পাসওয়ার্ড নিশ্চিত করো</Label><PasswordInput id="confirm" name="confirm" autoComplete="new-password" state={state} /><Err state={state} name="confirm" /></div>
      <Submit pending={pending}>পাসওয়ার্ড পরিবর্তন করো</Submit>
    </form>
  );
}
