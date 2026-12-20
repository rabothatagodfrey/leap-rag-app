import { Hono } from "hono";
import { z } from "zod";
import { and, eq } from "drizzle-orm";
import { db } from "../db/index.js";
import { gaps } from "../db/schema.js";
import { requireUser, type AuthedEnv } from "../lib/session.js";

export const gapRoutes = new Hono<AuthedEnv>();
gapRoutes.use(requireUser);

// Mark a gap as not started, learning or done
gapRoutes.patch("/:id", async (c) => {
  const body = z
    .object({ status: z.enum(["not_started", "learning", "done"]) })
    .safeParse(await c.req.json().catch(() => ({})));
  if (!body.success) return c.json({ error: "Status must be not_started, learning or done." }, 400);
  const [row] = await db
    .update(gaps)
    .set({ status: body.data.status, updatedAt: new Date() })
    .where(and(eq(gaps.id, c.req.param("id")), eq(gaps.userId, c.var.userId)))
    .returning({ id: gaps.id, status: gaps.status });
  if (!row) return c.json({ error: "Gap not found." }, 404);
  return c.json({ gap: row });
});
