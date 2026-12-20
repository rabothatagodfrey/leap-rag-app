"use client";

import Link from "next/link";
import useSWR from "swr";
import { useMemo, useState } from "react";
import { Building2, CheckCircle2, ChevronRight, Circle, CircleDashed, FileUp, LoaderCircle, Plus, Search } from "lucide-react";
import { useSession } from "@/lib/auth-client";
import { apiFetch } from "@/lib/api";
import type { Dashboard, Gap, GapStatus } from "@/lib/types";
import { ScoreRing, VerdictChip, chanceBand, timeAgo } from "./score";
import { cn } from "@/lib/utils";

type Job = Dashboard["jobs"][number];
type Sort = "newest" | "best";

const nextStatus: Record<GapStatus, GapStatus> = { not_started: "learning", learning: "done", done: "not_started" };
const statusLabel: Record<GapStatus, string> = { not_started: "not started", learning: "learning", done: "done" };

function Stat({ value, label }: { value: string; label: string }) {
  return (
    <div className="rounded-3xl bg-white p-5">
      <p className="text-3xl font-extrabold tabular-nums tracking-tight">{value}</p>
      <p className="mt-1 text-sm text-muted-foreground">{label}</p>
    </div>
  );
}

/** One skill to work on. Tap to move it: not started -> learning -> done. */
function SkillChip({ gap, onChange }: { gap: Gap; onChange: (g: Gap, s: GapStatus) => void }) {
  const Icon = gap.status === "done" ? CheckCircle2 : gap.status === "learning" ? CircleDashed : Circle;
  return (
    <button
      type="button"
      onClick={() => onChange(gap, nextStatus[gap.status])}
      aria-label={`${gap.skill}: ${statusLabel[gap.status]}. Tap to mark as ${statusLabel[nextStatus[gap.status]]}.`}
      className={cn(
        "inline-flex max-w-full items-center gap-1.5 rounded-full border px-3 py-1.5 text-sm font-medium transition-colors",
        gap.status === "done" && "border-mint/30 bg-mint/10 text-[#0f7a4c]",
        gap.status === "learning" && "border-primary/30 bg-accent text-accent-foreground",
        gap.status === "not_started" && "border-border bg-white text-foreground hover:border-primary/40",
      )}
    >
      <Icon className="size-4 shrink-0" />
      <span className={cn("truncate", gap.status === "done" && "line-through decoration-1")}>{gap.skill}</span>
    </button>
  );
}

function JobCard({ job, onGapChange }: { job: Job; onGapChange: (g: Gap, s: GapStatus) => void }) {
  const running = job.status === "pending" || job.status === "matched";
  const done = job.gaps.filter((g) => g.status === "done").length;
  return (
    <li className="rounded-3xl bg-white">
      <Link href={`/check/${job.id}`} className="group flex items-center gap-4 rounded-3xl p-4 sm:p-5">
        {job.status === "failed" ? (
          <span className="flex size-14 shrink-0 items-center justify-center rounded-full bg-coral/10 text-xs font-bold text-[#c42d27]">
            Failed
          </span>
        ) : (
          <ScoreRing value={job.status === "pending" ? null : job.score} />
        )}
        <div className="min-w-0 flex-1">
          <p className="line-clamp-2 text-lg font-bold leading-snug group-hover:text-primary">{job.jobTitle ?? "Reading the job post…"}</p>
          <p className="mt-0.5 flex items-center gap-1.5 text-sm text-muted-foreground">
            <Building2 className="size-3.5 shrink-0" />
            <span className="truncate">{job.company || "Company not listed"}</span>
            <span className="shrink-0 pl-2 text-muted-foreground/80">{timeAgo(job.createdAt)}</span>
          </p>
          {job.chance != null && !running && (
            <p className={cn("mt-1 text-xs font-semibold sm:hidden", chanceBand(job.chance).tone)}>
              ~{job.chance}% chance of a callback
            </p>
          )}
        </div>
        {running ? (
          <span className="inline-flex shrink-0 items-center gap-1.5 text-sm font-medium text-muted-foreground">
            <LoaderCircle className="size-4 animate-spin" /> Checking
          </span>
        ) : (
          <div className="hidden shrink-0 flex-col items-end gap-1 sm:flex">
            <VerdictChip verdict={job.verdict} />
            {job.chance != null && (
              <span className={cn("text-xs font-semibold", chanceBand(job.chance).tone)}>
                ~{job.chance}% chance of a callback
              </span>
            )}
          </div>
        )}
        <ChevronRight className="size-5 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5" />
      </Link>

      {job.status !== "failed" && job.status !== "pending" && (
        <div className="border-t border-border px-4 pb-4 pt-3.5 sm:px-5">
          {job.gaps.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              {running ? "Finding the skills to work on…" : "No gaps for this job. You're ready to apply."}
            </p>
          ) : (
            <>
              <p className="mb-2.5 text-sm text-muted-foreground">
                <span className="font-semibold text-foreground">Skills to work on</span>{" "}
                {done > 0 ? `(${done} of ${job.gaps.length} done)` : "(tap one to mark it learning, then done)"}
              </p>
              <div className="flex flex-wrap gap-2">
                {job.gaps.map((g) => (
                  <SkillChip key={g.id} gap={g} onChange={onGapChange} />
                ))}
              </div>
            </>
          )}
        </div>
      )}
    </li>
  );
}

export function DashboardView() {
  const { data: session } = useSession();
  const { data, error, isLoading, mutate } = useSWR<Dashboard>("/dashboard", {
    // Keep refreshing while a check is still running
    refreshInterval: (d) => (d?.jobs.some((r) => r.status === "pending" || r.status === "matched") ? 2000 : 0),
  });
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<Sort>("newest");
  const firstName = session?.user.name.split(" ")[0] ?? "";

  const jobs = useMemo(() => {
    const all = data?.jobs ?? [];
    const q = query.trim().toLowerCase();
    const list = q ? all.filter((j) => `${j.jobTitle ?? ""} ${j.company ?? ""}`.toLowerCase().includes(q)) : all;
    return sort === "best" ? [...list].sort((a, b) => (b.score ?? -1) - (a.score ?? -1)) : list;
  }, [data, query, sort]);

  async function onGapChange(gap: Gap, status: GapStatus) {
    // Show the change straight away, then save it
    mutate(
      (d) =>
        d && {
          ...d,
          jobs: d.jobs.map((j) => ({ ...j, gaps: j.gaps.map((g) => (g.id === gap.id ? { ...g, status } : g)) })),
        },
      { revalidate: false },
    );
    await apiFetch(`/gaps/${gap.id}`, { method: "PATCH", body: JSON.stringify({ status }) }).catch(() => null);
    mutate();
  }

  return (
    <div>
      <h1 className="text-4xl font-extrabold tracking-[-0.03em]">Hi {firstName}</h1>
      <p className="mt-2 text-lg text-muted-foreground">Here&apos;s how close you are to the jobs you want.</p>

      {isLoading && (
        <div className="mt-16 flex justify-center">
          <LoaderCircle className="size-6 animate-spin text-muted-foreground" aria-label="Loading" />
        </div>
      )}
      {error && (
        <p role="alert" className="mt-10 rounded-2xl bg-coral/10 px-5 py-4 font-medium text-[#c42d27]">
          We couldn&apos;t load your dashboard. Check that the Leap API is running, then refresh.
        </p>
      )}

      {data && data.stats.checks === 0 && (
        <section className="mt-10 rounded-[32px] border border-dashed border-input bg-white px-6 py-16 text-center">
          <span className="mx-auto flex size-16 items-center justify-center rounded-2xl bg-accent text-accent-foreground">
            {data.stats.resumes ? <Search className="size-7" /> : <FileUp className="size-7" />}
          </span>
          <h2 className="mt-5 text-2xl font-bold">
            {data.stats.resumes ? "Check your first job" : "Start with your resume"}
          </h2>
          <p className="mx-auto mt-2 max-w-md text-muted-foreground">
            {data.stats.resumes
              ? "Paste a job link or description and Leap checks every requirement against your resume."
              : "Add your resume and a job link. Leap checks every requirement and shows what to work on."}
          </p>
          <Link
            href="/check/new"
            className="mt-8 inline-flex items-center gap-2 rounded-full bg-primary px-7 py-3.5 font-bold text-primary-foreground shadow-[0_12px_30px_-12px_var(--primary)] transition-transform hover:scale-[1.03]"
          >
            <Plus className="size-4" strokeWidth={2.5} /> Check a job
          </Link>
        </section>
      )}

      {data && data.stats.checks > 0 && (
        <>
          <div className="mt-8 grid grid-cols-2 gap-3 md:grid-cols-4">
            <Stat value={String(data.stats.checks)} label={data.stats.checks === 1 ? "job checked" : "jobs checked"} />
            <Stat value={data.stats.avgScore != null ? `${data.stats.avgScore}%` : "–"} label="average fit" />
            <Stat value={String(data.stats.gapsOpen)} label="skills to work on" />
            <Stat value={String(data.stats.gapsClosed)} label="skills done" />
          </div>

          <section className="mt-10">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-xl font-bold">
                Your jobs <span className="text-muted-foreground">({data.jobs.length})</span>
              </h2>
              <div className="flex flex-1 flex-wrap items-center justify-end gap-2">
                {data.jobs.length > 3 && (
                  <label className="relative w-full sm:w-72">
                    <span className="sr-only">Search by role or company</span>
                    <Search className="pointer-events-none absolute left-4 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                    <input
                      value={query}
                      onChange={(e) => setQuery(e.target.value)}
                      placeholder="Search by role or company"
                      className="w-full rounded-full border border-transparent bg-white py-2.5 pl-11 pr-4 text-[15px] outline-none focus:border-primary focus:ring-4 focus:ring-primary/15"
                    />
                  </label>
                )}
                <div role="radiogroup" aria-label="Sort jobs" className="inline-flex rounded-full bg-white p-1">
                  {(
                    [
                      ["newest", "Newest"],
                      ["best", "Best fit"],
                    ] as const
                  ).map(([v, label]) => (
                    <button
                      key={v}
                      type="button"
                      role="radio"
                      aria-checked={sort === v}
                      onClick={() => setSort(v)}
                      className={cn(
                        "rounded-full px-3.5 py-1.5 text-sm font-semibold transition-colors",
                        sort === v ? "bg-foreground text-white" : "text-muted-foreground hover:text-foreground",
                      )}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <ul className="mt-5 space-y-3">
              {jobs.map((j) => (
                <JobCard key={j.id} job={j} onGapChange={onGapChange} />
              ))}
              {jobs.length === 0 && (
                <li className="rounded-3xl bg-white px-5 py-10 text-center text-muted-foreground">
                  No jobs match &ldquo;{query}&rdquo;.
                </li>
              )}
            </ul>
          </section>
        </>
      )}
    </div>
  );
}
