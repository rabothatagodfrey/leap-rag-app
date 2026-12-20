"use client";

/*
  ArrivingList: items arrive one at a time at the top of a vertical list,
  the rest glide down, and the oldest fades out.
  Behaviour modelled on designlang.app's "arriving-list" (MIT, adapted from
  Magic UI's animated-list); this is our own implementation with Motion.
*/

import { AnimatePresence, motion, useInView, useReducedMotion } from "motion/react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { cn } from "@/lib/utils";

const SPRING = [0.34, 1.4, 0.5, 1] as const; // overshooting arrival
const GLIDE = [0.22, 1, 0.36, 1] as const; // existing items making room

type Entry = { key: number; index: number; fresh: boolean };

export function ArrivingList({
  items,
  visible = 4,
  interval = 2.2,
  duration = 0.55,
  className,
}: {
  items: ReactNode[];
  visible?: number;
  interval?: number;
  duration?: number;
  className?: string;
}) {
  const reduce = useReducedMotion();
  const ref = useRef<HTMLUListElement>(null);
  const inView = useInView(ref, { amount: 0.3 });
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const [tabHidden, setTabHidden] = useState(false);

  const count = Math.min(visible, items.length);
  // Newest first: start with items count-1 … 0 already showing
  const [entries, setEntries] = useState<Entry[]>(() =>
    Array.from({ length: count }, (_, i) => ({ key: count - 1 - i, index: count - 1 - i, fresh: false })),
  );
  const nextKey = useRef(count);

  useEffect(() => {
    const onVis = () => setTabHidden(document.hidden);
    document.addEventListener("visibilitychange", onVis);
    return () => document.removeEventListener("visibilitychange", onVis);
  }, []);

  const paused = reduce || !inView || hovered || focused || tabHidden || items.length < 2;

  useEffect(() => {
    if (paused) return;
    const id = window.setInterval(() => {
      const key = nextKey.current++;
      setEntries((prev) => [{ key, index: key % items.length, fresh: true }, ...prev].slice(0, count));
    }, Math.max(interval, 0.6) * 1000);
    return () => window.clearInterval(id);
  }, [paused, interval, items.length, count]);

  // Reduced motion: show the full list, nothing moves
  const shown: Entry[] = reduce
    ? items.map((_, i) => ({ key: i, index: i, fresh: false }))
    : entries;

  return (
    <ul
      ref={ref}
      className={cn("flex flex-col gap-3", className)}
      onPointerEnter={() => setHovered(true)}
      onPointerLeave={() => setHovered(false)}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
    >
      <AnimatePresence initial={false} mode="popLayout">
        {shown.map((e, i) => (
          <motion.li
            key={e.key}
            layout={!reduce}
            initial={{ opacity: 0, scale: 0.72, y: -18 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.94, transition: { duration, ease: GLIDE } }}
            transition={{
              layout: { duration, ease: GLIDE },
              default: { duration, ease: SPRING },
            }}
            className="relative rounded-3xl"
          >
            {e.fresh && i === 0 && (
              <motion.span
                aria-hidden
                initial={{ opacity: 1 }}
                animate={{ opacity: 0 }}
                transition={{ duration: 1.2, delay: duration, ease: "easeOut" }}
                className="pointer-events-none absolute inset-0 rounded-3xl ring-2 ring-primary/60"
              />
            )}
            {items[e.index]}
          </motion.li>
        ))}
      </AnimatePresence>
    </ul>
  );
}
