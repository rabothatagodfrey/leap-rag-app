import { z } from "zod";

// On Vercel the website and API share one address, so it defaults to this deployment's own URL.
const vercelUrl =
  process.env.VERCEL_ENV === "production" && process.env.VERCEL_PROJECT_PRODUCTION_URL
    ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
    : process.env.VERCEL_URL
      ? `https://${process.env.VERCEL_URL}`
      : undefined;
const siteUrl = vercelUrl ?? "http://localhost:3000";

const schema = z.object({
  PORT: z.coerce.number().default(8787),
  WEB_URL: z.string().default(siteUrl),
  DATABASE_URL: z.string().optional(),
  // Auth. BETTER_AUTH_URL is the web app's URL, because the web app proxies /api/* to this API.
  BETTER_AUTH_URL: z.string().default(siteUrl),
  BETTER_AUTH_SECRET: z.string().min(32, "BETTER_AUTH_SECRET must be at least 32 characters"),
  GOOGLE_CLIENT_ID: z.string().optional(),
  GOOGLE_CLIENT_SECRET: z.string().optional(),
  // Local development uses LM Studio; on Vercel the default is Gemini when its key is set, else AI Gateway
  AI_PROVIDER: z
    .enum(["lmstudio", "gateway", "google"])
    .default(
      process.env.VERCEL ? (process.env.GOOGLE_GENERATIVE_AI_API_KEY ? "google" : "gateway") : "lmstudio",
    ),
  LMSTUDIO_BASE_URL: z.string().default("http://127.0.0.1:1234/v1"),
  LMSTUDIO_MODEL: z.string().default("qwen/qwen3.5-9b"),
  AI_GATEWAY_API_KEY: z.string().optional(),
  GATEWAY_MODEL: z.string().default("alibaba/qwen3.7-flash"),
  // Google Gemini (free key from aistudio.google.com). If you hit the daily limit, try gemini-3.5-flash-lite.
  GOOGLE_GENERATIVE_AI_API_KEY: z.string().optional(),
  // Email (verification and password reset). Works with Gmail: smtp.gmail.com, port 465,
  // your Gmail address and an app password. Leave empty to turn email features off.
  SMTP_HOST: z.string().optional(),
  SMTP_PORT: z.coerce.number().int().positive().default(465),
  SMTP_USER: z.string().optional(),
  SMTP_PASS: z.string().optional(),
  EMAIL_FROM: z.string().optional(),
  // Most job checks the whole app may start per day (each check uses 2 AI requests)
  DAILY_CHECK_CAP: z.coerce.number().int().positive().default(100),
  // Secret for running the live AI test at /health/ai?live=1 on Vercel (send as "Authorization: Bearer <token>")
  HEALTH_TOKEN: z.string().min(24).optional(),
  GOOGLE_MODEL: z.string().default("gemini-3.8-flash"),
});

export const env = schema.parse(process.env);

// Every address this deployment answers on (production domain plus its own deployment URL).
export const trustedOrigins = [
  ...new Set(
    [env.WEB_URL, process.env.VERCEL_URL && `https://${process.env.VERCEL_URL}`].filter(
      (u): u is string => Boolean(u),
    ),
  ),
];
