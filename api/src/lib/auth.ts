import { betterAuth } from "better-auth";
import { APIError, createAuthMiddleware } from "better-auth/api";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { db } from "../db/index.js";
import * as schema from "../db/schema.js";
import { env, trustedOrigins } from "../env.js";
import { MAX_PASSWORD_LENGTH, missingPasswordRules } from "./password-rules.js";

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
    autoSignIn: true,
  },
  hooks: {
    // Every way of setting a password must meet the rules, not just the sign-up form
    before: createAuthMiddleware(async (ctx) => {
      const body = (ctx.body ?? {}) as { password?: unknown; newPassword?: unknown };
      const password =
        ctx.path === "/sign-up/email"
          ? body.password
          : ctx.path === "/change-password" || ctx.path === "/reset-password"
            ? body.newPassword
            : undefined;
      if (password === undefined) return;
      const missing = typeof password === "string" ? missingPasswordRules(password) : ["A password"];
      if (missing.length) {
        throw new APIError("BAD_REQUEST", {
          code: "WEAK_PASSWORD",
          message: `Your password needs: ${missing.map((l) => l[0].toLowerCase() + l.slice(1)).join(", ")}.`,
        });
      }
    }),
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

export const authProviders = { emailPassword: true, google: googleEnabled };

export type Session = typeof auth.$Infer.Session;
