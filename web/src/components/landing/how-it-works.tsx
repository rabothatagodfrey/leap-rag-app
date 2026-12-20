"use client";

/*
  How it works: a pinned product tour. On desktop the section holds still while
  the page scrolls; numbered steps fill a progress line and one app screen
  changes state, with a ring moving to the part that matters.
  Modelled on designlang.app's "pinned-product-tour"; our own implementation.
*/

import {
  animate,
  AnimatePresence,
  motion,
  useMotionValueEvent,
  useReducedMotion,
  useScroll,
  useTransform,
  type MotionValue,
} from "motion/react";
import { useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { FileText, Link2, CheckCircle2, CircleDashed, XCircle } from "lucide-react";
import { cn } from "@/lib/utils";

const steps = [
  {
    title: "Add your resume",
    body: "Upload a PDF or Word file. Leap reads your experience, skills and qualifications.",
  },
  {
    title: "Paste a job link",
    body: "Any job post works. If a site won't load, paste the job text instead.",
  },
  {
    title: "Get your answer",
    body: "Every requirement is checked against your resume, with a fit score and a clear verdict.",
  },
];

/* ---------- The three app screens ---------- */

function Target({ show, children, className }: { show?: boolean; children: ReactNode; className?: string }) {
  // data-tour-target marks the part the moving ring goes to.
  // `show` draws a fixed ring instead (used on phones, where nothing moves).
  return (
    <div data-tour-target className={cn("rounded-2xl", show && "ring-2 ring-primary ring-offset-2", className)}>
      {children}
    </div>
  );
}

function ResumeScreen({ ring }: { ring?: boolean }) {
  return (
    <div className="space-y-4">
      <p className="text-sm font-semibold">Your resume</p>
      <div className="rounded-2xl border-2 border-dashed border-input bg-cloud/60 p-5 text-center text-sm text-muted-foreground">
        Drop a PDF or Word file here
      </div>
      <Target show={ring}>
        <div className="flex items-center gap-3 rounded-2xl border border-border bg-white p-3.5">
          <span className="flex size-10 items-center justify-center rounded-xl bg-accent text-accent-foreground">
            <FileText className="size-5" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold">Thandi_Mokoena_Resume.pdf</p>
            <p className="text-xs text-muted-foreground">2 pages, read just now</p>
          </div>
          <CheckCircle2 className="size-5 text-mint" />
        </div>
      </Target>
      <div className="grid grid-cols-3 gap-2 text-center">
        {[
          ["2 yrs", "experience"],
          ["9", "skills found"],
          ["NQF 6", "diploma"],
        ].map(([big, small]) => (
          <div key={small} className="rounded-2xl bg-cloud px-2 py-3">
            <p className="text-lg font-extrabold">{big}</p>
            <p className="text-xs text-muted-foreground">{small}</p>
          </div>
        ))}
      </div>
    </div>
  );
}

function JobScreen({ ring }: { ring?: boolean }) {
  return (
    <div className="space-y-4">
      <p className="text-sm font-semibold">Job post</p>
      <Target show={ring}>
        <div className="flex items-center gap-2.5 rounded-2xl border border-primary/40 bg-white px-3.5 py-3">
          <Link2 className="size-4 shrink-0 text-primary" />
          <span className="truncate text-sm">careers.bluegumretail.co.za/junior-data-analyst</span>
        </div>
      </Target>
      <div className="rounded-2xl bg-cloud p-4">
        <p className="text-sm font-bold">Junior Data Analyst, Bluegum Retail</p>
        <p className="mt-0.5 text-xs text-muted-foreground">6 requirements found</p>
        <div className="mt-3 flex flex-wrap gap-1.5">
          {["SQL, 2+ years", "Power BI", "Python", "Presenting", "AWS certificate", "Diploma"].map((r) => (
            <span key={r} className="rounded-full bg-white px-2.5 py-1 text-xs font-medium">
              {r}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}

function ResultScreen({ ring }: { ring?: boolean }) {
  const rows: [string, "match" | "partial" | "gap"][] = [
    ["SQL, 2+ years", "match"],
    ["Python", "partial"],
    ["AWS certificate", "gap"],
  ];
  const icon = {
    match: <CheckCircle2 className="size-4 text-mint" />,
    partial: <CircleDashed className="size-4 text-sun" />,
    gap: <XCircle className="size-4 text-coral" />,
  };
  return (
    <div className="space-y-4">
      <Target show={ring}>
        <div className="flex items-center gap-4 rounded-2xl bg-accent p-4">
          <span className="text-4xl font-black tabular-nums text-accent-foreground">74%</span>
          <div>
            <p className="font-bold">Apply.</p>
            <p className="text-sm text-muted-foreground">Close 2 gaps first to stand out.</p>
          </div>
        </div>
      </Target>
      <ul className="space-y-1.5">
        {rows.map(([r, s]) => (
          <li key={r} className="flex items-center justify-between rounded-xl bg-cloud px-3.5 py-2.5 text-sm">
            <span className="font-medium">{r}</span>
            {icon[s]}
          </li>
        ))}
      </ul>
      <div className="grid grid-cols-2 gap-2">
        <span className="rounded-full bg-foreground py-2.5 text-center text-sm font-semibold text-white">Study plan</span>
        <span className="rounded-full bg-cloud py-2.5 text-center text-sm font-semibold">Interview prep</span>
      </div>
    </div>
  );
}

const screens = [ResumeScreen, JobScreen, ResultScreen];

function AppWindow({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div
      className={cn(
        "overflow-hidden rounded-[28px] border border-border bg-white shadow-[0_30px_80px_-30px_rgba(27,29,36,0.3)]",
        className,
      )}
    >
      <div className="flex items-center gap-2 border-b border-border px-5 py-3.5">
        <span className="size-2.5 rounded-full bg-[#ff5f57]" />
        <span className="size-2.5 rounded-full bg-[#febc2e]" />
        <span className="size-2.5 rounded-full bg-[#28c840]" />
        <span className="ml-3 text-xs font-medium text-muted-foreground">Leap, check a job</span>
      </div>
      {children}
    </div>
  );
}

/* ---------- Desktop: pinned tour ---------- */

const STICK_TOP = 96; // matches top-24, just under the nav

function StepLine({ progress, index }: { progress: MotionValue<number>; index: number }) {
  // How much of this step's segment is filled, 0 to 1
  const fill = useTransform(progress, (v) => Math.min(1, Math.max(0, v * steps.length - index)));
  return (
    <span aria-hidden className="absolute inset-y-0 left-0 w-0.5 overflow-hidden rounded-full bg-border">
      <motion.span style={{ scaleY: fill }} className="block h-full w-full origin-top bg-primary" />
    </span>
  );
}

function PinnedTour() {
  const reduce = useReducedMotion();
  const sectionRef = useRef<HTMLDivElement>(null);
  const bodyRef = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(0);
  const [ring, setRing] = useState<{ x: number; y: number; w: number; h: number } | null>(null);
  const { scrollYProgress } = useScroll({ target: sectionRef, offset: [`start ${STICK_TOP}px`, "end end"] });

  useMotionValueEvent(scrollYProgress, "change", (v) => {
    setActive(Math.min(steps.length - 1, Math.max(0, Math.floor(v * steps.length))));
  });

  // Move the ring to the highlighted part of the current screen.
  // offsetLeft/Top ignore the slide transform, so we get the settled position.
  useLayoutEffect(() => {
    const body = bodyRef.current;
    if (!body) return;
    const measure = () => {
      const el = body.querySelector<HTMLElement>(`[data-screen="${active}"] [data-tour-target]`);
      if (!el) return;
      let x = 0;
      let y = 0;
      let node: HTMLElement | null = el;
      while (node && node !== body) {
        x += node.offsetLeft;
        y += node.offsetTop;
        node = node.offsetParent as HTMLElement | null;
      }
      setRing({ x, y, w: el.offsetWidth, h: el.offsetHeight });
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(body);
    return () => ro.disconnect();
  }, [active]);

  const goTo = (i: number) => {
    const el = sectionRef.current;
    if (!el) return;
    // Progress runs from "top of the tour at STICK_TOP" to "bottom of the tour at the bottom of the screen"
    const start = el.getBoundingClientRect().top + window.scrollY - STICK_TOP;
    const span = el.offsetHeight - window.innerHeight + STICK_TOP;
    const target = start + (span * (i + 0.5)) / steps.length;
    if (reduce) {
      window.scrollTo({ top: target, behavior: "instant" });
      return;
    }
    // Drive the scroll ourselves: the browser's smooth scroll gets cancelled
    // part-way when the step text expands and collapses during the jump.
    animate(window.scrollY, target, {
      duration: 0.8,
      ease: [0.22, 1, 0.36, 1],
      onUpdate: (v) => window.scrollTo({ top: v, behavior: "instant" }),
    });
  };

  const Screen = screens[active];

  return (
    <div ref={sectionRef} className="relative h-[230vh] [overflow-anchor:none]">
      {/* Sticks just under the nav at its natural height, so there is no empty band above or below it */}
      <div className="sticky top-24">
        <div className="mx-auto grid w-full max-w-6xl grid-cols-[0.9fr_1.1fr] items-center gap-16 px-5">
          <div>
            <p className="text-[15px] font-medium text-muted-foreground">How it works</p>
            <h2 className="mt-3 max-w-md text-5xl font-extrabold tracking-[-0.03em]">
              Three steps. About a minute.
            </h2>
            <ol className="mt-10 space-y-2">
              {steps.map((s, i) => {
                const isActive = i === active;
                return (
                  <li key={s.title} className="relative pl-6">
                    <StepLine progress={scrollYProgress} index={i} />
                    <button
                      type="button"
                      onClick={() => goTo(i)}
                      aria-current={isActive ? "step" : undefined}
                      className="w-full py-2 text-left"
                    >
                      <span className="flex items-baseline gap-3">
                        <span className={cn("text-sm font-bold tabular-nums", isActive ? "text-primary" : "text-muted-foreground")}>
                          {i + 1}
                        </span>
                        <span className={cn("text-xl font-bold transition-colors", !isActive && "text-muted-foreground")}>
                          {s.title}
                        </span>
                      </span>
                      <AnimatePresence initial={false}>
                        {isActive && (
                          <motion.span
                            initial={reduce ? false : { height: 0, opacity: 0 }}
                            animate={{ height: "auto", opacity: 1 }}
                            exit={reduce ? undefined : { height: 0, opacity: 0 }}
                            transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
                            className="block overflow-hidden"
                          >
                            <span className="block max-w-sm pb-1 pl-6 pt-1.5 leading-relaxed text-muted-foreground">
                              {s.body}
                            </span>
                          </motion.span>
                        )}
                      </AnimatePresence>
                    </button>
                  </li>
                );
              })}
            </ol>
          </div>

          <AppWindow>
            <div ref={bodyRef} className="relative h-[350px] overflow-hidden p-6">
              <AnimatePresence initial={false} mode="popLayout">
                <motion.div
                  key={active}
                  data-screen={active}
                  className="absolute inset-6"
                  initial={reduce ? { opacity: 0 } : { opacity: 0, x: 40 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={reduce ? { opacity: 0 } : { opacity: 0, x: -40 }}
                  transition={{ duration: reduce ? 0 : 0.45, ease: [0.22, 1, 0.36, 1] }}
                >
                  <Screen />
                </motion.div>
              </AnimatePresence>
              {ring && (
                <motion.div
                  aria-hidden
                  className="pointer-events-none absolute left-0 top-0 rounded-[18px] border-2 border-primary shadow-[0_0_0_6px_rgba(52,82,255,0.12)]"
                  initial={false}
                  animate={{ x: ring.x - 5, y: ring.y - 5, width: ring.w + 10, height: ring.h + 10 }}
                  transition={reduce ? { duration: 0 } : { type: "spring", stiffness: 260, damping: 30, delay: 0.12 }}
                />
              )}
            </div>
          </AppWindow>
        </div>
      </div>
    </div>
  );
}

/* ---------- Phones: every step with its own screen ---------- */

function StackedTour() {
  return (
    <div className="px-5">
      <p className="text-[15px] font-medium text-muted-foreground">How it works</p>
      <h2 className="mt-3 text-4xl font-extrabold tracking-[-0.03em]">Three steps. About a minute.</h2>
      <ol className="mt-10 space-y-12">
        {steps.map((s, i) => {
          const Screen = screens[i];
          return (
            <li key={s.title}>
              <p className="flex items-baseline gap-3">
                <span className="text-sm font-bold text-primary">{i + 1}</span>
                <span className="text-xl font-bold">{s.title}</span>
              </p>
              <p className="mt-1.5 pl-6 leading-relaxed text-muted-foreground">{s.body}</p>
              <AppWindow className="mt-5">
                <div className="p-5">
                  <Screen ring />
                </div>
              </AppWindow>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

export function HowItWorks() {
  return (
    <section id="how-it-works" className="scroll-mt-20 py-16 sm:py-20">
      <div className="md:hidden">
        <StackedTour />
      </div>
      <div className="hidden md:block">
        <PinnedTour />
      </div>
    </section>
  );
}
