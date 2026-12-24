"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { AlertCircle, CheckCircle2, Eye, EyeOff, LoaderCircle } from "lucide-react";
import { authClient } from "@/lib/auth-client";
import { PasswordChecklist, isStrongPassword } from "./password-checklist";

const card =
  "w-full max-w-[420px] rounded-[32px] border border-border bg-white p-7 shadow-[0_30px_80px_-30px_rgba(27,29,36,0.22)] sm:p-9";

function LinkProblem() {
  return (
    <div className={card}>
      <h1 className="text-3xl font-extrabold tracking-[-0.03em]">This link has expired</h1>
      <p className="mt-2 text-muted-foreground">
        Password reset links work for 1 hour and only once. Ask for a new one and use the newest email.
      </p>
      <Link
        href="/forgot-password"
        className="mt-7 flex w-full items-center justify-center rounded-full bg-primary px-6 py-4 text-[17px] font-bold text-primary-foreground"
      >
        Send me a new link
      </Link>
    </div>
  );
}

export function ResetPasswordForm() {
  const params = useSearchParams();
  const token = params.get("token");
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [done, setDone] = useState(false);
  const [expired, setExpired] = useState(false);

  if (!token || params.get("error") || expired) return <LinkProblem />;

  if (done) {
    return (
      <div className={card}>
        <span className="flex size-14 items-center justify-center rounded-2xl bg-mint/12 text-[#0f7a4c]">
          <CheckCircle2 className="size-7" />
        </span>
        <h1 className="mt-5 text-3xl font-extrabold tracking-[-0.03em]">Password changed</h1>
        <p className="mt-2 text-muted-foreground">
          You can log in with your new password now. For your safety, you&apos;ve been logged out everywhere else.
        </p>
        <Link
          href="/sign-in"
          className="mt-7 flex w-full items-center justify-center rounded-full bg-primary px-6 py-4 text-[17px] font-bold text-primary-foreground"
        >
          Log in
        </Link>
      </div>
    );
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!isStrongPassword(password)) {
      return setError("Your new password isn't strong enough yet. Tick every item in the list.");
    }
    setSaving(true);
    setError(null);
    const { error } = await authClient.resetPassword({ newPassword: password, token: token! });
    setSaving(false);
    if (!error) {
      setPassword("");
      return setDone(true);
    }
    if (error.code === "INVALID_TOKEN") return setExpired(true);
    setError(
      error.status === 429
        ? "Too many attempts. Wait a few minutes and try again."
        : (error.message ?? "We couldn't change your password. Try again."),
    );
  }

  return (
    <div className={card}>
      <h1 className="text-3xl font-extrabold tracking-[-0.03em]">Choose a new password</h1>
      <p className="mt-2 text-muted-foreground">Pick something you haven&apos;t used before.</p>
      <form onSubmit={onSubmit} noValidate className="mt-7 space-y-4">
        <label className="block">
          <span className="mb-1.5 block text-sm font-semibold">New password</span>
          <span className="relative block">
            <input
              className="w-full rounded-2xl border border-input bg-white px-4 py-3.5 pr-12 text-[16px] outline-none transition-shadow focus:border-primary focus:ring-4 focus:ring-primary/15"
              type={show ? "text" : "password"}
              value={password}
              onChange={(e) => {
                setPassword(e.target.value);
                setError(null);
              }}
              autoComplete="new-password"
              maxLength={128}
              aria-describedby="reset-password-rules"
            />
            <button
              type="button"
              onClick={() => setShow((s) => !s)}
              aria-label={show ? "Hide password" : "Show password"}
              className="absolute right-2 top-1/2 flex size-9 -translate-y-1/2 items-center justify-center rounded-full text-muted-foreground hover:bg-cloud hover:text-foreground"
            >
              {show ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
            </button>
          </span>
        </label>
        <PasswordChecklist id="reset-password-rules" password={password} />
        {error && (
          <p role="alert" className="flex items-start gap-2 rounded-2xl bg-coral/8 px-4 py-3 text-sm font-medium text-[#a3221d]">
            <AlertCircle className="mt-0.5 size-4 shrink-0" />
            {error}
          </p>
        )}
        <button
          type="submit"
          disabled={saving}
          className="flex w-full items-center justify-center gap-2 rounded-full bg-primary px-6 py-4 text-[17px] font-bold text-primary-foreground shadow-[0_12px_30px_-12px_var(--primary)] disabled:opacity-70"
        >
          {saving && <LoaderCircle className="size-4 animate-spin" />}
          Save new password
        </button>
      </form>
    </div>
  );
}
