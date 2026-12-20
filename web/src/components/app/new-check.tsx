"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import useSWR from "swr";
import { useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { CheckCircle2, ChevronDown, FileText, Link2, LoaderCircle } from "lucide-react";
import { apiFetch, ApiError } from "@/lib/api";
import type { Resume } from "@/lib/types";
import { ResumeDropzone } from "./resume-dropzone";
import { timeAgo } from "./score";
import { cn } from "@/lib/utils";

const MIN_TEXT = 200;
const isLink = (s: string) => /^https?:\/\/\S+$/i.test(s.trim());

/** Which resume to use: one line, with a "Change" panel to pick another or upload one. */
function ResumeLine({
  resumes,
  resumeId,
  onPick,
  onUploaded,
}: {
  resumes: Resume[];
  resumeId: string;
  onPick: (id: string) => void;
  onUploaded: (r: Resume) => void;
}) {
  const [open, setOpen] = useState(false);
  const current = resumes.find((r) => r.id === resumeId);
  return (
    <div className="rounded-2xl bg-cloud">
      <div className="flex items-center gap-3 px-4 py-3">
        <FileText className="size-5 shrink-0 text-primary" />
        <p className="min-w-0 flex-1 truncate text-[15px]">
          Using <span className="font-semibold">{current?.name}</span>
        </p>
        <button
          type="button"
          onClick={() => setOpen((o) => !o)}
          aria-expanded={open}
          className="inline-flex shrink-0 items-center gap-1 rounded-full px-3 py-1.5 text-sm font-semibold text-primary hover:bg-white"
        >
          Change <ChevronDown className={cn("size-4 transition-transform", open && "rotate-180")} />
        </button>
      </div>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            className="overflow-hidden"
          >
            <div className="space-y-2 px-3 pb-3">
              <div role="radiogroup" aria-label="Choose a resume" className="space-y-1.5">
                {resumes.map((r) => {
                  const on = r.id === resumeId;
                  return (
                    <button
                      key={r.id}
                      type="button"
                      role="radio"
                      aria-checked={on}
                      onClick={() => {
                        onPick(r.id);
                        setOpen(false);
                      }}
                      className={cn(
                        "flex w-full items-center gap-3 rounded-xl bg-white px-3.5 py-2.5 text-left",
                        on && "ring-2 ring-primary",
                      )}
                    >
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[15px] font-semibold">{r.name}</span>
                        <span className="block text-xs text-muted-foreground">
                          {r.isDefault ? "Default, " : ""}added {timeAgo(r.createdAt)}
                        </span>
                      </span>
                      {on && <CheckCircle2 className="size-4 text-primary" />}
                    </button>
                  );
                })}
              </div>
              <ResumeDropzone
                compact
                onUploaded={(r) => {
                  onUploaded(r);
                  setOpen(false);
                }}
              />
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export function NewCheck() {
  const router = useRouter();
  const { data, mutate } = useSWR<{ resumes: Resume[] }>("/resumes");
  const resumes = data?.resumes;
  const [picked, setPicked] = useState<string | null>(null);
  const resumeId = picked ?? resumes?.find((r) => r.isDefault)?.id ?? resumes?.[0]?.id ?? null;

  const [job, setJob] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<{ message: string; runningId?: string } | null>(null);
  const box = useRef<HTMLTextAreaElement>(null);

  const trimmed = job.trim();
  const link = isLink(trimmed);
  const ready = link || trimmed.length >= MIN_TEXT;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!resumeId || !ready || submitting) return;
    setError(null);
    setSubmitting(true);
    try {
      const { id } = await apiFetch<{ id: string }>("/analyses", {
        method: "POST",
        body: JSON.stringify(link ? { resumeId, jobUrl: trimmed } : { resumeId, jobText: trimmed }),
      });
      // Next.js keeps this page's state when you come back to it, so start fresh
      setJob("");
      setSubmitting(false);
      router.push(`/check/${id}`);
    } catch (err) {
      setSubmitting(false);
      if (err instanceof ApiError && err.data.canPaste) {
        setJob("");
        setError({ message: `${err.message} Copy the job description from the page and paste it in the box instead.` });
        box.current?.focus();
      } else if (err instanceof ApiError) {
        setError({ message: err.message, runningId: err.data.id as string | undefined });
      } else {
        setError({ message: "We couldn't start the check. Make sure the Leap API is running." });
      }
    }
  }

  const hint = !trimmed
    ? "Paste a job link (https://…) or the whole job description."
    : link
      ? "We'll read the job from this link."
      : trimmed.length < MIN_TEXT
        ? `Paste a bit more of the description (${trimmed.length}/${MIN_TEXT} characters).`
        : "Looks good.";

  return (
    <form onSubmit={submit} className="mx-auto max-w-2xl">
      <h1 className="text-4xl font-extrabold tracking-[-0.03em]">Check a job</h1>
      <p className="mt-2 text-lg text-muted-foreground">See how your resume measures up to a job post.</p>

      <section className="mt-8 rounded-[32px] bg-white p-6 sm:p-8">
        {!resumes ? (
          <LoaderCircle className="size-5 animate-spin text-muted-foreground" aria-label="Loading resumes" />
        ) : resumes.length === 0 || !resumeId ? (
          <div>
            <h2 className="mb-3 font-bold">First, add your resume</h2>
            <ResumeDropzone
              onUploaded={(r) => {
                mutate({ resumes: [r] });
                setPicked(r.id);
              }}
            />
          </div>
        ) : (
          <ResumeLine
            resumes={resumes}
            resumeId={resumeId}
            onPick={setPicked}
            onUploaded={(r) => {
              mutate({ resumes: [r, ...resumes] });
              setPicked(r.id);
            }}
          />
        )}

        <label className="mt-6 block">
          <span className="font-bold">The job</span>
          <span className="relative mt-3 block">
            <textarea
              ref={box}
              value={job}
              onChange={(e) => setJob(e.target.value)}
              rows={link ? 2 : 8}
              placeholder={"https://careers.example.co.za/jobs/data-analyst\n\nor paste the whole job description: title, company, duties and requirements."}
              className="w-full resize-y rounded-2xl border border-input bg-white px-4 py-3.5 text-[16px] leading-relaxed outline-none transition-shadow placeholder:text-muted-foreground/70 focus:border-primary focus:ring-4 focus:ring-primary/15"
            />
            {link && <Link2 className="pointer-events-none absolute right-4 top-4 size-4 text-primary" />}
          </span>
        </label>
        <p className={cn("mt-2 text-sm", ready ? "text-[#0f7a4c]" : "text-muted-foreground")}>{hint}</p>
      </section>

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
        disabled={!resumeId || !ready || submitting}
        className="mt-6 flex w-full items-center justify-center gap-2 rounded-full bg-primary px-6 py-4 text-[17px] font-bold text-primary-foreground shadow-[0_12px_30px_-12px_var(--primary)] transition-transform hover:scale-[1.01] active:scale-[0.99] disabled:opacity-50 disabled:shadow-none disabled:hover:scale-100"
      >
        {submitting && <LoaderCircle className="size-5 animate-spin" />}
        {submitting ? (link ? "Reading the job post…" : "Starting…") : "Check my fit"}
      </button>
    </form>
  );
}
