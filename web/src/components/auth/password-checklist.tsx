"use client";

import { Check, ShieldCheck } from "lucide-react";
import { passwordRules } from "@/lib/password-rules";
import { cn } from "@/lib/utils";

export function isStrongPassword(password: string) {
  return passwordRules.every((r) => r.test(password));
}

/** Live list of password rules. Each rule ticks green as it's met; the whole box turns green when all are. */
export function PasswordChecklist({ password, id }: { password: string; id?: string }) {
  const met = passwordRules.map((r) => r.test(password));
  const strong = met.every(Boolean);
  const count = met.filter(Boolean).length;
  return (
    <div
      id={id}
      aria-live="polite"
      className={cn(
        "rounded-2xl border px-4 py-3.5 transition-colors duration-300",
        strong ? "border-mint/50 bg-mint/10" : "border-border bg-cloud/60",
      )}
    >
      <div className="flex items-center justify-between gap-3">
        <p className={cn("flex items-center gap-1.5 text-sm font-bold", strong && "text-[#0f7a4c]")}>
          {strong && <ShieldCheck className="size-4" />}
          {strong ? "Strong password" : "Make it strong"}
        </p>
        <div className="flex gap-1" aria-hidden>
          {met.map((_, i) => (
            <span
              key={i}
              className={cn(
                "h-1.5 w-5 rounded-full transition-colors duration-300",
                i < count ? (strong ? "bg-mint" : count >= 3 ? "bg-sun" : "bg-coral") : "bg-border",
              )}
            />
          ))}
        </div>
      </div>
      <ul className="mt-2.5 space-y-1.5">
        {passwordRules.map((r, i) => (
          <li
            key={r.id}
            className={cn(
              "flex items-center gap-2 text-sm transition-colors",
              met[i] ? "text-[#0f7a4c]" : "text-muted-foreground",
            )}
          >
            <span
              className={cn(
                "flex size-4 shrink-0 items-center justify-center rounded-full border transition-colors",
                met[i] ? "border-mint bg-mint text-white" : "border-muted-foreground/40",
              )}
            >
              {met[i] && <Check className="size-3" strokeWidth={3} />}
            </span>
            {r.label}
            <span className="sr-only">{met[i] ? "(done)" : "(missing)"}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
