import { cn } from "@/lib/utils";

/** The Leap mark: an arc jumping from a low point to a higher one. */
export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" aria-hidden className={cn("size-8", className)}>
      <rect width="32" height="32" rx="10" fill="var(--primary)" />
      <path
        d="M8 23c2.5-9 7-13.5 16-14"
        fill="none"
        stroke="#fff"
        strokeWidth="3"
        strokeLinecap="round"
      />
      <circle cx="8" cy="23" r="2.5" fill="#fff" />
      <circle cx="24" cy="9" r="2.5" fill="var(--sun)" />
    </svg>
  );
}

export function Logo({ className }: { className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-2.5", className)}>
      <LogoMark />
      <span className="text-xl font-extrabold tracking-tight">Leap</span>
    </span>
  );
}
