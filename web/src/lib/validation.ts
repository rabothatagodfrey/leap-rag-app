/** Checks for the account forms. The API repeats the name rule (api/src/lib/validation.ts). */

const NAME_RE = /^[\p{L}\p{M}][\p{L}\p{M} .'-]*$/u;
// Practical email check: something@something.tld, no spaces
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function nameError(raw: string): string | null {
  const name = raw.trim();
  if (!name) return "Enter your name.";
  if (name.length < 2) return "Your name needs at least 2 letters.";
  if (name.length > 60) return "Keep your name under 60 characters.";
  if (!NAME_RE.test(name)) return "Use letters only. Spaces, hyphens (-) and apostrophes (') are fine.";
  return null;
}

export function emailError(raw: string): string | null {
  const email = raw.trim();
  if (!email) return "Enter your email address.";
  if (email.length > 254 || !EMAIL_RE.test(email)) return "That doesn't look like an email address. Check for typos, e.g. you@example.com.";
  return null;
}
