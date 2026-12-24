/** Name rule, same as the website's (web/src/lib/validation.ts). */
const NAME_RE = /^[\p{L}\p{M}][\p{L}\p{M} .'-]*$/u;

export function nameError(raw: unknown): string | null {
  if (typeof raw !== "string" || !raw.trim()) return "Enter your name.";
  const name = raw.trim();
  if (name.length < 2) return "Your name needs at least 2 letters.";
  if (name.length > 60) return "Keep your name under 60 characters.";
  if (!NAME_RE.test(name)) return "Use letters only in your name. Spaces, hyphens (-) and apostrophes (') are fine.";
  return null;
}
