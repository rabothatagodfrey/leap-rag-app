"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { useSWRConfig } from "swr";
import { AlertCircle, CheckCircle2, Eye, EyeOff, LoaderCircle } from "lucide-react";
import { authClient, useSession } from "@/lib/auth-client";
import { apiFetch } from "@/lib/api";
import { cn } from "@/lib/utils";
import { nameError } from "@/lib/validation";
import { PasswordChecklist, isStrongPassword } from "@/components/auth/password-checklist";

const inputClass =
  "w-full rounded-2xl border border-input bg-white px-4 py-3 text-[16px] outline-none transition-shadow focus:border-primary focus:ring-4 focus:ring-primary/15";
const dangerInput =
  "w-full rounded-2xl border border-input bg-white px-4 py-3 text-[16px] outline-none focus:border-coral focus:ring-4 focus:ring-coral/15";
const primaryButton =
  "inline-flex items-center justify-center gap-2 rounded-full bg-primary px-6 py-3 font-bold text-primary-foreground transition-opacity disabled:opacity-40";
const dangerButton =
  "inline-flex items-center justify-center gap-2 rounded-full bg-[#d63a33] px-6 py-3 font-bold text-white disabled:opacity-40";

type Note = { kind: "ok" | "error"; text: string } | null;

function NoteLine({ note }: { note: Note }) {
  if (!note) return null;
  const ok = note.kind === "ok";
  return (
    <p
      role={ok ? "status" : "alert"}
      className={cn(
        "mt-3 flex items-start gap-2 rounded-2xl px-4 py-3 text-sm font-medium",
        ok ? "bg-mint/10 text-[#0f7a4c]" : "bg-coral/8 text-[#a3221d]",
      )}
    >
      {ok ? <CheckCircle2 className="mt-0.5 size-4 shrink-0" /> : <AlertCircle className="mt-0.5 size-4 shrink-0" />}
      {note.text}
    </p>
  );
}

/** Better Auth's error codes and 429s, in plain words. */
function authErrorText(error: { code?: string; message?: string; status?: number }, fallback: string) {
  if (error.status === 429) return "Too many attempts. Wait a few minutes and try again.";
  switch (error.code) {
    case "INVALID_PASSWORD":
      return "That password isn't right. Check it and try again.";
    case "WEAK_PASSWORD":
    case "INVALID_NAME":
      return error.message ?? fallback;
    case "PASSWORD_TOO_LONG":
      return "That password is too long. Use 128 characters or fewer.";
    case "SESSION_EXPIRED":
      return "For your safety, log out and log in again, then try once more.";
    default:
      return error.message ?? fallback;
  }
}

function PasswordInput({
  value,
  onChange,
  autoComplete,
  label,
  className,
  describedBy,
}: {
  value: string;
  onChange: (v: string) => void;
  autoComplete: string;
  label: string;
  className?: string;
  describedBy?: string;
}) {
  const [show, setShow] = useState(false);
  return (
    <label className="block">
      <span className="mb-1.5 block text-sm font-semibold">{label}</span>
      <span className="relative block">
        <input
          className={cn(className ?? inputClass, "pr-12")}
          type={show ? "text" : "password"}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          autoComplete={autoComplete}
          maxLength={128}
          aria-describedby={describedBy}
        />
        <button
          type="button"
          onClick={() => setShow((s) => !s)}
          aria-label={show ? `Hide ${label.toLowerCase()}` : `Show ${label.toLowerCase()}`}
          className="absolute right-2 top-1/2 flex size-9 -translate-y-1/2 items-center justify-center rounded-full text-muted-foreground hover:bg-cloud hover:text-foreground"
        >
          {show ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
        </button>
      </span>
    </label>
  );
}

function DetailsSection() {
  const { data: session, refetch } = useSession();
  const current = session?.user.name ?? "";
  const [name, setName] = useState<string | null>(null); // null = not edited yet
  const [saving, setSaving] = useState(false);
  const [note, setNote] = useState<Note>(null);
  const value = name ?? current;
  const tidy = value.trim().replace(/\s+/g, " ");
  const changed = tidy !== current;

  async function save(e: React.FormEvent) {
    e.preventDefault();
    const problem = nameError(value);
    if (problem) return setNote({ kind: "error", text: problem });
    setSaving(true);
    setNote(null);
    const { error } = await authClient.updateUser({ name: tidy });
    setSaving(false);
    if (error) return setNote({ kind: "error", text: authErrorText(error, "We couldn't save your name. Try again.") });
    await refetch();
    setName(null);
    setNote({ kind: "ok", text: "Your name is saved." });
  }

  return (
    <section className="mt-8 rounded-[32px] bg-white p-6 sm:p-8">
      <h2 className="text-xl font-bold">Your details</h2>
      <form onSubmit={save} noValidate className="mt-5 space-y-4">
        <label className="block">
          <span className="mb-1.5 block text-sm font-semibold">Name</span>
          <input
            className={inputClass}
            value={value}
            onChange={(e) => {
              setName(e.target.value);
              setNote(null);
            }}
            autoComplete="name"
            maxLength={60}
          />
        </label>
        <div>
          <span className="mb-1.5 block text-sm font-semibold">Email</span>
          <p className="truncate rounded-2xl bg-cloud px-4 py-3 text-muted-foreground">{session?.user.email}</p>
        </div>
        <button type="submit" disabled={!changed || saving} className={primaryButton}>
          {saving && <LoaderCircle className="size-4 animate-spin" />}
          Save name
        </button>
        <NoteLine note={note} />
      </form>
    </section>
  );
}

function PasswordSection() {
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [saving, setSaving] = useState(false);
  const [note, setNote] = useState<Note>(null);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!currentPassword) return setNote({ kind: "error", text: "Enter your current password." });
    if (!isStrongPassword(newPassword)) {
      return setNote({ kind: "error", text: "Your new password isn't strong enough yet. Tick every item in the list." });
    }
    if (newPassword === currentPassword) {
      return setNote({ kind: "error", text: "Your new password must be different from your current one." });
    }
    setSaving(true);
    setNote(null);
    const { error } = await authClient.changePassword({ currentPassword, newPassword, revokeOtherSessions: true });
    setSaving(false);
    if (error) return setNote({ kind: "error", text: authErrorText(error, "We couldn't change your password. Try again.") });
    setCurrentPassword("");
    setNewPassword("");
    setNote({ kind: "ok", text: "Password changed. Any other devices you were logged in on have been logged out." });
  }

  return (
    <section className="mt-4 rounded-[32px] bg-white p-6 sm:p-8">
      <h2 className="text-xl font-bold">Password</h2>
      <form onSubmit={save} noValidate className="mt-5 space-y-4">
        <PasswordInput
          label="Current password"
          value={currentPassword}
          onChange={(v) => {
            setCurrentPassword(v);
            setNote(null);
          }}
          autoComplete="current-password"
        />
        <PasswordInput
          label="New password"
          value={newPassword}
          onChange={(v) => {
            setNewPassword(v);
            setNote(null);
          }}
          autoComplete="new-password"
          describedBy="new-password-rules"
        />
        {newPassword && <PasswordChecklist id="new-password-rules" password={newPassword} />}
        <button type="submit" disabled={saving || !currentPassword || !newPassword} className={primaryButton}>
          {saving && <LoaderCircle className="size-4 animate-spin" />}
          Change password
        </button>
        <NoteLine note={note} />
      </form>
    </section>
  );
}

function DeleteDataSection() {
  const router = useRouter();
  const { mutate } = useSWRConfig();
  const [confirmText, setConfirmText] = useState("");
  const [deleting, setDeleting] = useState(false);
  const [note, setNote] = useState<Note>(null);

  async function deleteData() {
    setDeleting(true);
    setNote(null);
    try {
      await apiFetch("/me/data", { method: "DELETE" });
      await mutate(() => true, undefined, { revalidate: true });
      setConfirmText("");
      setNote({ kind: "ok", text: "All your data has been deleted." });
      setTimeout(() => router.push("/dashboard"), 1200);
    } catch (err) {
      setNote({ kind: "error", text: err instanceof Error ? err.message : "We couldn't delete your data. Try again." });
    } finally {
      setDeleting(false);
    }
  }

  return (
    <section className="mt-4 rounded-[32px] border-2 border-coral/30 bg-white p-6 sm:p-8">
      <h2 className="text-xl font-bold">Delete my data</h2>
      <p className="mt-2 text-muted-foreground">
        Deletes every resume, job check, study plan and progress mark. Your account stays so you can start fresh. This
        can&apos;t be undone.
      </p>
      <label className="mt-5 block">
        <span className="text-sm font-semibold">Type DELETE to confirm</span>
        <input value={confirmText} onChange={(e) => setConfirmText(e.target.value)} className={cn(dangerInput, "mt-1.5")} />
      </label>
      <button
        type="button"
        onClick={deleteData}
        disabled={confirmText !== "DELETE" || deleting}
        className={cn(dangerButton, "mt-4")}
      >
        {deleting && <LoaderCircle className="size-4 animate-spin" />}
        Delete all my data
      </button>
      <NoteLine note={note} />
    </section>
  );
}

function DeleteAccountSection() {
  const [confirmText, setConfirmText] = useState("");
  const [password, setPassword] = useState("");
  const [deleting, setDeleting] = useState(false);
  const [note, setNote] = useState<Note>(null);

  async function deleteAccount(e: React.FormEvent) {
    e.preventDefault();
    setDeleting(true);
    setNote(null);
    const { error } = await authClient.deleteUser({ password });
    if (error) {
      setDeleting(false);
      return setNote({ kind: "error", text: authErrorText(error, "We couldn't delete your account. Try again.") });
    }
    // Full page load on purpose, so nothing from the old session stays in memory
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination
    window.location.assign("/?account=deleted");
  }

  return (
    <section className="mt-4 rounded-[32px] border-2 border-coral/50 bg-white p-6 sm:p-8">
      <h2 className="text-xl font-bold">Delete my account</h2>
      <p className="mt-2 text-muted-foreground">
        Closes your Leap account and deletes everything in it: your resumes, job checks, study plans and progress. You
        won&apos;t be able to log in again with this email unless you sign up afresh. This can&apos;t be undone.
      </p>
      <form onSubmit={deleteAccount} noValidate className="mt-5 space-y-4">
        <label className="block">
          <span className="text-sm font-semibold">Type DELETE MY ACCOUNT to confirm</span>
          <input
            value={confirmText}
            onChange={(e) => setConfirmText(e.target.value)}
            className={cn(dangerInput, "mt-1.5")}
            autoComplete="off"
          />
        </label>
        <PasswordInput
          label="Your password"
          value={password}
          onChange={(v) => {
            setPassword(v);
            setNote(null);
          }}
          autoComplete="current-password"
          className={dangerInput}
        />
        <button type="submit" disabled={confirmText !== "DELETE MY ACCOUNT" || !password || deleting} className={dangerButton}>
          {deleting && <LoaderCircle className="size-4 animate-spin" />}
          Delete my account
        </button>
        <NoteLine note={note} />
      </form>
    </section>
  );
}

export function SettingsView() {
  return (
    <div className="mx-auto max-w-2xl">
      <h1 className="text-4xl font-extrabold tracking-[-0.03em]">Settings</h1>
      <DetailsSection />
      <PasswordSection />
      <DeleteDataSection />
      <DeleteAccountSection />
    </div>
  );
}
