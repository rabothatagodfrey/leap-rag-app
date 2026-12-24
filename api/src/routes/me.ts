import { Hono } from "hono";
import { eq } from "drizzle-orm";
import { auth } from "../lib/auth.js";
import { db } from "../db/index.js";
import { analyses, resumes } from "../db/schema.js";
import { requireUser, type AuthedEnv } from "../lib/session.js";
import { limits, rateLimit } from "../lib/rate-limit.js";

export const me = new Hono<AuthedEnv>();

// Returns the signed-in user, or 401
me.get("/", async (c) => {
  const session = await auth.api.getSession({ headers: c.req.raw.headers });
  if (!session) return c.json({ error: "Not signed in" }, 401);
  return c.json({ user: session.user });
});

// Deletes every resume and check (and their gaps); the account stays
me.delete("/data", requireUser, rateLimit(limits.deleteData, "deleted data"), async (c) => {
  await db.delete(analyses).where(eq(analyses.userId, c.var.userId));
  await db.delete(resumes).where(eq(resumes.userId, c.var.userId));
  return c.json({ ok: true });
});
