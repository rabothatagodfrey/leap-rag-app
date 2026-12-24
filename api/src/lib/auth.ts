import { betterAuth } from "better-auth";
import { APIError, createAuthMiddleware } from "better-auth/api";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { db } from "../db/index.js";
import * as schema from "../db/schema.js";
import { env, trustedOrigins } from "../env.js";
import { MAX_PASSWORD_LENGTH, missingPasswordRules } from "./password-rules.js";
import { nameError } from "./validation.js";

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
