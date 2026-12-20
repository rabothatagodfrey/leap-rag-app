import { createMiddleware } from "hono/factory";
import { auth } from "./auth.js";

export type AuthedEnv = { Variables: { userId: string } };

/** Rejects the request with 401 unless someone is signed in; sets c.var.userId. */
export const requireUser = createMiddleware<AuthedEnv>(async (c, next) => {
  const session = await auth.api.getSession({ headers: c.req.raw.headers });
  if (!session) return c.json({ error: "Please log in first." }, 401);
  c.set("userId", session.user.id);
  await next();
});
