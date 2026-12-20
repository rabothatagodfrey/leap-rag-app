"use client";

import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useState } from "react";
import { cn } from "@/lib/utils";

const paths = {
  plan: {
    tab: "Not ready yet",
    title: "A study plan that closes the gap",
    body: "Leap turns every missing requirement into a short, ordered plan with free courses and a realistic timeline. Tick skills off as you go and watch your fit score climb.",
    items: [
      { week: "Week 1–2", text: "Python basics with pandas", tag: "Free course" },
      { week: "Week 3", text: "Rebuild your sales dashboard in Python", tag: "Project" },
      { week: "Week 4–6", text: "AWS Cloud Practitioner prep", tag: "Certificate" },
    ],
  },
  prep: {
    tab: "Ready to apply",
    title: "Interview prep for this exact role",
    body: "Likely questions for this job and company, answers built from your own experience, and smart questions to ask at the end.",
    items: [
      { week: "Likely question", text: "Tell us about a dashboard that changed a decision.", tag: "Use your sales work" },
      { week: "Likely question", text: "How would you clean a messy stock file?", tag: "Technical" },
      { week: "Ask them", text: "What does success look like in the first 90 days?", tag: "Your question" },
    ],
  },
} as const;

type Key = keyof typeof paths;

export function Paths() {
  const [active, setActive] = useState<Key>("plan");
  const reduce = useReducedMotion();
  const p = paths[active];

  return (
    <section id="paths" className="scroll-mt-20 px-5 py-16 sm:py-20">
      <div className="mx-auto grid max-w-6xl items-center gap-10 md:grid-cols-2 lg:gap-12">
        <div>
          <h2 className="text-4xl font-extrabold tracking-[-0.03em] lg:text-5xl">
            Whatever the answer, you know what to do next.
          </h2>
          <div
            role="tablist"
            aria-label="Choose a result"
            className="mt-8 inline-flex rounded-full bg-cloud p-1.5"
          >
            {(Object.keys(paths) as Key[]).map((k) => (
              <button
                key={k}
                role="tab"
                aria-selected={active === k}
                onClick={() => setActive(k)}
                className={cn(
                  "relative rounded-full px-5 py-2.5 text-[15px] font-semibold transition-colors",
                  active === k ? "text-foreground" : "text-muted-foreground hover:text-foreground",
                )}
              >
                {active === k && (
                  <motion.span
                    layoutId="path-pill"
                    transition={reduce ? { duration: 0 } : { type: "spring", stiffness: 420, damping: 32 }}
                    className="absolute inset-0 rounded-full bg-white shadow-sm"
                  />
                )}
                <span className="relative">{paths[k].tab}</span>
              </button>
            ))}
          </div>
          <AnimatePresence mode="wait">
            <motion.div
              key={active}
              initial={reduce ? false : { opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={reduce ? undefined : { opacity: 0, y: -6 }}
              transition={{ duration: 0.2 }}
            >
              <h3 className="mt-8 text-2xl font-bold">{p.title}</h3>
              <p className="mt-3 max-w-md text-lg leading-relaxed text-muted-foreground">{p.body}</p>
            </motion.div>
          </AnimatePresence>
        </div>

        <div className="rounded-[32px] bg-cloud p-4 sm:p-6">
          <AnimatePresence mode="wait">
            <motion.ul
              key={active}
              initial={reduce ? false : { opacity: 0, scale: 0.98 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={reduce ? undefined : { opacity: 0, scale: 0.98 }}
              transition={{ duration: 0.22 }}
              className="space-y-3"
            >
              {p.items.map((it) => (
                <li key={it.text} className="rounded-3xl bg-white p-5 shadow-[0_1px_2px_rgba(27,29,36,0.06)]">
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-sm font-semibold text-muted-foreground">{it.week}</span>
                    <span className="rounded-full bg-accent px-3 py-1 text-xs font-bold text-accent-foreground">
                      {it.tag}
                    </span>
                  </div>
                  <p className="mt-2 text-lg font-semibold">{it.text}</p>
                </li>
              ))}
            </motion.ul>
          </AnimatePresence>
        </div>
      </div>
    </section>
  );
}
