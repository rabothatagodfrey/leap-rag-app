import { z } from "zod";

const schema = z.object({
  PORT: z.coerce.number().default(8787),
  WEB_URL: z.string().default("http://localhost:3000"),
  DATABASE_URL: z.string().optional(),
  // Auth. BETTER_AUTH_URL is the web app's URL, because the web app proxies /api/* to this API.
  BETTER_AUTH_URL: z.string().default("http://localhost:3000"),
  BETTER_AUTH_SECRET: z.string().min(32, "BETTER_AUTH_SECRET must be at least 32 characters"),
  GOOGLE_CLIENT_ID: z.string().optional(),
  GOOGLE_CLIENT_SECRET: z.string().optional(),
  // Local development uses LM Studio; on Vercel the default is AI Gateway
  AI_PROVIDER: z.enum(["lmstudio", "gateway"]).default(process.env.VERCEL ? "gateway" : "lmstudio"),
  LMSTUDIO_BASE_URL: z.string().default("http://127.0.0.1:1234/v1"),
  LMSTUDIO_MODEL: z.string().default("qwen/qwen3.5-9b"),
  AI_GATEWAY_API_KEY: z.string().optional(),
  GATEWAY_MODEL: z.string().default("alibaba/qwen3.7-flash"),
});

export const env = schema.parse(process.env);
