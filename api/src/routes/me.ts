import { Hono } from "hono";
import { auth } from "../lib/auth.js";

export const me = new Hono();

// Returns the signed-in user, or 401
me.get("/", async (c) => {
  const session = await auth.api.getSession({ headers: c.req.raw.headers });
  if (!session) return c.json({ error: "Not signed in" }, 401);
  return c.json({ user: session.user });
});
