import { Hono } from "hono";
import { z } from "zod";
import { and, desc, eq, gt, inArray } from "drizzle-orm";
import { db } from "../db/index.js";
import { analyses, gaps, resumes } from "../db/schema.js";
import { requireUser, type AuthedEnv } from "../lib/session.js";
import { env } from "../env.js";
import { DAILY_CAP_MESSAGE, limits, rateLimit, takeDailyCheck } from "../lib/rate-limit.js";
import { fetchJobPost, JobFetchError } from "../lib/fetch-job.js";
import { waitUntil } from "@vercel/functions";
import { runAnalysis } from "../lib/analysis.js";
import { expireStaleChecks } from "../lib/stale.js";

export const analysisRoutes = new Hono<AuthedEnv>();
analysisRoutes.use(requireUser);

const listFields = {
  id: analyses.id,
  jobTitle: analyses.jobTitle,
  company: analyses.company,
  jobUrl: analyses.jobUrl,
  score: analyses.score,
  chance: analyses.chance,
  verdict: analyses.verdict,
  status: analyses.status,
  createdAt: analyses.createdAt,
};

/**
 * Runs the analysis after the response is sent. On Vercel, waitUntil keeps the
 * function alive until it finishes; locally the Node server keeps running anyway.
 */
function startInBackground(id: string, resumeText: string) {
  waitUntil(runAnalysis(id, resumeText));
}

async function getResumeText(userId: string, resumeId?: string) {
  const where = resumeId
    ? and(eq(resumes.id, resumeId), eq(resumes.userId, userId))
    : and(eq(resumes.userId, userId), eq(resumes.isDefault, true));
  const [row] = await db.select({ id: resumes.id, text: resumes.text }).from(resumes).where(where).limit(1);
  return row;
}

const createBody = z.object({
  resumeId: z.string().uuid().optional(),
  jobUrl: z.string().max(2000).optional(),
  jobText: z.string().max(30_000).optional(),
});

/** A link kept with the check only if it's a plain http(s) web address (it's shown as a link later). */
function webLink(raw?: string) {
  const value = raw?.trim();
  if (!value) return null;
  try {
    const u = new URL(value);
    return u.protocol === "https:" || u.protocol === "http:" ? u.toString() : null;
  } catch {
    return null;
  }
}

/** The user's check that is still running, if any. One at a time per person (also for Check again). */
async function runningCheck(userId: string) {
  await expireStaleChecks(userId);
  const [row] = await db
    .select({ id: analyses.id })
    .from(analyses)
    .where(
      and(
        eq(analyses.userId, userId),
        inArray(analyses.status, ["pending", "matched"]),
        gt(analyses.updatedAt, new Date(Date.now() - 6 * 60_000)),
      ),
    )
    .limit(1);
  return row?.id ?? null;
}

// Start a new check
analysisRoutes.post("/", rateLimit(limits.check, "checked jobs"), async (c) => {
  const parsed = createBody.safeParse(await c.req.json().catch(() => ({})));
  if (!parsed.success) return c.json({ error: "Something about that request was off. Try again." }, 400);
  const { resumeId, jobUrl, jobText } = parsed.data;
  const userId = c.var.userId;

  const resume = await getResumeText(userId, resumeId);
  if (!resume) return c.json({ error: "Upload a resume first." }, 400);

  const running = await runningCheck(userId);
  if (running) {
    return c.json({ error: "A check is already running. Wait for it to finish first.", id: running }, 429);
  }

  let text = jobText?.trim() ?? "";
  let title: string | null = null;
  let url: string | null = jobUrl?.trim() || null;
  if (text.length < 200) {
    if (!url) return c.json({ error: "Paste a job link, or the job text (at least a few sentences)." }, 400);
    try {
      const job = await fetchJobPost(url);
      text = job.text;
      title = job.title;
      url = job.url;
    } catch (err) {
      const message = err instanceof JobFetchError ? err.message : "We couldn't read that page.";
      return c.json({ error: message, canPaste: true }, 422);
    }
  } else {
    // Job text was pasted: keep the link only if it's a plain web address
    url = webLink(url ?? undefined);
  }

  const cap = await takeDailyCheck(env.DAILY_CHECK_CAP);
  if (!cap.allowed) {
    c.header("Retry-After", String(cap.retryAfter));
    return c.json({ error: DAILY_CAP_MESSAGE, retryAfter: cap.retryAfter, dailyCap: true }, 429);
  }

  const [row] = await db
    .insert(analyses)
    .values({ userId, resumeId: resume.id, jobUrl: url, jobText: text, jobTitle: title })
    .returning({ id: analyses.id });
  startInBackground(row.id, resume.text);
  return c.json({ id: row.id }, 202);
});

// All checks, newest first
analysisRoutes.get("/", async (c) => {
  const rows = await db
    .select(listFields)
    .from(analyses)
    .where(eq(analyses.userId, c.var.userId))
    .orderBy(desc(analyses.createdAt))
    .limit(100);
  return c.json({ analyses: rows });
});

// One check, with its gaps
analysisRoutes.get("/:id", async (c) => {
  const id = c.req.param("id");
  if (!z.string().uuid().safeParse(id).success) return c.json({ error: "Check not found." }, 404);
  await expireStaleChecks(c.var.userId);
  const [row] = await db
    .select()
    .from(analyses)
    .where(and(eq(analyses.id, id), eq(analyses.userId, c.var.userId)));
  if (!row) return c.json({ error: "Check not found." }, 404);
  const gapRows = await db
    .select({ id: gaps.id, skill: gaps.skill, severity: gaps.severity, status: gaps.status })
    .from(gaps)
    .where(eq(gaps.analysisId, id));
  const { userId: _u, ...rest } = row;
  return c.json({ analysis: { ...rest, gaps: gapRows } });
});

// Run a check again (same job, same or another resume)
analysisRoutes.post("/:id/retry", rateLimit(limits.check, "checked jobs"), async (c) => {
  const id = c.req.param("id");
  const body = z.object({ resumeId: z.string().uuid().optional() }).safeParse(await c.req.json().catch(() => ({})));
  const [row] = await db
    .select()
    .from(analyses)
    .where(and(eq(analyses.id, id), eq(analyses.userId, c.var.userId)));
  if (!row) return c.json({ error: "Check not found." }, 404);
  const running = await runningCheck(c.var.userId);
  if (running === id) return c.json({ error: "This check is still running. Wait for it to finish first.", id }, 409);
  if (running) {
    return c.json({ error: "Another check is running. Wait for it to finish first.", id: running }, 429);
  }
  const resume = await getResumeText(c.var.userId, body.success ? body.data.resumeId : undefined);
  if (!resume) return c.json({ error: "Upload a resume first." }, 400);
  const cap = await takeDailyCheck(env.DAILY_CHECK_CAP);
  if (!cap.allowed) {
    c.header("Retry-After", String(cap.retryAfter));
    return c.json({ error: DAILY_CAP_MESSAGE, retryAfter: cap.retryAfter, dailyCap: true }, 429);
  }
  await db.delete(gaps).where(eq(gaps.analysisId, id));
  await db
    .update(analyses)
    .set({ status: "pending", error: null, result: null, score: null, chance: null, verdict: null, resumeId: resume.id, updatedAt: new Date() })
    .where(eq(analyses.id, id));
  startInBackground(id, resume.text);
  return c.json({ id }, 202);
});

analysisRoutes.delete("/:id", async (c) => {
  const [deleted] = await db
    .delete(analyses)
    .where(and(eq(analyses.id, c.req.param("id")), eq(analyses.userId, c.var.userId)))
    .returning({ id: analyses.id });
  if (!deleted) return c.json({ error: "Check not found." }, 404);
  return c.json({ ok: true });
});
