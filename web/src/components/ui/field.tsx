"use client";

import { useState } from "react";
import { Eye, EyeOff } from "lucide-react";
import { cn } from "@/lib/utils";

/** The look of every text box in Leap. */
export const inputClass =
  "w-full rounded-2xl border border-input bg-white px-4 py-3.5 text-[16px] outline-none transition-shadow placeholder:text-muted-foreground/70 focus:border-primary focus:ring-4 focus:ring-primary/15";
/** Add to inputClass when the box has a problem. */
export const invalidInputClass = "border-coral focus:border-coral focus:ring-coral/15";
/** Add to inputClass for boxes in a "danger zone" (deleting things). */
export const dangerInputClass = "focus:border-coral focus:ring-coral/15";

/** A password box with a show/hide button. Wrap it in a <label> with its title. */
export function PasswordField({
  id,
  value,
  onChange,
  onBlur,
  autoComplete,
  placeholder,
  invalid,
  danger,
  describedBy,
  name = "password",
}: {
  id?: string;
  value: string;
  onChange: (value: string) => void;
  onBlur?: (value: string) => void;
  autoComplete: "current-password" | "new-password";
  placeholder?: string;
  invalid?: boolean;
  danger?: boolean;
  describedBy?: string;
  /** Used in the show/hide button's label, e.g. "new password" */
  name?: string;
}) {
  const [show, setShow] = useState(false);
  return (
    <span className="relative block">
      <input
        id={id}
        className={cn(inputClass, "pr-12", danger && dangerInputClass, invalid && invalidInputClass)}
        type={show ? "text" : "password"}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onBlur={onBlur ? (e) => onBlur(e.target.value) : undefined}
        autoComplete={autoComplete}
        placeholder={placeholder}
        maxLength={128}
        aria-invalid={invalid || undefined}
        aria-describedby={describedBy}
      />
      <button
        type="button"
        onClick={() => setShow((s) => !s)}
        aria-label={show ? `Hide ${name}` : `Show ${name}`}
        className="absolute right-2 top-1/2 flex size-9 -translate-y-1/2 items-center justify-center rounded-full text-muted-foreground hover:bg-cloud hover:text-foreground"
      >
        {show ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
      </button>
    </span>
  );
}
