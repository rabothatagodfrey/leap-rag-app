import { Hono } from "hono";
import { generateText } from "ai";
import { sql } from "drizzle-orm";
import { db } from "../db/index.js";
import { getModel, modelLabel, modelOptions, modelReasoning } from "../lib/ai.js";

export const health = new Hono();

// Basic liveness check
health.get("/", (c) => c.json({ status: "ok", service: "leap-api" }));

// Checks the Postgres connection
health.get("/db", async (c) => {
  try {
    await db.execute(sql`select 1`);
    return c.json({ status: "ok" });
  } catch (err) {
    return c.json({ status: "error", message: String(err) }, 500);
  }
});

// Checks the model (LM Studio or Gateway) and reports latency
// Can the rate limiter tell visitors apart? Says only whether an address was found, never the address.
health.get("/ip", (c) => {
  const h = c.req.raw.headers;
  const header = ["x-vercel-forwarded-for", "x-real-ip", "x-forwarded-for"].find((k) => h.get(k));
  return c.json({ status: header ? "ok" : "missing", header: header ?? null });
});

health.get("/ai", async (c) => {
  const started = Date.now();
  try {
    const { text } = await generateText({
      model: getModel(),
      prompt: "Reply with exactly: ok",
      maxOutputTokens: 10,
      reasoning: modelReasoning(),
      providerOptions: modelOptions(),
    });
    return c.json({ status: "ok", model: modelLabel(), reply: text.trim(), ms: Date.now() - started });
  } catch (err) {
    return c.json({ status: "error", model: modelLabel(), message: String(err) }, 500);
  }
});
