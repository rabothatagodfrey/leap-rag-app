"use client";

import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useState } from "react";
import { Plus } from "lucide-react";

const faqs = [
  {
    q: "Is Leap free?",
    a: "Yes. You can check your resume against jobs for free while we're in early access.",
  },
  {
    q: "Which job sites work?",
    a: "Most job boards and company career pages work. Some sites, like LinkedIn, block automatic reading. For those, copy the job text and paste it in.",
  },
  {
    q: "What happens to my resume?",
    a: "We keep the text of your resume so you can see your history, and we never sell it. To check your fit, Leap sends your resume and the job post to Google's Gemini AI. On its free plan Google may use what it receives to improve its products, so leave out things like your ID number or home address. You can delete everything at any time in Settings.",
  },
  {
    q: "Will Leap write fake experience into my resume?",
    a: "No. Leap only suggests better ways to describe experience you actually have. If something is missing, it goes into your study plan instead.",
  },
  {
    q: "How accurate is the fit score?",
    a: "It's a guide, not a guarantee. Every score comes with the requirement-by-requirement breakdown, so you can see exactly why.",
  },
];

export function Faq() {
  const [open, setOpen] = useState<number | null>(0);
  const reduce = useReducedMotion();

  return (
    <section id="faq" className="scroll-mt-20 px-5 py-16 sm:py-20">
      <div className="mx-auto max-w-3xl">
        <h2 className="text-4xl font-extrabold tracking-[-0.03em] sm:text-5xl">Questions</h2>
        <ul className="mt-10 divide-y divide-border border-y border-border">
          {faqs.map((f, i) => {
            const isOpen = open === i;
            return (
              <li key={f.q}>
                <button
                  type="button"
                  aria-expanded={isOpen}
                  onClick={() => setOpen(isOpen ? null : i)}
                  className="flex w-full items-center justify-between gap-6 py-6 text-left text-lg font-semibold"
                >
                  {f.q}
                  <motion.span
                    animate={{ rotate: isOpen ? 45 : 0 }}
                    transition={reduce ? { duration: 0 } : { type: "spring", stiffness: 400, damping: 25 }}
                    className="flex size-9 shrink-0 items-center justify-center rounded-full bg-cloud"
                  >
                    <Plus className="size-4" />
                  </motion.span>
                </button>
                <AnimatePresence initial={false}>
                  {isOpen && (
                    <motion.div
                      initial={reduce ? false : { height: 0, opacity: 0 }}
                      animate={{ height: "auto", opacity: 1 }}
                      exit={reduce ? undefined : { height: 0, opacity: 0 }}
                      transition={{ duration: 0.25, ease: [0.2, 0.8, 0.2, 1] }}
                      className="overflow-hidden"
                    >
                      <p className="max-w-2xl pb-6 leading-relaxed text-muted-foreground">{f.a}</p>
                    </motion.div>
                  )}
                </AnimatePresence>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}
