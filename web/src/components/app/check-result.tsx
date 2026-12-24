"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import useSWR from "swr";
import { useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Briefcase,
  Check as CheckIcon,
  CheckCircle2,
  ChevronDown,
  CircleDashed,
  Copy,
  ExternalLink,
  Hammer,
  Hash,
  LayoutList,
  LoaderCircle,
  MapPin,
  MessagesSquare,
  PenLine,
  Plus,
  RotateCcw,
  ShieldAlert,
  Sparkles,
  Trash2,
  Trophy,
  XCircle,
  type LucideIcon,
} from "lucide-react";
import { apiFetch, ApiError } from "@/lib/api";
import type { Check, Extras, Gap, GapStatus, Proof, ReqStatus, Requirement, ResumeAdvice } from "@/lib/types";
import { ScoreRing, VerdictChip, chanceBand, timeAgo } from "./score";
import { cn } from "@/lib/utils";

/* ---------- Progress while the check runs ---------- */

function Progress({ status }: { status: Check["status"] }) {
  const steps = [
    { label: "Reading your resume", done: true },
    { label: "Reading the job post", done: true },
    { label: "Checking every requirement", done: status !== "pending" },
    { label: "Writing your study plan and interview prep", done: status === "done" },
  ];
  const current = steps.findIndex((s) => !s.done);
  return (
    <ol className="mt-8 space-y-3 rounded-[32px] bg-white p-6 sm:p-8" aria-live="polite">
      {steps.map((s, i) => (
        <li key={s.label} className="flex items-center gap-3">
          {s.done ? (
            <motion.span initial={{ scale: 0.4 }} animate={{ scale: 1 }} className="text-mint">
              <CheckCircle2 className="size-5" />
            </motion.span>
          ) : i === current ? (
            <LoaderCircle className="size-5 animate-spin text-primary" />
          ) : (
            <span className="size-5 rounded-full border-2 border-border" />
          )}
          <span className={cn("font-medium", !s.done && i !== current && "text-muted-foreground")}>{s.label}</span>
        </li>
      ))}
      <li className="pt-2 text-sm text-muted-foreground">
        This usually takes under a minute with a local model. You can leave this page; the result is saved.
      </li>
    </ol>
  );
}

/* ---------- Chance of hearing back ---------- */

const advice: Record<NonNullable<Check["verdict"]>, string> = {
  apply: "Apply now. You meet what they ask for.",
  apply_with_gaps: "Apply now. Your gaps can be learned, so mention you're working on them, and use the Stand out tips below.",
  worth_a_try: "Worth a try. You're not the obvious pick, but nothing rules you out. Tailor your resume and apply.",
  not_yet: "Not yet. Close the blocking gaps first, or look for a similar role that fits better.",
};

function Chances({ check }: { check: Check }) {
  const reqs = check.result?.match?.requirements ?? [];
  if (check.chance == null || !check.verdict) return null;
  const band = chanceBand(check.chance);
  const blocking = reqs.filter((r) => r.dealBreaker && r.status !== "match");
  const learnable = reqs.filter((r) => !r.dealBreaker && r.status !== "match");
  const strengths = reqs.filter((r) => r.status === "match" && r.importance === "must");
  const exp = check.result?.match?.experience;
  const breakdown = check.result?.breakdown;
  return (
    <section className="mt-6 rounded-[32px] bg-white p-6 sm:p-8">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold">Your chances</h2>
          <p className="mt-1 text-sm text-muted-foreground">Chance of hearing back after you apply</p>
        </div>
        <p className={cn("text-right", band.tone)}>
          <span className="text-4xl font-black tabular-nums">~{check.chance}%</span>
          <span className="block text-sm font-bold">{band.label}</span>
        </p>
      </div>
      <div className="mt-4 h-2.5 overflow-hidden rounded-full bg-cloud" aria-hidden>
        <motion.div
          initial={{ width: 0 }}
          animate={{ width: `${check.chance}%` }}
          transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1] }}
          className="h-full rounded-full"
          style={{ background: band.bar }}
        />
      </div>

      <p className="mt-5 text-lg font-semibold leading-snug">{advice[check.verdict]}</p>
      {(exp?.chanceReason || check.result?.match?.outlook) && (
        <p className="mt-2 text-muted-foreground">{exp?.chanceReason || check.result?.match?.outlook}</p>
      )}

      {breakdown && <ChanceBreakdown check={check} />}

      {exp && !breakdown && (exp.workDone || exp.carriesOver.length > 0) && (
        <div className="mt-5 rounded-2xl border border-border p-4 sm:p-5">
          <p className="flex items-center gap-1.5 text-sm font-bold">
            <Briefcase className="size-4 text-primary" /> Your experience for this job
          </p>
          {exp.workDone && <p className="mt-1.5 text-sm text-muted-foreground">{exp.workDone}</p>}
          {exp.carriesOver.length > 0 && (
            <ul className="mt-3 space-y-2">
              {exp.carriesOver.map((c, i) => (
                <li key={i} className="flex flex-col gap-1 rounded-xl bg-cloud px-3.5 py-2.5 text-sm sm:flex-row sm:items-center sm:gap-2">
                  <span className="font-semibold">{c.fromWork}</span>
                  <ArrowRight className="hidden size-3.5 shrink-0 text-muted-foreground sm:block" />
                  <span className="text-muted-foreground">
                    <span className="sm:hidden">Helps with: </span>
                    {c.forJob}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      <div className="mt-5 grid gap-3 sm:grid-cols-3">
        <div className={cn("rounded-2xl p-4", blocking.length ? "bg-coral/8" : "bg-cloud")}>
          <p className={cn("flex items-center gap-1.5 text-sm font-bold", blocking.length ? "text-[#c42d27]" : "text-muted-foreground")}>
            <ShieldAlert className="size-4" /> Blocking
          </p>
          <p className="mt-1.5 text-sm">
            {blocking.length ? blocking.map((r) => r.requirement).join(", ") : "Nothing. No deal-breakers found."}
          </p>
        </div>
        <div className="rounded-2xl bg-accent/70 p-4">
          <p className="flex items-center gap-1.5 text-sm font-bold text-accent-foreground">
            <CircleDashed className="size-4" /> Not blocking
          </p>
          <p className="mt-1.5 text-sm">
            {learnable.length ? learnable.map((r) => r.requirement).join(", ") : "No other gaps."}
          </p>
        </div>
        <div className="rounded-2xl bg-mint/10 p-4">
          <p className="flex items-center gap-1.5 text-sm font-bold text-[#0f7a4c]">
            <Sparkles className="size-4" /> Your strengths
          </p>
          <p className="mt-1.5 text-sm">
            {strengths.length ? strengths.map((r) => r.requirement).join(", ") : "Not many must-haves matched yet."}
          </p>
        </div>
      </div>
      <p className="mt-4 text-xs text-muted-foreground">
        {breakdown
          ? "Worked out from your skills (50%), experience (30%) and results (20%), as shown on your resume. An estimate, not real hiring data: timing and the number of applicants also play a part."
          : exp
          ? "An estimate of how a recruiter would see your work experience for this job, not real hiring data. Timing and the number of applicants also play a part."
          : "An estimate from how well your resume matches this post, not real hiring data. Recruiters, timing and the number of applicants all play a part."}
      </p>
    </section>
  );
}

function skillsReason(reqs: Requirement[]) {
  const skills = reqs.filter((r) => r.kind === "skill" && r.proof);
  if (!skills.length) return "Based on how many requirements you meet.";
  const n = (p: Proof) => skills.filter((r) => r.proof === p).length;
  const parts = [
    n("proven") && `${n("proven")} proven with results`,
    n("used") && `${n("used")} used at work`,
    n("listed") && `${n("listed")} only listed`,
    n("missing") && `${n("missing")} missing`,
  ].filter(Boolean);
  return `Of ${skills.length} skills this job asks for: ${parts.join(", ")}.`;
}

function ChanceBreakdown({ check }: { check: Check }) {
  const b = check.result?.breakdown;
  const m = check.result?.match;
  if (!b || !m) return null;
  const rows = [
    { name: "Skills", weight: 50, value: b.skills, reason: skillsReason(m.requirements) },
    { name: "Experience", weight: 30, value: b.experience, reason: m.experience?.reason ?? "" },
    { name: "Results", weight: 20, value: b.impact, reason: m.impact?.reason ?? "" },
  ];
  const carries = m.experience?.carriesOver ?? [];
  const wins = m.impact?.examples ?? [];
  return (
    <div className="mt-5 rounded-2xl border border-border p-4 sm:p-5">
      <p className="text-sm font-bold">What your chance is based on</p>
      <ul className="mt-3 space-y-4">
        {rows.map((r) => (
          <li key={r.name}>
            <div className="flex items-baseline justify-between gap-3">
              <p className="text-[15px] font-semibold">
                {r.name} <span className="text-xs font-medium text-muted-foreground">{r.weight}% of the chance</span>
              </p>
              <p className="text-sm font-bold tabular-nums">{r.value}%</p>
            </div>
            <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-cloud" aria-hidden>
              <motion.div
                initial={{ width: 0 }}
                animate={{ width: `${r.value}%` }}
                transition={{ duration: 0.8, ease: [0.22, 1, 0.36, 1] }}
                className="h-full rounded-full bg-primary"
              />
            </div>
            {r.reason && <p className="mt-1.5 text-sm text-muted-foreground">{r.reason}</p>}
          </li>
        ))}
      </ul>
      {(carries.length > 0 || wins.length > 0) && (
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          {carries.length > 0 && (
            <div>
              <p className="flex items-center gap-1.5 text-sm font-bold">
                <Briefcase className="size-4 text-primary" /> Work that carries over
              </p>
              <ul className="mt-2 space-y-1.5">
                {carries.map((c, i) => (
                  <li key={i} className="rounded-xl bg-cloud px-3.5 py-2.5 text-sm">
                    <span className="font-semibold">{c.fromWork}</span>
                    <span className="block text-muted-foreground">Helps with: {c.forJob}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
          {wins.length > 0 && (
            <div>
              <p className="flex items-center gap-1.5 text-sm font-bold">
                <Trophy className="size-4 text-[#9a5f00]" /> Your strongest results
              </p>
              <ul className="mt-2 space-y-1.5">
                {wins.map((w, i) => (
                  <li key={i} className="rounded-xl bg-sun/12 px-3.5 py-2.5 text-sm font-semibold">
                    {w}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

/* ---------- Requirement table ---------- */

const proofLabel: Record<Proof, { label: string; className: string }> = {
  proven: { label: "Proven with results", className: "bg-mint/12 text-[#0f7a4c]" },
  used: { label: "Used at work", className: "bg-primary/10 text-primary" },
  listed: { label: "Only listed", className: "bg-sun/18 text-[#9a5f00]" },
  missing: { label: "Not on your resume", className: "bg-coral/10 text-[#c42d27]" },
};

const reqStyle: Record<ReqStatus, { icon: LucideIcon; label: string; className: string }> = {
  match: { icon: CheckCircle2, label: "Match", className: "bg-mint/12 text-[#0f7a4c]" },
  partial: { icon: CircleDashed, label: "Partly", className: "bg-sun/18 text-[#9a5f00]" },
  gap: { icon: XCircle, label: "Gap", className: "bg-coral/12 text-[#c42d27]" },
};

function Requirements({ check }: { check: Check }) {
  const reqs = check.result?.match?.requirements ?? [];
  return (
    <section className="mt-6 rounded-[32px] bg-white p-6 sm:p-8">
      <h2 className="text-xl font-bold">Requirement by requirement</h2>
      <ul className="mt-5 space-y-2">
        {reqs.map((r, i) => {
          const s = reqStyle[r.status];
          return (
            <motion.li
              key={`${r.requirement}-${i}`}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.04 }}
              className="flex items-start gap-3 rounded-2xl bg-cloud px-4 py-3.5"
            >
              <div className="min-w-0 flex-1">
                <p className="font-semibold">
                  {r.requirement}
                  {r.importance === "nice" && (
                    <span className="ml-2 inline-block whitespace-nowrap rounded-full bg-white px-2 py-0.5 align-middle text-xs font-medium text-muted-foreground">
                      nice to have
                    </span>
                  )}
                  {r.dealBreaker && (
                    <span className="ml-2 rounded-full bg-coral/12 px-2 py-0.5 align-middle text-xs font-bold text-[#c42d27]">
                      deal-breaker
                    </span>
                  )}
                </p>
                <p className="mt-0.5 text-sm text-muted-foreground">{r.evidence}</p>
                {r.kind === "skill" && r.proof && (
                  <span
                    className={cn(
                      "mt-1.5 inline-block rounded-full px-2 py-0.5 text-xs font-semibold",
                      proofLabel[r.proof].className,
                    )}
                  >
                    {proofLabel[r.proof].label}
                  </span>
                )}
              </div>
              <span className={cn("inline-flex shrink-0 items-center gap-1 rounded-full px-3 py-1 text-sm font-bold", s.className)}>
                <s.icon className="size-3.5" />
                {s.label}
              </span>
            </motion.li>
          );
        })}
      </ul>
    </section>
  );
}

/* ---------- Study plan / interview prep / resume tips ---------- */

const stepIcon: Record<Extras["studyPlan"][number]["steps"][number]["type"], LucideIcon> = {
  course: BookOpen,
  reading: BookOpen,
  project: Hammer,
  practice: Hammer,
  certificate: Trophy,
};

const gapStatuses: { value: GapStatus; label: string }[] = [
  { value: "not_started", label: "Not started" },
  { value: "learning", label: "Learning" },
  { value: "done", label: "Done" },
];

function findGap(gaps: Gap[], skill: string) {
  const k = skill.trim().toLowerCase();
  return gaps.find((g) => g.skill.trim().toLowerCase() === k) ?? gaps.find((g) => k.includes(g.skill.toLowerCase()) || g.skill.toLowerCase().includes(k));
}

function StudyPlan({ check, onGapChange }: { check: Check; onGapChange: (id: string, s: GapStatus) => void }) {
  const plan = check.result?.extras?.studyPlan ?? [];
  if (!plan.length) return <p className="text-muted-foreground">No gaps to close for this job. You&apos;re ready to apply.</p>;
  const totalWeeks = plan.reduce((s, p) => s + p.weeks, 0);
  return (
    <div>
      <p className="text-muted-foreground">
        About {totalWeeks} week{totalWeeks === 1 ? "" : "s"} to close every gap, most important first. Mark each one as you go.
      </p>
      <ol className="mt-5 space-y-3">
        {plan.map((p, i) => {
          const gap = findGap(check.gaps, p.skill);
          return (
            <li key={`${p.skill}-${i}`} className="rounded-3xl border border-border p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-muted-foreground">
                    {i + 1}. About {p.weeks} week{p.weeks === 1 ? "" : "s"}
                  </p>
                  <h3 className={cn("mt-0.5 text-lg font-bold", gap?.status === "done" && "text-muted-foreground line-through")}>
                    {p.skill}
                  </h3>
                  <p className="mt-1 text-[15px] text-muted-foreground">{p.why}</p>
                </div>
                {gap && (
                  <div role="radiogroup" aria-label={`Progress on ${p.skill}`} className="flex rounded-full bg-cloud p-1">
                    {gapStatuses.map((s) => (
                      <button
                        key={s.value}
                        type="button"
                        role="radio"
                        aria-checked={gap.status === s.value}
                        onClick={() => onGapChange(gap.id, s.value)}
                        className={cn(
                          "rounded-full px-3 py-1.5 text-xs font-bold transition-colors",
                          gap.status === s.value
                            ? s.value === "done"
                              ? "bg-mint text-white"
                              : "bg-white text-foreground shadow-sm"
                            : "text-muted-foreground hover:text-foreground",
                        )}
                      >
                        {s.label}
                      </button>
                    ))}
                  </div>
                )}
              </div>
              <ul className="mt-4 space-y-2">
                {p.steps.map((st, j) => {
                  const Icon = stepIcon[st.type] ?? BookOpen;
                  return (
                    <li key={j} className="flex items-start gap-3 rounded-2xl bg-cloud px-4 py-3 sm:items-center">
                      <Icon className="mt-1 size-4 shrink-0 text-primary sm:mt-0" />
                      <div className="min-w-0 flex-1 sm:flex sm:items-center sm:gap-4">
                        <p className="text-[15px] font-medium sm:flex-1">{st.title}</p>
                        {st.resource && (
                          <p className="mt-0.5 text-sm text-muted-foreground sm:mt-0 sm:max-w-[45%] sm:text-right">{st.resource}</p>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ul>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

function InterviewPrep({ extras }: { extras: Extras }) {
  const [open, setOpen] = useState<number | null>(0);
  return (
    <div>
      <ul className="space-y-2">
        {extras.interviewQuestions.map((q, i) => {
          const isOpen = open === i;
          return (
            <li key={i} className="rounded-3xl border border-border">
              <button
                type="button"
                aria-expanded={isOpen}
                onClick={() => setOpen(isOpen ? null : i)}
                className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left font-semibold"
              >
                {q.question}
                <ChevronDown className={cn("size-4 shrink-0 transition-transform", isOpen && "rotate-180")} />
              </button>
              <AnimatePresence initial={false}>
                {isOpen && (
                  <motion.div
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: "auto", opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    className="overflow-hidden"
                  >
                    <div className="space-y-3 px-5 pb-5">
                      <p className="text-[15px] text-muted-foreground">
                        <span className="font-semibold text-foreground">Why they ask: </span>
                        {q.why}
                      </p>
                      <p className="rounded-2xl bg-accent px-4 py-3 text-[15px]">
                        <span className="font-semibold">How to answer: </span>
                        {q.answerHint}
                      </p>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </li>
          );
        })}
      </ul>
      {extras.askThem.length > 0 && (
        <div className="mt-6 rounded-3xl bg-cloud p-5">
          <h3 className="font-bold">Questions to ask them</h3>
          <ul className="mt-3 space-y-2">
            {extras.askThem.map((q) => (
              <li key={q} className="flex gap-2.5 text-[15px]">
                <CheckIcon className="mt-0.5 size-4 shrink-0 text-primary" />
                {q}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

function StandOut({ advice }: { advice: ResumeAdvice }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(advice.summary);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      /* clipboard blocked: the text is still on screen to copy by hand */
    }
  };
  const heading = "text-[15px] font-bold";
  return (
    <div className="space-y-7">
      {advice.summary && (
        <section>
          <div className="flex items-center justify-between gap-3">
            <h3 className={heading}>A profile for the top of your resume</h3>
            <button
              type="button"
              onClick={copy}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-cloud px-3 py-1.5 text-sm font-semibold transition-colors hover:bg-accent"
            >
              {copied ? <CheckIcon className="size-4 text-[#0f7a4c]" /> : <Copy className="size-4" />}
              {copied ? "Copied" : "Copy"}
            </button>
          </div>
          <p className="mt-2 rounded-2xl bg-cloud p-4 text-[15px] leading-relaxed">{advice.summary}</p>
        </section>
      )}

      {advice.bullets.length > 0 && (
        <section>
          <h3 className={heading}>Stronger lines</h3>
          <p className="mt-1 text-sm text-muted-foreground">Lead with the skill, end with the result.</p>
          <ul className="mt-3 space-y-3">
            {advice.bullets.map((t, i) => (
              <li key={i} className="rounded-2xl border border-border p-4">
                <p className="text-sm text-muted-foreground line-through decoration-coral/60">{t.before}</p>
                <p className="mt-1.5 text-[15px] font-semibold">{t.after}</p>
                {t.addNumber && (
                  <p className="mt-2 inline-flex items-start gap-1.5 rounded-xl bg-sun/12 px-2.5 py-1.5 text-sm text-[#7a4b00]">
                    <Hash className="mt-0.5 size-3.5 shrink-0" />
                    <span>Add a number: {t.addNumber}</span>
                  </p>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}

      {advice.keywords.length > 0 && (
        <section>
          <h3 className={heading}>Use the job post&apos;s words</h3>
          <p className="mt-1 text-sm text-muted-foreground">
            Many companies filter resumes by keywords. You have these skills, but call them something else.
          </p>
          <ul className="mt-3 flex flex-wrap gap-2">
            {advice.keywords.map((k, i) => (
              <li key={i} className="rounded-2xl bg-primary/8 px-3 py-2 text-sm">
                <span className="font-semibold text-primary">{k.word}</span>
                <span className="text-muted-foreground"> instead of “{k.youHave}”</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {advice.layout.length > 0 && (
        <section>
          <h3 className={heading}>Order and layout</h3>
          <ul className="mt-2 space-y-1.5">
            {advice.layout.map((l, i) => (
              <li key={i} className="flex gap-2 text-[15px]">
                <LayoutList className="mt-1 size-4 shrink-0 text-primary" /> {l}
              </li>
            ))}
          </ul>
        </section>
      )}

      {advice.local.length > 0 && (
        <section>
          <h3 className={heading}>South African tips</h3>
          <ul className="mt-2 space-y-1.5">
            {advice.local.map((l, i) => (
              <li key={i} className="flex gap-2 text-[15px]">
                <MapPin className="mt-1 size-4 shrink-0 text-primary" /> {l}
              </li>
            ))}
          </ul>
        </section>
      )}

      <p className="text-sm text-muted-foreground">
        Leap only rewords what&apos;s on your resume. It never adds skills, numbers or jobs you don&apos;t have.
      </p>
    </div>
  );
}

function ResumeTips({ extras }: { extras: Extras }) {
  if (extras.resume) return <StandOut advice={extras.resume} />;
  if (!extras.resumeTips?.length) return <p className="text-muted-foreground">Your resume already reads well for this job.</p>;
  return (
    <ul className="space-y-3">
      {extras.resumeTips.map((t, i) => (
        <li key={i} className="rounded-3xl border border-border p-5">
          <p className="text-[15px] text-muted-foreground line-through decoration-coral/60">{t.before}</p>
          <p className="mt-2 text-[17px] font-semibold">{t.after}</p>
          <p className="mt-2 text-sm text-muted-foreground">{t.why}</p>
        </li>
      ))}
      <li className="px-1 text-sm text-muted-foreground">
        Leap only rewords experience that&apos;s on your resume. It never adds skills you don&apos;t have.
      </li>
    </ul>
  );
}

type Tab = "plan" | "prep" | "tips";

function NextSteps({ check, onGapChange }: { check: Check; onGapChange: (id: string, s: GapStatus) => void }) {
  const extras = check.result?.extras;
  const [tab, setTab] = useState<Tab>(check.verdict === "apply" ? "prep" : "plan");
  const tabs: { id: Tab; label: string; short: string; icon: LucideIcon }[] = [
    { id: "plan", label: "Study plan", short: "Study", icon: BookOpen },
    { id: "prep", label: "Interview prep", short: "Interview", icon: MessagesSquare },
    { id: "tips", label: "Make your resume stand out", short: "Stand out", icon: PenLine },
  ];
  return (
    <section className="mt-6 rounded-[32px] bg-white p-6 sm:p-8">
      <h2 className="text-xl font-bold">What to do next</h2>
      {!extras ? (
        check.status === "matched" ? (
          <p className="mt-4 inline-flex items-center gap-2 text-muted-foreground">
            <LoaderCircle className="size-4 animate-spin" /> Writing your study plan, interview prep and resume advice…
          </p>
        ) : (
          <p className="mt-4 text-muted-foreground">{check.error ?? "Nothing to show here yet."}</p>
        )
      ) : (
        <>
          <div role="tablist" aria-label="Next steps" className="mt-5 flex w-full rounded-full bg-cloud p-1.5 sm:inline-flex sm:w-auto">
            {tabs.map((t) => (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={tab === t.id}
                aria-label={t.label}
                onClick={() => setTab(t.id)}
                className={cn(
                  "relative inline-flex flex-1 items-center justify-center gap-2 rounded-full px-2 py-2 text-[15px] font-semibold transition-colors sm:flex-none sm:px-4",
                  tab === t.id ? "text-foreground" : "text-muted-foreground hover:text-foreground",
                )}
              >
                {tab === t.id && <motion.span layoutId="next-tab" className="absolute inset-0 rounded-full bg-white shadow-sm" />}
                <t.icon className="relative hidden size-4 sm:block" />
                <span className="relative sm:hidden">{t.short}</span>
                <span className="relative hidden sm:inline">{t.label}</span>
              </button>
            ))}
          </div>
          <div className="mt-6">
            {tab === "plan" && <StudyPlan check={check} onGapChange={onGapChange} />}
            {tab === "prep" && <InterviewPrep extras={extras} />}
            {tab === "tips" && <ResumeTips extras={extras} />}
          </div>
        </>
      )}
    </section>
  );
}

/* ---------- Page ---------- */

export function CheckResult() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { data, error, mutate } = useSWR<{ analysis: Check }>(`/analyses/${id}`, {
    refreshInterval: (d) => (d && (d.analysis.status === "pending" || d.analysis.status === "matched") ? 1500 : 0),
  });
  const [working, setWorking] = useState<"retry" | "delete" | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const check = data?.analysis;

  async function onGapChange(gapId: string, status: GapStatus) {
    mutate(
      (d) => d && { analysis: { ...d.analysis, gaps: d.analysis.gaps.map((g) => (g.id === gapId ? { ...g, status } : g)) } },
      { revalidate: false },
    );
    await apiFetch(`/gaps/${gapId}`, { method: "PATCH", body: JSON.stringify({ status }) }).catch(() => mutate());
  }

  async function retry() {
    setWorking("retry");
    setActionError(null);
    try {
      await apiFetch(`/analyses/${id}/retry`, { method: "POST", body: "{}" });
      await mutate();
    } catch (err) {
      setActionError(err instanceof ApiError ? err.message : "Couldn't start the check again.");
    } finally {
      setWorking(null);
    }
  }

  async function remove() {
    if (!confirm("Delete this check? Its study plan and progress go too.")) return;
    setWorking("delete");
    await apiFetch(`/analyses/${id}`, { method: "DELETE" }).catch(() => null);
    router.replace("/dashboard");
  }

  if (error) {
    return (
      <div className="mx-auto max-w-3xl text-center">
        <h1 className="text-3xl font-extrabold">We couldn&apos;t find that check</h1>
        <p className="mt-2 text-muted-foreground">{error instanceof ApiError ? error.message : "Try again from your dashboard."}</p>
        <Link href="/dashboard" className="mt-6 inline-block rounded-full bg-foreground px-6 py-3 font-semibold text-white">
          Back to dashboard
        </Link>
      </div>
    );
  }
  if (!check) {
    return (
      <div className="flex justify-center py-20">
        <LoaderCircle className="size-6 animate-spin text-muted-foreground" aria-label="Loading" />
      </div>
    );
  }

  const match = check.result?.match;
  const running = check.status === "pending" || check.status === "matched";

  return (
    <div className="mx-auto max-w-3xl">
      <div className="flex items-center justify-between gap-3">
        <Link href="/dashboard" className="inline-flex items-center gap-1.5 text-[15px] font-semibold text-muted-foreground hover:text-foreground">
          <ArrowLeft className="size-4" /> Dashboard
        </Link>
        {!running && (
          <button
            type="button"
            onClick={remove}
            disabled={working !== null}
            className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-semibold text-muted-foreground transition-colors hover:bg-coral/10 hover:text-[#c42d27] disabled:opacity-60"
          >
            <Trash2 className="size-4" /> Delete
          </button>
        )}
      </div>

      <div className="mt-4 flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <h1 className="text-3xl font-extrabold tracking-[-0.03em] sm:text-4xl">{check.jobTitle ?? "Checking the job…"}</h1>
          <p className="mt-1.5 text-muted-foreground">
            {[check.company, `checked ${timeAgo(check.createdAt)}`].filter(Boolean).join(", ")}
            {check.jobUrl && /^https?:\/\//i.test(check.jobUrl) && (
              <>
                {" "}
                <a href={check.jobUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 font-semibold text-primary hover:underline">
                  View job post <ExternalLink className="size-3.5" />
                </a>
              </>
            )}
          </p>
        </div>
        {!running && (
          <div className="flex flex-wrap gap-2">
            <Link
              href="/check/new"
              className="inline-flex items-center gap-1.5 rounded-full bg-primary px-4 py-2.5 text-sm font-bold text-primary-foreground transition-transform hover:scale-[1.03]"
            >
              <Plus className="size-4" strokeWidth={2.5} /> Check another job
            </Link>
            <button
              type="button"
              onClick={retry}
              disabled={working !== null}
              className="inline-flex items-center gap-1.5 rounded-full bg-white px-4 py-2.5 text-sm font-semibold transition-colors hover:bg-white/70 disabled:opacity-60"
            >
              {working === "retry" ? <LoaderCircle className="size-4 animate-spin" /> : <RotateCcw className="size-4" />} Check again
            </button>
          </div>
        )}
      </div>

      {actionError && (
        <p role="alert" className="mt-4 rounded-2xl bg-coral/10 px-5 py-3 font-medium text-[#c42d27]">
          {actionError}
        </p>
      )}

      {check.status === "failed" ? (
        <section className="mt-8 rounded-[32px] bg-white p-6 sm:p-8">
          <h2 className="text-xl font-bold">This check didn&apos;t finish</h2>
          <p className="mt-2 text-muted-foreground">{check.error}</p>
          <button
            type="button"
            onClick={retry}
            disabled={working !== null}
            className="mt-5 inline-flex items-center gap-2 rounded-full bg-primary px-6 py-3 font-bold text-primary-foreground disabled:opacity-60"
          >
            {working === "retry" ? <LoaderCircle className="size-4 animate-spin" /> : <RotateCcw className="size-4" />} Try again
          </button>
        </section>
      ) : !match ? (
        <Progress status={check.status} />
      ) : (
        <>
          <motion.section
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="mt-8 flex flex-col gap-5 rounded-[32px] bg-white p-6 sm:flex-row sm:items-center sm:p-8"
          >
            <ScoreRing value={check.score} size={112} stroke={10} />
            <div className="min-w-0">
              <VerdictChip verdict={check.verdict} className="text-sm" />
              <p className="mt-3 text-lg leading-relaxed">{match.summary}</p>
            </div>
          </motion.section>
          <Chances check={check} />
          <Requirements check={check} />
          <NextSteps check={check} onGapChange={onGapChange} />
        </>
      )}


      <details className="mt-6 rounded-[32px] bg-white p-6 sm:p-8">
        <summary className="cursor-pointer font-bold">The job post we read</summary>
        <p className="mt-4 whitespace-pre-line text-[15px] leading-relaxed text-muted-foreground">{check.jobText}</p>
      </details>
      {!running && (
        <div className="mt-8 flex justify-center">
          <Link
            href="/check/new"
            className="inline-flex items-center gap-2 rounded-full bg-primary px-7 py-3.5 font-bold text-primary-foreground shadow-[0_12px_30px_-12px_var(--primary)] transition-transform hover:scale-[1.03]"
          >
            <Plus className="size-4" strokeWidth={2.5} /> Check another job
          </Link>
        </div>
      )}
      {check.model && <p className="mt-4 text-center text-xs text-muted-foreground">Checked with {check.model}</p>}
    </div>
  );
}
