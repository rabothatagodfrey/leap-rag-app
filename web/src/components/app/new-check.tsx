"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import useSWR from "swr";
import { useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { CheckCircle2, FileText, Link2, LoaderCircle, TextQuote } from "lucide-react";
import { apiFetch, ApiError } from "@/lib/api";
import type { Resume } from "@/lib/types";
import { ResumeDropzone } from "./resume-dropzone";
import { timeAgo } from "./score";
import { cn } from "@/lib/utils";

type Mode = "link" | "text";

function StepCard({ n, title, children }: { n: number; title: string; children: React.ReactNode }) {
  return (
    <section className="rounded-[32px] bg-white p-6 sm:p-8">
      <h2 className="flex items-center gap-3 text-xl font-bold">
        <span className="flex size-8 items-center justify-center rounded-full bg-accent text-sm font-bold text-accent-foreground">
          {n}
        </span>
        {title}
      </h2>
      <div className="mt-5">{children}</div>
    </section>
  );
}

export function NewCheck() {
  const router = useRouter();
  const { data, mutate } = useSWR<{ resumes: Resume[] }>("/resumes");
  const resumes = data?.resumes;
  const [picked, setPicked] = useState<string | null>(null);
  const resumeId = picked ?? resumes?.find((r) => r.isDefault)?.id ?? resumes?.[0]?.id ?? null;

  const [mode, setMode] = useState<Mode>("link");
  const [url, setUrl] = useState("");
  const [text, setText] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<{ message: string; runningId?: string } | null>(null);

  const jobReady = mode === "link" ? url.trim().length > 8 : text.trim().length >= 200;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!resumeId || !jobReady) return;
    setError(null);
    setSubmitting(true);
    try {
      const { id } = await apiFetch<{ id: string }>("/analyses", {
        method: "POST",
        body: JSON.stringify(mode === "link" ? { resumeId, jobUrl: url.trim() } : { resumeId, jobText: text.trim() }),
      });
      router.push(`/check/${id}`);
    } catch (err) {
      setSubmitting(false);
      if (err instanceof ApiError) {
        if (err.data.canPaste) {
          setMode("text");
          setError({ message: `${err.message} Copy the job text from the page and paste it below instead.` });
        } else {
          setError({ message: err.message, runningId: err.data.id as string | undefined });
        }
      } else {
        setError({ message: "We couldn't start the check. Make sure the Leap API is running." });
      }
    }
  }

  return (
    <form onSubmit={submit} className="mx-auto max-w-2xl">
      <h1 className="text-4xl font-extrabold tracking-[-0.03em]">Check a job</h1>
      <p className="mt-2 text-lg text-muted-foreground">See how your resume measures up to a job post.</p>

      <div className="mt-8 space-y-4">
        <StepCard n={1} title="Your resume">
          {!resumes ? (
            <LoaderCircle className="size-5 animate-spin text-muted-foreground" aria-label="Loading resumes" />
          ) : resumes.length === 0 ? (
            <ResumeDropzone
              onUploaded={(r) => {
                mutate({ resumes: [r] });
                setPicked(r.id);
              }}
            />
          ) : (
            <div className="space-y-3">
              <div role="radiogroup" aria-label="Choose a resume" className="space-y-2">
                {resumes.map((r) => {
                  const on = r.id === resumeId;
                  return (
                    <button
                      key={r.id}
                      type="button"
                      role="radio"
                      aria-checked={on}
                      onClick={() => setPicked(r.id)}
                      className={cn(
                        "flex w-full items-center gap-3 rounded-2xl border-2 px-4 py-3.5 text-left transition-colors",
                        on ? "border-primary bg-accent/50" : "border-border hover:border-primary/40",
                      )}
                    >
                      <span className={cn("flex size-10 items-center justify-center rounded-xl", on ? "bg-primary text-white" : "bg-cloud")}>
                        <FileText className="size-5" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-semibold">{r.name}</span>
                        <span className="block text-sm text-muted-foreground">
                          {r.isDefault ? "Default, " : ""}added {timeAgo(r.createdAt)}
                        </span>
                      </span>
                      {on && <CheckCircle2 className="size-5 text-primary" />}
                    </button>
                  );
                })}
              </div>
              <ResumeDropzone
                compact
                onUploaded={(r) => {
                  mutate({ resumes: [r, ...resumes] });
                  setPicked(r.id);
                }}
              />
            </div>
          )}
        </StepCard>

        <StepCard n={2} title="The job">
          <div role="tablist" aria-label="How to add the job" className="inline-flex rounded-full bg-cloud p-1.5">
            {(
              [
                ["link", "Paste a link", Link2],
                ["text", "Paste the text", TextQuote],
              ] as const
            ).map(([m, label, Icon]) => (
              <button
                key={m}
                type="button"
                role="tab"
                aria-selected={mode === m}
                onClick={() => setMode(m)}
                className={cn(
                  "relative inline-flex items-center gap-2 rounded-full px-4 py-2 text-[15px] font-semibold transition-colors",
                  mode === m ? "text-foreground" : "text-muted-foreground",
                )}
              >
                {mode === m && (
                  <motion.span layoutId="job-mode" className="absolute inset-0 rounded-full bg-white shadow-sm" />
                )}
                <Icon className="relative size-4" />
                <span className="relative">{label}</span>
              </button>
            ))}
          </div>

          <AnimatePresence mode="wait" initial={false}>
            {mode === "link" ? (
              <motion.div key="link" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="mt-4">
                <label className="block">
                  <span className="sr-only">Job link</span>
                  <input
                    type="url"
                    inputMode="url"
                    value={url}
                    onChange={(e) => setUrl(e.target.value)}
                    placeholder="https://careers.example.co.za/jobs/data-analyst"
                    className="w-full rounded-2xl border border-input bg-white px-4 py-3.5 text-[16px] outline-none transition-shadow placeholder:text-muted-foreground/70 focus:border-primary focus:ring-4 focus:ring-primary/15"
                  />
                </label>
                <p className="mt-2 text-sm text-muted-foreground">
                  Works with most job boards. LinkedIn and some sites block reading, so paste the text for those.
                </p>
              </motion.div>
            ) : (
              <motion.div key="text" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="mt-4">
                <label className="block">
                  <span className="sr-only">Job post text</span>
                  <textarea
                    value={text}
                    onChange={(e) => setText(e.target.value)}
                    rows={9}
                    placeholder="Paste the whole job post: title, company, duties and requirements."
                    className="w-full resize-y rounded-2xl border border-input bg-white px-4 py-3.5 text-[16px] leading-relaxed outline-none transition-shadow placeholder:text-muted-foreground/70 focus:border-primary focus:ring-4 focus:ring-primary/15"
                  />
                </label>
                <p className="mt-2 text-sm text-muted-foreground">
                  {text.trim().length < 200
                    ? `A few more sentences needed (${text.trim().length}/200 characters).`
                    : "Looks good."}
                </p>
              </motion.div>
            )}
          </AnimatePresence>
        </StepCard>
      </div>

      <AnimatePresence>
        {error && (
          <motion.p
            role="alert"
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            className="mt-4 overflow-hidden rounded-2xl bg-coral/10 px-5 py-4 font-medium text-[#c42d27]"
          >
            {error.message}{" "}
            {error.runningId && (
              <Link href={`/check/${error.runningId}`} className="underline">
                See the running check
              </Link>
            )}
          </motion.p>
        )}
      </AnimatePresence>

      <button
        type="submit"
        disabled={!resumeId || !jobReady || submitting}
        className="mt-6 flex w-full items-center justify-center gap-2 rounded-full bg-primary px-6 py-4 text-[17px] font-bold text-primary-foreground shadow-[0_12px_30px_-12px_var(--primary)] transition-transform hover:scale-[1.01] active:scale-[0.99] disabled:opacity-50 disabled:shadow-none disabled:hover:scale-100"
      >
        {submitting && <LoaderCircle className="size-5 animate-spin" />}
        {submitting ? (mode === "link" ? "Reading the job post…" : "Starting…") : "Check my fit"}
      </button>
      {!resumeId && resumes && (
        <p className="mt-3 text-center text-sm text-muted-foreground">Add your resume first.</p>
      )}
    </form>
  );
}
