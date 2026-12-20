"use client";

import { motion } from "motion/react";
import { ArrowUpRight } from "lucide-react";

// Placeholder hero — the full landing page design comes next.
export function Hero() {
  return (
    <section className="relative flex min-h-screen flex-col items-center justify-center px-6 text-center">
      {/* soft lime glow */}
      <div className="pointer-events-none absolute left-1/2 top-1/3 h-[480px] w-[480px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-primary/20 blur-[140px]" />

      <motion.span
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5 }}
        className="mb-6 rounded-full border border-border bg-card/60 px-4 py-1.5 text-sm text-muted-foreground backdrop-blur"
      >
        Leap · coming soon
      </motion.span>

      <motion.h1
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6, delay: 0.1 }}
        className="max-w-3xl text-5xl font-semibold tracking-tight sm:text-7xl"
      >
        Know if you&apos;ll land it{" "}
        <span className="text-primary">before you apply.</span>
      </motion.h1>

      <motion.p
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6, delay: 0.2 }}
        className="mt-6 max-w-xl text-lg text-muted-foreground"
      >
        Drop in your CV and a job link. Leap shows where you match, where the
        gaps are, and how to close them — or how to ace the interview.
      </motion.p>

      <motion.a
        href="#"
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6, delay: 0.3 }}
        whileHover={{ scale: 1.03 }}
        whileTap={{ scale: 0.98 }}
        className="mt-10 inline-flex items-center gap-2 rounded-full bg-primary px-7 py-3 font-medium text-primary-foreground shadow-[0_0_40px_-8px] shadow-primary/60"
      >
        Check my CV <ArrowUpRight className="size-4" />
      </motion.a>
    </section>
  );
}
