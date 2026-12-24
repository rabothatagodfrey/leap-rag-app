/**
 * Password rules. The website shows the same list (web/src/lib/password-rules.ts),
 * so keep the two files in step.
 */
export const passwordRules = [
  { id: "length", label: "At least 8 characters", test: (p: string) => p.length >= 8 },
  { id: "upper", label: "An uppercase letter (A–Z)", test: (p: string) => /[A-Z]/.test(p) },
  { id: "lower", label: "A lowercase letter (a–z)", test: (p: string) => /[a-z]/.test(p) },
  { id: "number", label: "A number (0–9)", test: (p: string) => /\d/.test(p) },
  { id: "symbol", label: "A symbol, like ! @ # or ?", test: (p: string) => /[^A-Za-z0-9\s]/.test(p) },
] as const;

export const MAX_PASSWORD_LENGTH = 128;

/** The rules a password still misses (empty when it's strong enough). */
export function missingPasswordRules(password: string) {
  return passwordRules.filter((r) => !r.test(password)).map((r) => r.label);
}
