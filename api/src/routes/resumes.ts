import { Hono } from "hono";
import { bodyLimit } from "hono/body-limit";
import { and, desc, eq } from "drizzle-orm";
import { db } from "../db/index.js";
import { resumes } from "../db/schema.js";
import { requireUser, type AuthedEnv } from "../lib/session.js";
import { limits, rateLimit } from "../lib/rate-limit.js";
import { extractResumeText, MAX_RESUME_BYTES, ResumeError } from "../lib/extract-resume.js";

export const resumeRoutes = new Hono<AuthedEnv>();
resumeRoutes.use(requireUser);

const summary = {
  id: resumes.id,
  name: resumes.name,
  isDefault: resumes.isDefault,
  createdAt: resumes.createdAt,
};

// List the user's resumes, default first
resumeRoutes.get("/", async (c) => {
  const rows = await db
    .select(summary)
    .from(resumes)
    .where(eq(resumes.userId, c.var.userId))
    .orderBy(desc(resumes.isDefault), desc(resumes.createdAt));
  return c.json({ resumes: rows });
});

/** A tidy display name for an uploaded file: no folders, no hidden characters, at most 120 characters. */
export function cleanFileName(raw: string) {
  const base = raw.split(/[\\/]/).pop() ?? "";
  // Control and direction characters are matched on purpose here, to remove them
  // eslint-disable-next-line no-control-regex
  const clean = base.replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u202a-\u202e\u2066-\u2069]/g, "").replace(/\s+/g, " ").trim();
  if (!clean) return "Resume";
  if (clean.length <= 120) return clean;
  const dot = clean.lastIndexOf(".");
  const ext = dot > 0 && clean.length - dot <= 6 ? clean.slice(dot) : "";
  return clean.slice(0, 120 - ext.length - 1).trimEnd() + "…" + ext;
}

// Upload a resume (multipart form, field "file")
resumeRoutes.post(
  "/",
  rateLimit(limits.upload, "uploaded"),
  // Refuse oversized uploads before reading them (1 MB file plus room for the form wrapper)
  bodyLimit({
    maxSize: MAX_RESUME_BYTES + 64 * 1024,
    onError: (c) => c.json({ error: "That file is too big. Resumes must be 1 MB or smaller." }, 413),
  }),
  async (c) => {
    const body = await c.req.parseBody();
    const file = body.file;
    if (!(file instanceof File)) return c.json({ error: "Choose a resume file to upload." }, 400);

    let text: string;
    try {
      text = await extractResumeText(file);
    } catch (err) {
      if (err instanceof ResumeError) return c.json({ error: err.message }, 400);
      console.error("resume parse failed", err);
      return c.json({ error: "We couldn't read that file. Try saving it again as a PDF." }, 400);
    }

    const existing = await db.select({ id: resumes.id }).from(resumes).where(eq(resumes.userId, c.var.userId)).limit(1);
    const [row] = await db
      .insert(resumes)
      .values({ userId: c.var.userId, name: cleanFileName(file.name), text, isDefault: existing.length === 0 })
      .returning(summary);
    return c.json({ resume: { ...row, characters: text.length } }, 201);
  },
);

// Make one resume the default
resumeRoutes.patch("/:id/default", async (c) => {
  const id = c.req.param("id");
  const owned = await db
    .select({ id: resumes.id })
    .from(resumes)
    .where(and(eq(resumes.id, id), eq(resumes.userId, c.var.userId)));
  if (!owned.length) return c.json({ error: "Resume not found." }, 404);
  await db.transaction(async (tx) => {
    await tx.update(resumes).set({ isDefault: false }).where(eq(resumes.userId, c.var.userId));
    await tx.update(resumes).set({ isDefault: true }).where(eq(resumes.id, id));
  });
  return c.json({ ok: true });
});

// Delete a resume (past checks stay, without a resume link)
resumeRoutes.delete("/:id", async (c) => {
  const id = c.req.param("id");
  const [deleted] = await db
    .delete(resumes)
    .where(and(eq(resumes.id, id), eq(resumes.userId, c.var.userId)))
    .returning({ id: resumes.id, isDefault: resumes.isDefault });
  if (!deleted) return c.json({ error: "Resume not found." }, 404);
  if (deleted.isDefault) {
    const [next] = await db
      .select({ id: resumes.id })
      .from(resumes)
      .where(eq(resumes.userId, c.var.userId))
      .orderBy(desc(resumes.createdAt))
      .limit(1);
    if (next) await db.update(resumes).set({ isDefault: true }).where(eq(resumes.id, next.id));
  }
  return c.json({ ok: true });
});
