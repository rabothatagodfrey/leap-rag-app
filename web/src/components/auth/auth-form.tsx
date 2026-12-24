"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { AlertCircle, Eye, EyeOff, LoaderCircle } from "lucide-react";
import { authClient, signIn, signUp } from "@/lib/auth-client";
import { cn } from "@/lib/utils";
import { emailError, nameError } from "@/lib/validation";
import { PasswordChecklist, isStrongPassword } from "./password-checklist";
import { CheckEmail } from "./check-email";

type Mode = "sign-in" | "sign-up";
type Field = "name" | "email" | "password";
type FieldErrors = Partial<Record<Field, string>>;
type FormError = { title: string; message: string; link?: { href: string; label: string } };

const focusField = (f: Field) => document.getElementById(`field-${f}`)?.focus();

const copy = {
  "sign-in": {
    title: "Welcome back",
    subtitle: "Log in to see your saved jobs and gaps.",
    submit: "Log in",
    switchText: "New to Leap?",
    switchLink: "Create an account",
    switchHref: "/sign-up",
  },
  "sign-up": {
    title: "Create your account",
    subtitle: "Free. Your checks are saved so you can come back any time.",
    submit: "Create account",
    switchText: "Already have an account?",
    switchLink: "Log in",
    switchHref: "/sign-in",
  },
} as const;

/** Turns a server error into either a message under one field, or a panel above the button. */
function serverError(code?: string, message?: string): { field?: Field; text?: string; panel?: FormError } {
  switch (code) {
    case "INVALID_EMAIL_OR_PASSWORD":
      return {
        panel: {
          title: "Couldn't log you in",
          message: "That email and password don't match. Check for typos and try again.",
          link: { href: "/sign-up", label: "No account yet? Create one" },
        },
      };
    case "USER_ALREADY_EXISTS":
    case "USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL":
      return {
        panel: {
          title: "This email already has an account",
          message: "Log in with it instead, or use a different email.",
          link: { href: "/sign-in", label: "Go to log in" },
        },
      };
    case "EMAIL_NOT_VERIFIED":
      return {
        panel: {
          title: "Confirm your email first",
          message:
            "We've just sent you a new link. Open it to finish setting up your account, then you're in. Check your spam folder if you can't see it.",
        },
      };
    case "INVALID_NAME":
      return { field: "name", text: message };
    case "INVALID_EMAIL":
    case "VALIDATION_ERROR":
      return { field: "email", text: "That doesn't look like an email address. Check for typos, e.g. you@example.com." };
    case "PASSWORD_TOO_SHORT":
    case "WEAK_PASSWORD":
      return { field: "password", text: message ?? "Choose a stronger password. Tick every item in the list." };
    case "PASSWORD_TOO_LONG":
      return { field: "password", text: "That password is too long. Use 128 characters or fewer." };
    default:
      return {
        panel: {
          title: "Something went wrong",
          message: message ?? "We couldn't reach Leap. Check your connection and try again in a moment.",
        },
      };
  }
}

const inputClass =
  "w-full rounded-2xl border border-input bg-white px-4 py-3.5 text-[16px] outline-none transition-shadow placeholder:text-muted-foreground/70 focus:border-primary focus:ring-4 focus:ring-primary/15";
const invalidClass = "border-coral focus:border-coral focus:ring-coral/15";

function FieldMessage({ id, text }: { id: string; text?: string }) {
  return (
    <AnimatePresence initial={false}>
      {text && (
        <motion.span
          id={id}
          initial={{ opacity: 0, height: 0 }}
          animate={{ opacity: 1, height: "auto" }}
          exit={{ opacity: 0, height: 0 }}
          className="block overflow-hidden"
        >
          <span className="mt-1.5 flex items-start gap-1.5 text-sm font-medium text-[#c42d27]">
            <AlertCircle className="mt-0.5 size-3.5 shrink-0" />
            {text}
          </span>
        </motion.span>
      )}
    </AnimatePresence>
  );
}

export function AuthForm({ mode }: { mode: Mode }) {
  const t = copy[mode];
  const router = useRouter();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<FormError | null>(null);
  const [loading, setLoading] = useState<"email" | "google" | null>(null);
  const [googleEnabled, setGoogleEnabled] = useState(false);
  const [emailEnabled, setEmailEnabled] = useState(false); // password reset by email is set up
  const [cooldown, setCooldown] = useState(0); // seconds until they can try again after too many attempts
  const [sentTo, setSentTo] = useState<string | null>(null); // sign-up done, waiting for them to confirm their email

  useEffect(() => {
    fetch("/api/auth-providers")
      .then((r) => (r.ok ? r.json() : null))
      .then((p) => {
        setGoogleEnabled(Boolean(p?.google));
        setEmailEnabled(Boolean(p?.email));
      })
      .catch(() => setGoogleEnabled(false));
  }, []);

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setTimeout(() => setCooldown((s) => s - 1), 1000);
    return () => clearTimeout(t);
  }, [cooldown]);

  function check(field: Field, value: string): string | undefined {
    if (field === "name") return nameError(value) ?? undefined;
    if (field === "email") return emailError(value) ?? undefined;
    if (!value) return mode === "sign-up" ? "Choose a password." : "Enter your password.";
    if (mode === "sign-up" && !isStrongPassword(value)) return "Your password isn't strong enough yet. Tick every item in the list.";
    return undefined;
  }

  function change(field: Field, value: string) {
    ({ name: setName, email: setEmail, password: setPassword })[field](value);
    setFormError(null);
    // Once a field has shown an error, re-check it as they type so the message goes away when it's fixed
    if (fieldErrors[field]) setFieldErrors((e) => ({ ...e, [field]: check(field, value) }));
  }

  function blur(field: Field, value: string) {
    // Don't nag about an empty field they just tabbed past; do flag something half-typed
    if (!value) return;
    if (field === "password" && mode === "sign-up") return; // the checklist already shows this
    setFieldErrors((e) => ({ ...e, [field]: check(field, value) }));
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setFormError(null);
    const fields: Field[] = mode === "sign-up" ? ["name", "email", "password"] : ["email", "password"];
    const values = { name, email, password };
    const errors: FieldErrors = {};
    for (const f of fields) errors[f] = check(f, values[f]);
    setFieldErrors(errors);
    const firstBad = fields.find((f) => errors[f]);
    if (firstBad) {
      focusField(firstBad);
      const count = fields.filter((f) => errors[f]).length;
      setFormError({
        title: count === 1 ? "One thing to fix" : `${count} things to fix`,
        message: "Check the fields marked in red above.",
      });
      return;
    }

    setLoading("email");
    let retryAfter = 0;
    const fetchOptions = {
      onError: (ctx: { response: Response }) => {
        retryAfter = Number(ctx.response.headers.get("X-Retry-After")) || 0;
      },
    };
    const { data, error } =
      mode === "sign-up"
        ? await signUp.email(
            { name: name.trim().replace(/\s+/g, " "), email: email.trim(), password, callbackURL: "/dashboard" },
            fetchOptions,
          )
        : await signIn.email({ email: email.trim(), password, callbackURL: "/dashboard" }, fetchOptions);
    setLoading(null);
    if (error?.status === 429) {
      const wait = Math.max(1, retryAfter || 60);
      setCooldown(wait);
      setFormError({
        title: "Too many attempts",
        message: `To keep accounts safe, wait ${wait < 90 ? `${wait} seconds` : `${Math.ceil(wait / 60)} minutes`} before trying again.`,
      });
      return;
    }
    if (error) {
      const r = serverError(error.code, error.message);
      if (r.field) {
        setFieldErrors((fe) => ({ ...fe, [r.field!]: r.text }));
        focusField(r.field);
      }
      if (r.panel) setFormError(r.panel);
      return;
    }
    // Don't leave the details in memory: Next keeps visited pages alive in the background
    const sentEmail = email.trim();
    setName("");
    setEmail("");
    setPassword("");
    setFieldErrors({});
    // No session yet means the account waits for its email to be confirmed
    if (mode === "sign-up" && data && !("token" in data && data.token)) {
      setSentTo(sentEmail);
      return;
    }
    router.push("/dashboard");
    router.refresh();
  }

  async function onGoogle() {
    setFormError(null);
    setLoading("google");
    const { error } = await signIn.social({ provider: "google", callbackURL: "/dashboard" });
    if (error) {
      setLoading(null);
      setFormError(serverError(error.code, error.message).panel ?? null);
    }
  }

  if (sentTo) {
    return (
      <CheckEmail
        title="Check your email"
        email={sentTo}
        onResend={async () => {
          const { error } = await authClient.sendVerificationEmail({ email: sentTo, callbackURL: "/dashboard" });
          if (!error) return null;
          return error.status === 429 ? "Too many emails sent. Wait a few minutes and try again." : "We couldn't send it. Try again in a moment.";
        }}
      >
        We&apos;ve sent you a link to confirm your email. Open it to finish creating your account; it works for 24 hours.
      </CheckEmail>
    );
  }

  const describedBy = (field: Field, extra?: string) =>
    [fieldErrors[field] ? `${field}-error` : null, extra].filter(Boolean).join(" ") || undefined;

  return (
    <div className="w-full max-w-[420px] rounded-[32px] border border-border bg-white p-7 shadow-[0_30px_80px_-30px_rgba(27,29,36,0.22)] sm:p-9">
      <h1 className="text-3xl font-extrabold tracking-[-0.03em]">{t.title}</h1>
      <p className="mt-2 text-muted-foreground">{t.subtitle}</p>

      {googleEnabled && (
        <>
          <button
            type="button"
            onClick={onGoogle}
            disabled={loading !== null}
            className="mt-7 flex w-full items-center justify-center gap-2 rounded-full border border-input bg-white px-5 py-3.5 font-semibold transition-colors hover:bg-cloud disabled:opacity-60"
          >
            {loading === "google" && <LoaderCircle className="size-4 animate-spin" />}
            Continue with Google
          </button>
          <div className="my-6 flex items-center gap-3 text-sm text-muted-foreground">
            <span className="h-px flex-1 bg-border" />
            or with email
            <span className="h-px flex-1 bg-border" />
          </div>
        </>
      )}

      <form onSubmit={onSubmit} noValidate className={cn("space-y-4", !googleEnabled && "mt-7")}>
        {mode === "sign-up" && (
          <label className="block">
            <span className="mb-1.5 block text-sm font-semibold">Your name</span>
            <input
              id="field-name"
              className={cn(inputClass, fieldErrors.name && invalidClass)}
              value={name}
              onChange={(e) => change("name", e.target.value)}
              onBlur={(e) => blur("name", e.target.value)}
              autoComplete="name"
              placeholder="Thandi Mokoena"
              maxLength={60}
              aria-invalid={Boolean(fieldErrors.name)}
              aria-describedby={describedBy("name")}
            />
            <FieldMessage id="name-error" text={fieldErrors.name} />
          </label>
        )}
        <label className="block">
          <span className="mb-1.5 block text-sm font-semibold">Email</span>
          <input
            id="field-email"
            className={cn(inputClass, fieldErrors.email && invalidClass)}
            type="email"
            inputMode="email"
            value={email}
            onChange={(e) => change("email", e.target.value)}
            onBlur={(e) => blur("email", e.target.value)}
            autoComplete="email"
            placeholder="you@example.com"
            maxLength={254}
            aria-invalid={Boolean(fieldErrors.email)}
            aria-describedby={describedBy("email")}
          />
          <FieldMessage id="email-error" text={fieldErrors.email} />
        </label>
        <label className="block">
          <span className="mb-1.5 block text-sm font-semibold">Password</span>
          <span className="relative block">
            <input
              id="field-password"
              className={cn(inputClass, "pr-12", fieldErrors.password && invalidClass)}
              type={showPassword ? "text" : "password"}
              value={password}
              onChange={(e) => change("password", e.target.value)}
              onBlur={(e) => blur("password", e.target.value)}
              autoComplete={mode === "sign-up" ? "new-password" : "current-password"}
              placeholder={mode === "sign-up" ? "Choose a strong password" : "Your password"}
              maxLength={128}
              aria-invalid={Boolean(fieldErrors.password)}
              aria-describedby={describedBy("password", mode === "sign-up" ? "password-rules" : undefined)}
            />
            <button
              type="button"
              onClick={() => setShowPassword((s) => !s)}
              aria-label={showPassword ? "Hide password" : "Show password"}
              className="absolute right-2 top-1/2 flex size-9 -translate-y-1/2 items-center justify-center rounded-full text-muted-foreground hover:bg-cloud hover:text-foreground"
            >
              {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
            </button>
          </span>
          <FieldMessage id="password-error" text={fieldErrors.password} />
          {mode === "sign-in" && emailEnabled && (
            <Link href="/forgot-password" className="mt-2 inline-block text-sm font-semibold text-primary hover:underline">
              Forgot your password?
            </Link>
          )}
        </label>
        {mode === "sign-up" && <PasswordChecklist id="password-rules" password={password} />}

        <AnimatePresence>
          {formError && (
            <motion.div
              role="alert"
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={{ opacity: 0, height: 0 }}
              className="overflow-hidden"
            >
              <div className="flex gap-3 rounded-2xl border border-coral/30 bg-coral/8 px-4 py-3.5">
                <AlertCircle className="mt-0.5 size-5 shrink-0 text-[#c42d27]" />
                <div className="min-w-0 text-sm">
                  <p className="font-bold text-[#a3221d]">{formError.title}</p>
                  <p className="mt-0.5 text-[#a3221d]/90">{formError.message}</p>
                  {formError.link && (
                    <Link href={formError.link.href} className="mt-1.5 inline-block font-semibold text-primary hover:underline">
                      {formError.link.label}
                    </Link>
                  )}
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        <button
          type="submit"
          disabled={loading !== null || cooldown > 0}
          className="flex w-full items-center justify-center gap-2 rounded-full bg-primary px-6 py-4 text-[17px] font-bold text-primary-foreground shadow-[0_12px_30px_-12px_var(--primary)] transition-transform hover:scale-[1.02] active:scale-[0.98] disabled:opacity-70 disabled:hover:scale-100"
        >
          {loading === "email" && <LoaderCircle className="size-4 animate-spin" />}
          {cooldown > 0 ? `Try again in ${cooldown}s` : t.submit}
        </button>
      </form>

      <p className="mt-6 text-center text-[15px] text-muted-foreground">
        {t.switchText}{" "}
        <Link href={t.switchHref} className="font-semibold text-primary hover:underline">
          {t.switchLink}
        </Link>
      </p>
    </div>
  );
}
