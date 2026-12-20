"use client";

import useSWR from "swr";
import { useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { FileText, LoaderCircle, Star, Trash2 } from "lucide-react";
import { apiFetch } from "@/lib/api";
import type { Resume } from "@/lib/types";
import { ResumeDropzone } from "./resume-dropzone";
import { timeAgo } from "./score";

export function ResumesView() {
  const { data, mutate, isLoading } = useSWR<{ resumes: Resume[] }>("/resumes");
  const [busy, setBusy] = useState<string | null>(null);
  const resumes = data?.resumes ?? [];

  async function makeDefault(id: string) {
    setBusy(id);
    await apiFetch(`/resumes/${id}/default`, { method: "PATCH", body: "{}" }).catch(() => null);
    await mutate();
    setBusy(null);
  }

  async function remove(r: Resume) {
    if (!confirm(`Delete ${r.name}? Past checks stay, but they won't be linked to it.`)) return;
    setBusy(r.id);
    await apiFetch(`/resumes/${r.id}`, { method: "DELETE" }).catch(() => null);
    await mutate();
    setBusy(null);
  }

  return (
    <div className="mx-auto max-w-2xl">
      <h1 className="text-4xl font-extrabold tracking-[-0.03em]">Resumes</h1>
      <p className="mt-2 text-lg text-muted-foreground">
        Keep a version for each kind of role. The default one is picked when you check a job.
      </p>

      <div className="mt-8 rounded-[32px] bg-white p-6 sm:p-8">
        <ResumeDropzone compact={resumes.length > 0} onUploaded={() => mutate()} />

        {isLoading && <LoaderCircle className="mx-auto mt-6 size-5 animate-spin text-muted-foreground" />}
        <ul className="mt-5 space-y-2">
          <AnimatePresence initial={false}>
            {resumes.map((r) => (
              <motion.li
                key={r.id}
                layout
                initial={{ opacity: 0, y: -6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.97 }}
                className="flex flex-wrap items-center gap-3 rounded-2xl border border-border px-4 py-3.5 sm:flex-nowrap"
              >
                <span className="flex size-10 items-center justify-center rounded-xl bg-cloud">
                  <FileText className="size-5" />
                </span>
                <div className="min-w-0 flex-1 basis-[calc(100%-4rem)] sm:basis-0">
                  <p className="break-words font-semibold sm:truncate">{r.name}</p>
                  <p className="text-sm text-muted-foreground">Added {timeAgo(r.createdAt)}</p>
                </div>
                <div className="ml-[3.25rem] flex items-center gap-1 sm:ml-0">
                {r.isDefault ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-accent px-3 py-1 text-xs font-bold text-accent-foreground">
                    <Star className="size-3 fill-current" /> Default
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={() => makeDefault(r.id)}
                    disabled={busy === r.id}
                    className="rounded-full px-3 py-1.5 text-sm font-semibold text-muted-foreground hover:bg-cloud hover:text-foreground"
                  >
                    Make default
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => remove(r)}
                  disabled={busy === r.id}
                  aria-label={`Delete ${r.name}`}
                  className="rounded-full p-2 text-muted-foreground hover:bg-coral/10 hover:text-[#c42d27]"
                >
                  {busy === r.id ? <LoaderCircle className="size-4 animate-spin" /> : <Trash2 className="size-4" />}
                </button>
                </div>
              </motion.li>
            ))}
          </AnimatePresence>
        </ul>
        <p className="mt-5 text-sm text-muted-foreground">
          We keep the text of your resume, not the file, and never sell it. It&apos;s sent to Google&apos;s Gemini AI to check your fit, so leave out your ID number and home address.
        </p>
      </div>
    </div>
  );
}
