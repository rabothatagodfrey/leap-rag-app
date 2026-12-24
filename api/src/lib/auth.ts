import { betterAuth } from "better-auth";
import { APIError, createAuthMiddleware } from "better-auth/api";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { like } from "drizzle-orm";
import { db } from "../db/index.js";
import * as schema from "../db/schema.js";
import { env, trustedOrigins } from "../env.js";
import { MAX_PASSWORD_LENGTH, missingPasswordRules } from "./password-rules.js";
import { nameError } from "./validation.js";
import { emailEnabled, sendAlreadyRegisteredEmail, sendResetPasswordEmail, sendVerificationEmail } from "./email.js";

const googleEnabled = Boolean(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET);

export const auth = betterAuth({
  appName: "Leap",
  baseURL: env.BETTER_AUTH_URL,
  secret: env.BETTER_AUTH_SECRET,
  database: drizzleAdapter(db, { provider: "pg", schema }),
  trustedOrigins,
  emailAndPassword: {
    enabled: true,
    minPasswordLength: 8,
    maxPasswordLength: MAX_PASSWORD_LENGTH,
    // With email set up, new accounts must confirm their address before logging in. That also
    // means sign-up answers the same way whether or not the email already has an account.
    requireEmailVerification: emailEnabled,
    autoSignIn: !emailEnabled,
    resetPasswordTokenExpiresIn: 60 * 60,
    revokeSessionsOnPasswordReset: true,
    sendResetPassword: async ({ user, url }) => {
      await sendResetPasswordEmail(user.email, user.name, url);
    },
    onExistingUserSignUp: async ({ user }) => {
      await sendAlreadyRegisteredEmail(user.email, user.name, `${env.WEB_URL}/sign-in`, `${env.WEB_URL}/forgot-password`);
    },
  },
  emailVerification: {
    sendVerificationEmail: async ({ user, url }) => {
      await sendVerificationEmail(user.email, user.name, url);
    },
    sendOnSignUp: true,
    // Someone who hasn't confirmed yet gets a fresh link when they try to log in
    sendOnSignIn: true,
    autoSignInAfterVerification: true,
    expiresIn: 24 * 60 * 60,
  },
  user: {
    deleteUser: {
      // Account deletion asks for the password. Resumes, checks and gaps go with the account
      // (their tables cascade); this clears the user's rate-limit counters too.
      enabled: true,
      afterDelete: async (deleted) => {
        await db.delete(schema.appRateLimits).where(like(schema.appRateLimits.key, `%:${deleted.id}`));
      },
    },
  },
  hooks: {
    // Checked on the server too, so nobody can skip the website's checks
    before: createAuthMiddleware(async (ctx) => {
      const body = (ctx.body ?? {}) as { name?: unknown; password?: unknown; newPassword?: unknown };

      // Passwords: every way of setting one must meet the rules
      const password =
        ctx.path === "/sign-up/email"
          ? body.password
          : ctx.path === "/change-password" || ctx.path === "/reset-password"
            ? body.newPassword
            : undefined;
      if (password !== undefined) {
        const missing = typeof password === "string" ? missingPasswordRules(password) : ["A password"];
        if (missing.length) {
          throw new APIError("BAD_REQUEST", {
            code: "WEAK_PASSWORD",
            message: `Your password needs: ${missing.map((l) => l[0].toLowerCase() + l.slice(1)).join(", ")}.`,
          });
        }
      }

      // Names: required on sign-up, checked whenever they change, and tidied up
      if (ctx.path === "/sign-up/email" || (ctx.path === "/update-user" && body.name !== undefined)) {
        const problem = nameError(body.name);
        if (problem) throw new APIError("BAD_REQUEST", { code: "INVALID_NAME", message: problem });
        return { context: { body: { ...body, name: (body.name as string).trim().replace(/\s+/g, " ") } } };
      }
    }),
  },
  // Limits per network address, counted in the database so they hold across Vercel's servers
  rateLimit: {
    enabled: true,
    storage: "database",
    window: 60,
    max: 100,
    customRules: {
      "/sign-in/email": { window: 60, max: 5 },
      "/sign-in/social": { window: 60, max: 10 },
      "/sign-up/email": { window: 600, max: 5 },
      "/change-password": { window: 600, max: 5 },
      "/update-user": { window: 60, max: 10 },
      "/delete-user": { window: 600, max: 5 },
      "/request-password-reset": { window: 600, max: 3 },
      "/reset-password": { window: 600, max: 10 },
      "/send-verification-email": { window: 600, max: 3 },
    },
  },
  advanced: {
    ipAddress: {
      // Vercel sets x-vercel-forwarded-for itself, so it can't be faked by the visitor
      ipAddressHeaders: ["x-vercel-forwarded-for", "x-real-ip", "x-forwarded-for"],
    },
  },
  socialProviders: googleEnabled
    ? {
        google: {
          clientId: env.GOOGLE_CLIENT_ID!,
          clientSecret: env.GOOGLE_CLIENT_SECRET!,
        },
      }
    : {},
});

export const authProviders = { emailPassword: true, google: googleEnabled, email: emailEnabled };

export type Session = typeof auth.$Infer.Session;
