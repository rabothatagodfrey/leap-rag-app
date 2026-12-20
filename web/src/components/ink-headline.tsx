"use client";

/*
  InkHeadline: hand-drawn pen marks (a ring, a squiggle underline, an arrow and
  a few sparkles) drawn stroke by stroke around words in a headline.
  Behaviour modelled on designlang.app's "ink-marks"; this is our own implementation.

  Usage:
    <InkHeadline>
      See if you <Ink mark="circle">fit</Ink> the role <Ink mark="underline">before you apply</Ink>.
    </InkHeadline>
*/

import { useInView, useReducedMotion } from "motion/react";
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { cn } from "@/lib/utils";

type Pt = [number, number];
type Mark = { d: string; weight: number; fill?: string };

export function Ink({ mark, children }: { mark: "circle" | "underline"; children: ReactNode }) {
  return (
    <span
      data-ink={mark}
      // A little room around the circled word so the ring doesn't cut into its neighbours
      className={mark === "circle" ? "relative mx-[0.16em] whitespace-nowrap" : "relative"}
    >
      {children}
    </span>
  );
}

// Small seeded random so marks look the same on every load
function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Catmull-Rom spline through points, as cubic Béziers
function smooth(pts: Pt[]) {
  if (pts.length < 2) return "";
  let d = `M${pts[0][0].toFixed(1)},${pts[0][1].toFixed(1)}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i - 1] ?? pts[i];
    const p1 = pts[i];
    const p2 = pts[i + 1];
    const p3 = pts[i + 2] ?? p2;
    const c1: Pt = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
    const c2: Pt = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    d += ` C${c1[0].toFixed(1)},${c1[1].toFixed(1)} ${c2[0].toFixed(1)},${c2[1].toFixed(1)} ${p2[0].toFixed(1)},${p2[1].toFixed(1)}`;
  }
  return d;
}

function polyLength(pts: Pt[]) {
  let l = 0;
  for (let i = 1; i < pts.length; i++) l += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
  return l;
}

const line = (a: Pt, b: Pt) => `M${a[0].toFixed(1)},${a[1].toFixed(1)} L${b[0].toFixed(1)},${b[1].toFixed(1)}`;

function buildMarks(root: HTMLElement, seed: number, accent: string): Mark[] {
  const base = root.getBoundingClientRect();
  const em = parseFloat(getComputedStyle(root).fontSize) || 48;
  const rand = rng(seed);
  const jitter = (n: number) => (rand() - 0.5) * 2 * n;
  const weightFor = (len: number) => 0.25 + Math.min(2.4, len / (em * 5));
  const marks: Mark[] = [];
  let ring: { cx: number; cy: number; rx: number; ry: number } | null = null;

  // Ring around the circled word
  const circled = root.querySelector<HTMLElement>('[data-ink="circle"]');
  if (circled) {
    const r = circled.getBoundingClientRect();
    const cx = r.left - base.left + r.width / 2;
    const cy = r.top - base.top + r.height * 0.52;
    const rx = r.width / 2 + em * 0.24;
    const ry = r.height / 2 + em * 0.02;
    ring = { cx, cy, rx, ry };
    const pts: Pt[] = [];
    const start = -Math.PI * 0.72;
    const turns = 1.14;
    const steps = 72;
    const phase = rand() * Math.PI * 2;
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const a = start + t * turns * Math.PI * 2;
      const grow = 1 + t * 0.07 + 0.035 * Math.sin(3 * a + phase);
      pts.push([cx + Math.cos(a) * rx * grow, cy + Math.sin(a) * ry * grow * 0.98]);
    }
    marks.push({ d: smooth(pts), weight: weightFor(polyLength(pts)) });
  }

  // Squiggle under each line of the underlined words
  const underlined = root.querySelector<HTMLElement>('[data-ink="underline"]');
  if (underlined) {
    for (const r of Array.from(underlined.getClientRects())) {
      const x0 = r.left - base.left - em * 0.05;
      const x1 = r.right - base.left + em * 0.12;
      const y = r.bottom - base.top + em * 0.02;
      const wave = em * 0.62;
      const amp = em * 0.055;
      const pts: Pt[] = [];
      for (let x = x0; x <= x1; x += wave / 6) {
        const drift = ((x - x0) / (x1 - x0)) * em * 0.06;
        pts.push([x, y + amp * Math.sin(((x - x0) / wave) * Math.PI * 2) + drift + jitter(em * 0.008)]);
      }
      marks.push({ d: smooth(pts), weight: weightFor(polyLength(pts)) });
    }
  }

  if (ring) {
    const { cx, cy, rx, ry } = ring;
    // Arrow: curved shaft from above-left into the ring, then two head strokes
    const end: Pt = [cx - rx * 0.78, cy - ry * 0.95];
    const startPt: Pt = [end[0] - em * 1.5, end[1] - em * 0.95];
    const ctrl: Pt = [startPt[0] + em * 0.2, end[1] + em * 0.15];
    const shaft: Pt[] = [];
    for (let i = 0; i <= 16; i++) {
      const t = i / 16;
      shaft.push([
        (1 - t) ** 2 * startPt[0] + 2 * (1 - t) * t * ctrl[0] + t * t * end[0],
        (1 - t) ** 2 * startPt[1] + 2 * (1 - t) * t * ctrl[1] + t * t * end[1],
      ]);
    }
    marks.push({ d: smooth(shaft), weight: weightFor(polyLength(shaft)) });
    const prev = shaft[shaft.length - 3];
    const ang = Math.atan2(end[1] - prev[1], end[0] - prev[0]);
    const head = em * 0.3;
    for (const s of [-1, 1]) {
      const a = ang + Math.PI + s * 0.5;
      marks.push({ d: line(end, [end[0] + Math.cos(a) * head, end[1] + Math.sin(a) * head]), weight: 0.3 });
    }

    // Flicks off the top-right of the ring
    for (let i = 0; i < 3; i++) {
      const a = -Math.PI * 0.32 + i * 0.32;
      const from: Pt = [cx + Math.cos(a) * (rx + em * 0.18), cy + Math.sin(a) * (ry + em * 0.18)];
      const to: Pt = [cx + Math.cos(a) * (rx + em * 0.42), cy + Math.sin(a) * (ry + em * 0.42)];
      marks.push({ d: line(from, to), weight: 0.22 });
    }

    // Two four-point sparkles (outline, then filled)
    const sparkle = (x: number, y: number, s: number) => {
      const k = s * 0.18;
      return `M${x},${y - s} Q${x + k},${y - k} ${x + s},${y} Q${x + k},${y + k} ${x},${y + s} Q${x - k},${y + k} ${x - s},${y} Q${x - k},${y - k} ${x},${y - s} Z`;
    };
    marks.push({ d: sparkle(cx + rx + em * 0.55, cy - ry - em * 0.35, em * 0.16), weight: 0.35, fill: accent });
    marks.push({ d: sparkle(startPt[0] - em * 0.4, startPt[1] + em * 0.45, em * 0.1), weight: 0.3, fill: accent });
  }

  // A small plus near the end of the underline
  if (underlined) {
    const rects = underlined.getClientRects();
    const r = rects[rects.length - 1];
    if (r) {
      const x = r.right - base.left + em * 0.45;
      const y = r.top - base.top + em * 0.05;
      const s = em * 0.12;
      marks.push({ d: `${line([x - s, y], [x + s, y])} ${line([x, y - s], [x, y + s])}`, weight: 0.3 });
    }
  }

  return marks;
}

const PAUSE = 0.1;

export function InkHeadline({
  children,
  className,
  color = "var(--primary)",
  accent = "var(--sun)",
  thickness = 3,
  duration = 3.2,
  delay = 0.35,
  seed = 4,
}: {
  children: ReactNode;
  className?: string;
  color?: string;
  accent?: string;
  thickness?: number;
  duration?: number;
  delay?: number;
  seed?: number;
}) {
  const reduce = useReducedMotion();
  const rootRef = useRef<HTMLHeadingElement>(null);
  const inView = useInView(rootRef, { once: true, amount: 0.4 });
  const [marks, setMarks] = useState<Mark[]>([]);
  const [size, setSize] = useState({ w: 0, h: 0 });
  const strokeRefs = useRef<(SVGPathElement | null)[]>([]);
  const fillRefs = useRef<(SVGPathElement | null)[]>([]);
  const progress = useRef(0); // seconds of drawing done

  const measure = useCallback(() => {
    const el = rootRef.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    setSize({ w: r.width, h: r.height });
    setMarks(buildMarks(el, seed, accent));
  }, [seed, accent]);

  useLayoutEffect(() => {
    measure();
    const el = rootRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => measure());
    ro.observe(el);
    document.fonts?.ready.then(() => measure()).catch(() => {});
    return () => ro.disconnect();
  }, [measure]);

  // Paint every mark for a given moment of the drawing
  const paint = useCallback(
    (elapsed: number) => {
      const total = marks.reduce((s, m) => s + m.weight + PAUSE, 0);
      const u = (Math.max(0, elapsed) / duration) * total;
      let start = 0;
      marks.forEach((m, i) => {
        const l = Math.min(1, Math.max(0, (u - start) / m.weight));
        const k = l * l * (3 - 2 * l); // smoothstep
        for (const layer of [0, 1]) {
          const p = strokeRefs.current[i * 2 + layer];
          if (p) p.style.strokeDashoffset = String(1 - k);
        }
        const f = fillRefs.current[i];
        if (f) f.style.opacity = String(Math.min(1, Math.max(0, (u - start - m.weight) / 0.3)));
        start += m.weight + PAUSE;
      });
    },
    [marks, duration],
  );

  useEffect(() => {
    if (!marks.length) return;
    if (reduce) {
      paint(duration);
      return;
    }
    paint(progress.current - delay);
    if (!inView || progress.current >= duration + delay) return;
    let raf = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000); // no jump after a hidden tab
      last = now;
      progress.current += dt;
      paint(progress.current - delay);
      if (progress.current < duration + delay) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [marks, inView, reduce, paint, duration, delay]);

  return (
    <h1 ref={rootRef} className={cn("relative", className)}>
      {children}
      <svg
        aria-hidden
        className="pointer-events-none absolute left-0 top-0 overflow-visible"
        width={size.w}
        height={size.h}
        viewBox={`0 0 ${size.w || 1} ${size.h || 1}`}
      >
        <defs>
          <filter id="ink-wet" x="-20%" y="-20%" width="140%" height="140%">
            <feTurbulence type="fractalNoise" baseFrequency="0.035" numOctaves="2" seed={seed} result="n" />
            <feDisplacementMap in="SourceGraphic" in2="n" scale="3" xChannelSelector="R" yChannelSelector="G" />
            <feGaussianBlur stdDeviation="0.35" />
          </filter>
          <filter id="ink-dry" x="-20%" y="-20%" width="140%" height="140%">
            <feTurbulence type="fractalNoise" baseFrequency="0.06" numOctaves="1" seed={seed + 7} result="n" />
            <feDisplacementMap in="SourceGraphic" in2="n" scale="2.2" xChannelSelector="G" yChannelSelector="R" />
          </filter>
        </defs>
        {[
          { filter: "url(#ink-wet)", width: thickness, opacity: 1 },
          { filter: "url(#ink-dry)", width: thickness * 0.4, opacity: 0.55 },
        ].map((layer, li) => (
          <g key={li} filter={layer.filter} opacity={layer.opacity}>
            {marks.map((m, i) => (
              <path
                key={`${li}-${i}`}
                ref={(el) => {
                  strokeRefs.current[i * 2 + li] = el;
                }}
                d={m.d}
                pathLength={1}
                fill="none"
                stroke={color}
                strokeWidth={layer.width}
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeDasharray="1 2"
                style={{ strokeDashoffset: 1 }}
              />
            ))}
          </g>
        ))}
        <g filter="url(#ink-wet)">
          {marks.map((m, i) =>
            m.fill ? (
              <path
                key={`f-${i}`}
                ref={(el) => {
                  fillRefs.current[i] = el;
                }}
                d={m.d}
                fill={m.fill}
                style={{ opacity: 0 }}
              />
            ) : null,
          )}
        </g>
      </svg>
    </h1>
  );
}
