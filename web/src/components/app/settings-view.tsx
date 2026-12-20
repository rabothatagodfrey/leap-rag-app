"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { useSWRConfig } from "swr";
import { LoaderCircle } from "lucide-react";
import { useSession } from "@/lib/auth-client";
import { apiFetch } from "@/lib/api";

export function SettingsView() {
  const { data: session } = useSession();
  const router = useRouter();
  const { mutate } = useSWRConfig();
  const [confirmText, setConfirmText] = useState("");
  const [deleting, setDeleting] = useState(false);
  const [done, setDone] = useState(false);

  async function deleteData() {
    setDeleting(true);
    await apiFetch("/me/data", { method: "DELETE" }).catch(() => null);
    await mutate(() => true, undefined, { revalidate: true });
    setDeleting(false);
    setDone(true);
    setConfirmText("");
    setTimeout(() => router.push("/dashboard"), 1200);
  }

  return (
    <div className="mx-auto max-w-2xl">
      <h1 className="text-4xl font-extrabold tracking-[-0.03em]">Settings</h1>

      <section className="mt-8 rounded-[32px] bg-white p-6 sm:p-8">
        <h2 className="text-xl font-bold">Account</h2>
        <dl className="mt-4 space-y-3">
          <div className="flex justify-between gap-4 rounded-2xl bg-cloud px-4 py-3">
            <dt className="text-muted-foreground">Name</dt>
            <dd className="font-semibold">{session?.user.name}</dd>
          </div>
          <div className="flex justify-between gap-4 rounded-2xl bg-cloud px-4 py-3">
            <dt className="text-muted-foreground">Email</dt>
            <dd className="truncate font-semibold">{session?.user.email}</dd>
          </div>
        </dl>
      </section>

      <section className="mt-4 rounded-[32px] border-2 border-coral/30 bg-white p-6 sm:p-8">
        <h2 className="text-xl font-bold">Delete my data</h2>
        <p className="mt-2 text-muted-foreground">
          Deletes every resume, job check, study plan and progress mark. Your account stays so you can start fresh. This
          can&apos;t be undone.
        </p>
        <label className="mt-5 block">
          <span className="text-sm font-semibold">Type DELETE to confirm</span>
          <input
            value={confirmText}
            onChange={(e) => setConfirmText(e.target.value)}
            className="mt-1.5 w-full rounded-2xl border border-input px-4 py-3 outline-none focus:border-coral focus:ring-4 focus:ring-coral/15"
          />
        </label>
        <button
          type="button"
          onClick={deleteData}
          disabled={confirmText !== "DELETE" || deleting}
          className="mt-4 inline-flex items-center gap-2 rounded-full bg-[#d63a33] px-6 py-3 font-bold text-white disabled:opacity-40"
        >
          {deleting && <LoaderCircle className="size-4 animate-spin" />}
          Delete all my data
        </button>
        {done && <p className="mt-3 font-medium text-[#0f7a4c]">All your data has been deleted.</p>}
      </section>
    </div>
  );
}
