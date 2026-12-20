import { z } from "zod";

const schema = z.object({
  PORT: z.coerce.number().default(8787),
  WEB_URL: z.string().default("http://localhost:3000"),
  DATABASE_URL: z.string().optional(),
  AI_PROVIDER: z.enum(["lmstudio", "gateway"]).default("lmstudio"),
  LMSTUDIO_BASE_URL: z.string().default("http://127.0.0.1:1234/v1"),
  LMSTUDIO_MODEL: z.string().default("qwen/qwen3.5-9b"),
  AI_GATEWAY_API_KEY: z.string().optional(),
  GATEWAY_MODEL: z.string().default("google/gemini-2.5-flash"),
});

export const env = schema.parse(process.env);
