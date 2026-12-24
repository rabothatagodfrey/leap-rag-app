"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { LoaderCircle, MailCheck } from "lucide-react";

/** "We've sent you an email" panel, with an optional resend button that waits a minute between sends. */
export function CheckEmail({
  title,
  email,
  children,
  onResend,
  backHref = "/sign-in",
  backLabel = "Back to log in",
}: {
  title: string;
  email: string;
  children: React.ReactNode;
  onResend?: () => Promise<string | null>; // returns an error message, or null when sent
  backHref?: string;
  backLabel?: string;
}) {
  const [wait, setWait] = useState(60);
  const [sending, setSending] = useState(false);
  const [note, setNote] = useState<string | null>(null);

  useEffect(() => {
    if (wait <= 0) return;
    const t = setTimeout(() => setWait((s) => s - 1), 1000);
    return () => clearTimeout(t);
  }, [wait]);

  async function resend() {
    if (!onResend) return;
    setSending(true);
    setNote(null);
    const error = await onResend();
    setSending(false);
    setNote(error ?? "Sent again. It can take a minute to arrive.");
    setWait(60);
  }

  return (
    <div className="w-full max-w-[420px] rounded-[32px] border border-border bg-white p-7 text-center shadow-[0_30px_80px_-30px_rgba(27,29,36,0.22)] sm:p-9">
      <span className="mx-auto flex size-14 items-center justify-center rounded-2xl bg-primary/10 text-primary">
        <MailCheck className="size-7" />
      </span>
      <h1 className="mt-5 text-2xl font-extrabold tracking-[-0.03em]">{title}</h1>
      <p className="mt-2 break-words font-semibold">{email}</p>
      <div className="mt-3 text-[15px] text-muted-foreground">{children}</div>
      <p className="mt-4 text-sm text-muted-foreground">Can&apos;t see it? Check your spam or promotions folder.</p>
      {onResend && (
        <button
          type="button"
          onClick={resend}
          disabled={sending || wait > 0}
          className="mt-5 inline-flex items-center gap-2 rounded-full border border-input px-5 py-2.5 font-semibold transition-colors hover:bg-cloud disabled:opacity-50"
        >
          {sending && <LoaderCircle className="size-4 animate-spin" />}
          {wait > 0 ? `Send again in ${wait}s` : "Send it again"}
        </button>
      )}
      {note && (
        <p role="status" className="mt-3 text-sm font-medium text-muted-foreground">
          {note}
        </p>
      )}
      <p className="mt-6 text-[15px]">
        <Link href={backHref} className="font-semibold text-primary hover:underline">
          {backLabel}
        </Link>
      </p>
    </div>
  );
}
