import { timingSafeEqual } from "node:crypto";
import { Hono } from "hono";
import { generateText } from "ai";
import { sql } from "drizzle-orm";
import { db } from "../db/index.js";
import { env } from "../env.js";
import { getModel, modelLabel, modelOptions, modelReasoning } from "../lib/ai.js";

export const health = new Hono();

// Basic liveness check
health.get("/", (c) => c.json({ status: "ok", service: "leap-api" }));

// Checks the Postgres connection. Details of a failure go to the server log, never to the visitor.
health.get("/db", async (c) => {
  try {
    await db.execute(sql`select 1`);
    return c.json({ status: "ok" });
  } catch (err) {
    console.error("[health/db] failed:", err);
    return c.json({ status: "error" }, 500);
  }
});

// Can the rate limiter tell visitors apart? Says only whether an address was found, never the address.
health.get("/ip", (c) => {
  const h = c.req.raw.headers;
  const header = ["x-vercel-forwarded-for", "x-real-ip", "x-forwarded-for"].find((k) => h.get(k));
  return c.json({ status: header ? "ok" : "missing", header: header ?? null });
});

function hasHealthToken(header: string | undefined) {
  if (!env.HEALTH_TOKEN || !header) return false;
  const given = Buffer.from(header.replace(/^Bearer\s+/i, ""));
  const expected = Buffer.from(env.HEALTH_TOKEN);
  return given.length === expected.length && timingSafeEqual(given, expected);
}

/**
 * Which AI model is set up. Every live test costs a real AI call, so on Vercel the live
 * test (?live=1) only runs with the HEALTH_TOKEN; otherwise anyone could use up the free quota.
 */
health.get("/ai", async (c) => {
  const wantsLive = c.req.query("live") === "1";
  const allowed = !process.env.VERCEL || hasHealthToken(c.req.header("authorization"));
  if (!wantsLive || !allowed) {
    return c.json({
      status: "ok",
      model: modelLabel(),
      live: false,
      note: wantsLive ? "The live AI test needs the health token." : "Add ?live=1 (and the health token on Vercel) to test the model.",
    });
  }
  const started = Date.now();
  try {
    const { text } = await generateText({
      model: getModel(),
      prompt: "Reply with exactly: ok",
      maxOutputTokens: 10,
      maxRetries: 0,
      reasoning: modelReasoning(),
      providerOptions: modelOptions(),
    });
    return c.json({ status: "ok", model: modelLabel(), live: true, reply: text.trim(), ms: Date.now() - started });
  } catch (err) {
    console.error("[health/ai] failed:", err);
    // Only someone holding the token gets here, so a short reason is fine
    return c.json({ status: "error", model: modelLabel(), live: true, message: String(err).slice(0, 300) }, 500);
  }
});
