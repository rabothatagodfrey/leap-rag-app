"use client";

import Link from "next/link";
import { useState } from "react";
import { AlertCircle, LoaderCircle } from "lucide-react";
import { authClient } from "@/lib/auth-client";
import { emailError } from "@/lib/validation";
import { CheckEmail } from "./check-email";

const inputClass =
  "w-full rounded-2xl border border-input bg-white px-4 py-3.5 text-[16px] outline-none transition-shadow placeholder:text-muted-foreground/70 focus:border-primary focus:ring-4 focus:ring-primary/15";

export function ForgotPasswordForm() {
  const [email, setEmail] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [sentTo, setSentTo] = useState<string | null>(null);

  async function request(address: string) {
    const { error } = await authClient.requestPasswordReset({ email: address, redirectTo: "/reset-password" });
    if (!error) return null;
    return error.status === 429 ? "Too many requests. Wait a few minutes and try again." : "We couldn't send the email. Try again in a moment.";
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    const problem = emailError(email);
    if (problem) return setError(problem);
    setSending(true);
    setError(null);
    const address = email.trim();
    const failed = await request(address);
    setSending(false);
    if (failed) return setError(failed);
    setEmail("");
    setSentTo(address);
  }

  if (sentTo) {
    return (
      <CheckEmail title="Check your email" email={sentTo} onResend={() => request(sentTo)}>
        If there&apos;s a Leap account for this email, we&apos;ve sent a link to choose a new password. It works for 1
        hour.
      </CheckEmail>
    );
  }

  return (
    <div className="w-full max-w-[420px] rounded-[32px] border border-border bg-white p-7 shadow-[0_30px_80px_-30px_rgba(27,29,36,0.22)] sm:p-9">
      <h1 className="text-3xl font-extrabold tracking-[-0.03em]">Forgot your password?</h1>
      <p className="mt-2 text-muted-foreground">Enter your email and we&apos;ll send you a link to choose a new one.</p>
      <form onSubmit={onSubmit} noValidate className="mt-7 space-y-4">
        <label className="block">
          <span className="mb-1.5 block text-sm font-semibold">Email</span>
          <input
            className={inputClass}
            type="email"
            inputMode="email"
            value={email}
            onChange={(e) => {
              setEmail(e.target.value);
              setError(null);
            }}
            autoComplete="email"
            placeholder="you@example.com"
            maxLength={254}
            aria-invalid={Boolean(error)}
          />
        </label>
        {error && (
          <p role="alert" className="flex items-start gap-2 rounded-2xl bg-coral/8 px-4 py-3 text-sm font-medium text-[#a3221d]">
            <AlertCircle className="mt-0.5 size-4 shrink-0" />
            {error}
          </p>
        )}
        <button
          type="submit"
          disabled={sending}
          className="flex w-full items-center justify-center gap-2 rounded-full bg-primary px-6 py-4 text-[17px] font-bold text-primary-foreground shadow-[0_12px_30px_-12px_var(--primary)] disabled:opacity-70"
        >
          {sending && <LoaderCircle className="size-4 animate-spin" />}
          Send me a link
        </button>
      </form>
      <p className="mt-6 text-center text-[15px] text-muted-foreground">
        Remembered it?{" "}
        <Link href="/sign-in" className="font-semibold text-primary hover:underline">
          Log in
        </Link>
      </p>
    </div>
  );
}
