import { Hono } from "hono";
import { z } from "zod";
import { requireUser, type AuthedEnv } from "../lib/session.js";
import { limits, rateLimit } from "../lib/rate-limit.js";
import { fetchJobPost, JobFetchError } from "../lib/fetch-job.js";

export const jobRoutes = new Hono<AuthedEnv>();
jobRoutes.use(requireUser);

// Read a job post from a link, so the user can check it before running an analysis
jobRoutes.post("/preview", rateLimit(limits.preview, "looked up job links"), async (c) => {
  const body = z.object({ url: z.string().min(1) }).safeParse(await c.req.json().catch(() => ({})));
  if (!body.success) return c.json({ error: "Paste a job link first." }, 400);
  try {
    const job = await fetchJobPost(body.data.url);
    return c.json({ job: { ...job, preview: job.text.slice(0, 600) } });
  } catch (err) {
    const message = err instanceof JobFetchError ? err.message : "We couldn't read that page.";
    if (!(err instanceof JobFetchError)) console.error("job fetch failed", err);
    return c.json({ error: message, canPaste: true }, 422);
  }
});
