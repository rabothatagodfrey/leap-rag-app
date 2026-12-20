"use client";

import { AnimatePresence, animate, motion, useReducedMotion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { RotateCcw } from "lucide-react";
import { cn } from "@/lib/utils";

type Status = "match" | "partial" | "gap";

const rows: { need: string; evidence: string; status: Status }[] = [
  { need: "SQL, 2+ years", evidence: "2 years writing reports at Bluegum Retail", status: "match" },
  { need: "Power BI dashboards", evidence: "Built the monthly sales dashboard", status: "match" },
  { need: "Python with pandas", evidence: "One university project", status: "partial" },
  { need: "Presenting to managers", evidence: "Weekly stock reviews with store leads", status: "match" },
  { need: "AWS cloud certificate", evidence: "Not on your resume", status: "gap" },
];

const statusStyle: Record<Status, { label: string; className: string }> = {
  match: { label: "Match", className: "bg-mint/12 text-[#0f7a4c]" },
  partial: { label: "Partly", className: "bg-sun/18 text-[#9a5f00]" },
  gap: { label: "Gap", className: "bg-coral/12 text-[#c42d27]" },
};

const SCORE = 74;
const STEP_MS = 650;

function ScoreRing({ value }: { value: number }) {
  const r = 34;
  const c = 2 * Math.PI * r;
  return (
    <div className="relative size-24 shrink-0">
      <svg viewBox="0 0 80 80" className="size-full -rotate-90">
        <circle cx="40" cy="40" r={r} fill="none" stroke="var(--cloud)" strokeWidth="8" />
        <circle
          cx="40"
          cy="40"
          r={r}
          fill="none"
          stroke="var(--primary)"
          strokeWidth="8"
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c - (c * value) / 100}
          style={{ transition: "stroke-dashoffset 120ms linear" }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="text-2xl font-extrabold tabular-nums">{value}%</span>
        <span className="text-[11px] font-medium text-muted-foreground">fit</span>
      </div>
    </div>
  );
}

export function MatchDemo() {
  const reduce = useReducedMotion();
  const [shownState, setShown] = useState(0);
  const [scoreState, setScore] = useState(0);
  const [run, setRun] = useState(0);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);

  useEffect(() => {
    if (reduce) return;
    timers.current.forEach(clearTimeout);
    timers.current = rows.map((_, i) =>
      setTimeout(() => setShown(i + 1), 500 + i * STEP_MS),
    );
    const controls = animate(0, SCORE, {
      duration: (rows.length * STEP_MS) / 1000,
      delay: 0.5,
      ease: "easeOut",
      onUpdate: (v) => setScore(Math.round(v)),
    });
    return () => {
      timers.current.forEach(clearTimeout);
      controls.stop();
    };
  }, [run, reduce]);

  // With reduced motion, skip the animation and show the finished result
  const shown = reduce ? rows.length : shownState;
  const score = reduce ? SCORE : scoreState;
  const done = shown === rows.length;

  const replay = () => {
    setShown(0);
    setScore(0);
    setRun((n) => n + 1);
  };

  return (
    <div className="relative mx-auto w-full max-w-xl">
      <div className="rounded-[28px] border border-border bg-white p-5 shadow-[0_30px_80px_-30px_rgba(27,29,36,0.25)] sm:p-7">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-sm text-muted-foreground">Checking your resume against</p>
            <p className="mt-0.5 text-lg font-bold">Junior Data Analyst, Bluegum Retail</p>
          </div>
          <ScoreRing value={score} />
        </div>

        <ul className="mt-5 space-y-2" aria-live="polite">
          {rows.map((row, i) => {
            const visible = i < shown;
            const s = statusStyle[row.status];
            return (
              <li
                key={row.need}
                className={cn(
                  "flex items-center justify-between gap-3 rounded-2xl px-4 py-3 transition-colors duration-300",
                  visible ? "bg-cloud" : "bg-cloud/40",
                )}
              >
                <div className="min-w-0">
                  <p className={cn("font-semibold transition-opacity", !visible && "opacity-40")}>
                    {row.need}
                  </p>
                  <p
                    className={cn(
                      "truncate text-sm text-muted-foreground transition-opacity duration-300",
                      visible ? "opacity-100" : "opacity-0",
                    )}
                  >
                    {row.evidence}
                  </p>
                </div>
                <AnimatePresence>
                  {visible && (
                    <motion.span
                      initial={reduce ? false : { scale: 0.4, opacity: 0 }}
                      animate={{ scale: 1, opacity: 1 }}
                      transition={{ type: "spring", stiffness: 500, damping: 22 }}
                      className={cn("shrink-0 rounded-full px-3 py-1 text-sm font-bold", s.className)}
                    >
                      {s.label}
                    </motion.span>
                  )}
                </AnimatePresence>
              </li>
            );
          })}
        </ul>

        <div className="mt-5 flex min-h-12 items-center justify-between gap-3">
          <AnimatePresence mode="wait">
            {done ? (
              <motion.p
                key="verdict"
                initial={reduce ? false : { y: 8, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                className="text-[15px]"
              >
                <span className="font-bold">Apply.</span>{" "}
                <span className="text-muted-foreground">Close 2 gaps first to stand out.</span>
              </motion.p>
            ) : (
              <motion.p key="working" exit={{ opacity: 0 }} className="text-[15px] text-muted-foreground">
                Reading the job post…
              </motion.p>
            )}
          </AnimatePresence>
          {!reduce && done && (
            <button
              type="button"
              onClick={replay}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-semibold text-muted-foreground transition-colors hover:bg-cloud hover:text-foreground"
            >
              <RotateCcw className="size-3.5" /> Replay
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
