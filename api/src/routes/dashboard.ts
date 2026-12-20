import { Hono } from "hono";
import { desc, eq } from "drizzle-orm";
import { db } from "../db/index.js";
import { analyses, gaps, resumes } from "../db/schema.js";
import { requireUser, type AuthedEnv } from "../lib/session.js";
import { expireStaleChecks } from "../lib/stale.js";

export const dashboardRoutes = new Hono<AuthedEnv>();
dashboardRoutes.use(requireUser);

type SkillStatus = "not_started" | "learning" | "done";

// Everything the dashboard needs in one call
dashboardRoutes.get("/", async (c) => {
  const userId = c.var.userId;
  await expireStaleChecks(userId);
  const [checks, gapRows, resumeRows] = await Promise.all([
    db
      .select({
        id: analyses.id,
        jobTitle: analyses.jobTitle,
        company: analyses.company,
        score: analyses.score,
        chance: analyses.chance,
        verdict: analyses.verdict,
        status: analyses.status,
        createdAt: analyses.createdAt,
      })
      .from(analyses)
      .where(eq(analyses.userId, userId))
      .orderBy(desc(analyses.createdAt)),
    db
      .select({ id: gaps.id, skill: gaps.skill, status: gaps.status, severity: gaps.severity, analysisId: gaps.analysisId })
      .from(gaps)
      .where(eq(gaps.userId, userId)),
    db.select({ id: resumes.id }).from(resumes).where(eq(resumes.userId, userId)),
  ]);

  const scored = checks.filter((a) => a.score != null);
  const avgScore = scored.length ? Math.round(scored.reduce((s, a) => s + (a.score ?? 0), 0) / scored.length) : null;

  // Group the same skill across jobs (case-insensitive)
  const skills = new Map<string, { skill: string; jobs: number; ids: string[]; statuses: SkillStatus[] }>();
  for (const g of gapRows) {
    const key = g.skill.trim().toLowerCase();
    const entry = skills.get(key) ?? { skill: g.skill.trim(), jobs: 0, ids: [], statuses: [] };
    entry.jobs += 1;
    entry.ids.push(g.id);
    entry.statuses.push(g.status as SkillStatus);
    skills.set(key, entry);
  }
  const skillList = [...skills.values()]
    .map(({ statuses, ...s }) => ({
      ...s,
      status: (statuses.every((x) => x === "done")
        ? "done"
        : statuses.some((x) => x !== "not_started")
          ? "learning"
          : "not_started") as SkillStatus,
    }))
    .sort((a, b) => (a.status === "done" ? 1 : 0) - (b.status === "done" ? 1 : 0) || b.jobs - a.jobs)
    .slice(0, 8);

  return c.json({
    stats: {
      checks: checks.length,
      avgScore,
      gapsClosed: gapRows.filter((g) => g.status === "done").length,
      gapsOpen: gapRows.filter((g) => g.status !== "done").length,
      resumes: resumeRows.length,
    },
    // Each job with its own skills to work on
    jobs: checks.slice(0, 200).map((j) => ({
      ...j,
      gaps: gapRows
        .filter((g) => g.analysisId === j.id)
        .map(({ analysisId: _a, ...g }) => g),
    })),
    skills: skillList,
  });
});
