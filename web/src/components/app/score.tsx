import { cn } from "@/lib/utils";
import type { Verdict } from "@/lib/types";

/** Round fit-score ring */
export function ScoreRing({ value, size = 56, stroke = 6 }: { value: number | null; size?: number; stroke?: number }) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const v = value ?? 0;
  const color = v >= 75 ? "var(--mint)" : v >= 55 ? "var(--primary)" : "var(--sun)";
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }}>
      <svg viewBox={`0 0 ${size} ${size}`} className="size-full -rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--cloud)" strokeWidth={stroke} />
        {value != null && (
          <circle
            cx={size / 2}
            cy={size / 2}
            r={r}
            fill="none"
            stroke={color}
            strokeWidth={stroke}
            strokeLinecap="round"
            strokeDasharray={c}
            strokeDashoffset={c - (c * v) / 100}
            style={{ transition: "stroke-dashoffset 600ms cubic-bezier(0.22,1,0.36,1)" }}
          />
        )}
      </svg>
      <span className="absolute inset-0 flex items-center justify-center text-sm font-extrabold tabular-nums">
        {value != null ? `${value}%` : "…"}
      </span>
    </div>
  );
}

const verdicts: Record<Verdict, { label: string; className: string }> = {
  apply: { label: "Apply", className: "bg-mint/12 text-[#0f7a4c]" },
  apply_with_gaps: { label: "Apply, close gaps", className: "bg-accent text-accent-foreground" },
  worth_a_try: { label: "Worth a try", className: "bg-[#f1ecff] text-[#5b3fc4]" },
  not_yet: { label: "Not yet", className: "bg-sun/18 text-[#9a5f00]" },
};

export function VerdictChip({ verdict, className }: { verdict: Verdict | null; className?: string }) {
  if (!verdict) return null;
  const v = verdicts[verdict];
  return <span className={cn("rounded-full px-3 py-1 text-xs font-bold", v.className, className)}>{v.label}</span>;
}

/** Plain-language band for a chance-of-hearing-back estimate */
export function chanceBand(chance: number) {
  if (chance >= 65) return { label: "Good chance", tone: "text-[#0f7a4c]", bar: "var(--mint)" };
  if (chance >= 45) return { label: "Fair chance", tone: "text-accent-foreground", bar: "var(--primary)" };
  if (chance >= 25) return { label: "Long shot", tone: "text-[#5b3fc4]", bar: "#8b6cf0" };
  return { label: "Unlikely for now", tone: "text-[#9a5f00]", bar: "var(--sun)" };
}

export function timeAgo(iso: string) {
  const s = Math.max(1, Math.round((Date.now() - new Date(iso).getTime()) / 1000));
  if (s < 60) return "just now";
  const m = Math.round(s / 60);
  if (m < 60) return `${m} min ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h} h ago`;
  const d = Math.round(h / 24);
  if (d < 7) return `${d} day${d > 1 ? "s" : ""} ago`;
  return new Date(iso).toLocaleDateString("en-ZA", { day: "numeric", month: "short" });
}
