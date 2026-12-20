"use client";

import Link from "next/link";
import useSWR from "swr";
import { useMemo, useState } from "react";
import { Building2, CheckCircle2, ChevronRight, Circle, CircleDashed, FileUp, LoaderCircle, Plus, Search } from "lucide-react";
import { useSession } from "@/lib/auth-client";
import { apiFetch } from "@/lib/api";
import type { CheckSummary, Dashboard, GapStatus } from "@/lib/types";
import { ScoreRing, VerdictChip, timeAgo } from "./score";
import { cn } from "@/lib/utils";

const next: Record<GapStatus, GapStatus> = { not_started: "learning", learning: "done", done: "not_started" };
const statusLabel: Record<GapStatus, string> = { not_started: "Not started", learning: "Learning", done: "Done" };

function StatusIcon({ status }: { status: GapStatus }) {
  if (status === "done") return <CheckCircle2 className="size-5 text-mint" />;
  if (status === "learning") return <CircleDashed className="size-5 text-primary" />;
  return <Circle className="size-5 text-muted-foreground/60" />;
}

function Stat({ value, label }: { value: string; label: string }) {
  return (
    <div className="rounded-3xl bg-white p-5">
      <p className="text-3xl font-extrabold tabular-nums tracking-tight">{value}</p>
      <p className="mt-1 text-sm text-muted-foreground">{label}</p>
    </div>
  );
}

type Sort = "newest" | "best";

function JobsList({ jobs }: { jobs: CheckSummary[] }) {
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<Sort>("newest");

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = q
      ? jobs.filter((j) => `${j.jobTitle ?? ""} ${j.company ?? ""}`.toLowerCase().includes(q))
      : jobs;
    return sort === "best" ? [...list].sort((a, b) => (b.score ?? -1) - (a.score ?? -1)) : list;
  }, [jobs, query, sort]);

  return (
    <section>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-xl font-bold">
          Your jobs <span className="text-muted-foreground">({jobs.length})</span>
        </h2>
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

      {jobs.length > 3 && (
        <label className="relative mt-4 block">
          <span className="sr-only">Search by role or company</span>
          <Search className="pointer-events-none absolute left-4 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by role or company"
            className="w-full rounded-2xl border border-transparent bg-white py-3 pl-11 pr-4 text-[15px] outline-none focus:border-primary focus:ring-4 focus:ring-primary/15"
          />
        </label>
      )}

      <ul className="mt-4 overflow-hidden rounded-3xl bg-white">
        {shown.map((r) => {
          const running = r.status === "pending" || r.status === "matched";
          return (
            <li key={r.id} className="border-b border-border last:border-0">
              <Link href={`/check/${r.id}`} className="flex items-center gap-4 px-4 py-3.5 transition-colors hover:bg-cloud/60 sm:px-5">
                {r.status === "failed" ? (
                  <span className="flex size-12 shrink-0 items-center justify-center rounded-full bg-coral/10 text-[11px] font-bold text-[#c42d27]">
                    Failed
                  </span>
                ) : (
                  <ScoreRing value={r.status === "pending" ? null : r.score} size={48} stroke={5} />
                )}
                <div className="min-w-0 flex-1">
                  <p className="truncate font-bold">{r.jobTitle ?? "Reading the job post…"}</p>
                  <p className="flex items-center gap-1.5 truncate text-sm text-muted-foreground">
                    <Building2 className="size-3.5 shrink-0" />
                    <span className="truncate">{r.company || "Company not listed"}</span>
                  </p>
                </div>
                <div className="hidden shrink-0 flex-col items-end gap-1 sm:flex">
                  {running ? (
                    <span className="inline-flex items-center gap-1.5 text-sm font-medium text-muted-foreground">
                      <LoaderCircle className="size-4 animate-spin" /> Checking
                    </span>
                  ) : (
                    <VerdictChip verdict={r.verdict} />
                  )}
                  <span className="text-xs text-muted-foreground">{timeAgo(r.createdAt)}</span>
                </div>
                <ChevronRight className="size-4 shrink-0 text-muted-foreground" />
              </Link>
            </li>
          );
        })}
        {shown.length === 0 && (
          <li className="px-5 py-8 text-center text-muted-foreground">No jobs match &ldquo;{query}&rdquo;.</li>
        )}
      </ul>
    </section>
  );
}

export function DashboardView() {
  const { data: session } = useSession();
  const { data, error, isLoading, mutate } = useSWR<Dashboard>("/dashboard", {
    // Keep refreshing while a check is still running
    refreshInterval: (d) => (d?.jobs.some((r) => r.status === "pending" || r.status === "matched") ? 2000 : 0),
  });
  const [busy, setBusy] = useState<string | null>(null);
  const firstName = session?.user.name.split(" ")[0] ?? "";

  async function cycle(skill: Dashboard["skills"][number]) {
    const status = next[skill.status];
    setBusy(skill.skill);
    // Optimistic: show the new status straight away
    mutate(
      (d) => d && { ...d, skills: d.skills.map((s) => (s.skill === skill.skill ? { ...s, status } : s)) },
      { revalidate: false },
    );
    await Promise.all(skill.ids.map((id) => apiFetch(`/gaps/${id}`, { method: "PATCH", body: JSON.stringify({ status }) })));
    await mutate();
    setBusy(null);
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
              ? "Paste a job link and Leap checks every requirement against your resume."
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
            <Stat value={String(data.stats.gapsClosed)} label="gaps closed" />
          </div>

          <div className="mt-10 grid gap-8 lg:grid-cols-[1.4fr_1fr]">
            <JobsList jobs={data.jobs} />

            <section>
              <h2 className="text-xl font-bold">Skills to work on</h2>
              <p className="mt-1 text-sm text-muted-foreground">Tap a skill to mark it as learning, then done.</p>
              {data.skills.length === 0 ? (
                <p className="mt-4 rounded-3xl bg-white p-5 text-muted-foreground">
                  No gaps yet. Nice. Check more jobs to see what to learn next.
                </p>
              ) : (
                <ul className="mt-4 overflow-hidden rounded-3xl bg-white">
                  {data.skills.map((s) => (
                    <li key={s.skill} className="border-b border-border last:border-0">
                      <button
                        type="button"
                        onClick={() => cycle(s)}
                        disabled={busy === s.skill}
                        className="flex w-full items-center gap-3 px-5 py-3.5 text-left transition-colors hover:bg-cloud/60"
                      >
                        <StatusIcon status={s.status} />
                        <span className={cn("min-w-0 flex-1 truncate font-medium", s.status === "done" && "text-muted-foreground line-through")}>
                          {s.skill}
                        </span>
                        <span className="shrink-0 text-xs text-muted-foreground">
                          {s.jobs > 1 ? `${s.jobs} jobs` : statusLabel[s.status]}
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>
        </>
      )}
    </div>
  );
}
