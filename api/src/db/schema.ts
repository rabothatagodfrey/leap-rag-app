import { boolean, index, integer, jsonb, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";
import { user } from "./auth-schema.js";
import type { AnalysisResult } from "../lib/analysis-schema.js";

// Better Auth tables (user, session, account, verification).
// Regenerate with: npx auth@latest generate --config src/lib/auth.ts --output src/db/auth-schema.ts
export * from "./auth-schema.js";

const userId = () =>
  text("user_id")
    .notNull()
    .references(() => user.id, { onDelete: "cascade" });

/** A resume the user uploaded. We keep the extracted text, never the file. */
export const resumes = pgTable(
  "resumes",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: userId(),
    name: text("name").notNull(),
    text: text("text").notNull(),
    isDefault: boolean("is_default").default(false).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index("resumes_user_idx").on(t.userId)],
);

/** One check of a resume against a job post. */
export const analyses = pgTable(
  "analyses",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: userId(),
    resumeId: uuid("resume_id").references(() => resumes.id, { onDelete: "set null" }),
    jobTitle: text("job_title"),
    company: text("company"),
    jobUrl: text("job_url"),
    jobText: text("job_text").notNull(),
    // pending -> matched (requirements + score ready) -> done (plan, prep, tips ready) | failed
    status: text("status").default("pending").notNull(),
    score: integer("score"), // 0-100, how well the resume matches
    chance: integer("chance"), // 0-100, estimated chance of hearing back
    verdict: text("verdict"), // apply | apply_with_gaps | worth_a_try | not_yet
    result: jsonb("result").$type<AnalysisResult>(),
    error: text("error"),
    model: text("model"),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index("analyses_user_idx").on(t.userId)],
);

/** A missing or partial requirement the user can work on. */
export const gaps = pgTable(
  "gaps",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    analysisId: uuid("analysis_id")
      .references(() => analyses.id, { onDelete: "cascade" })
      .notNull(),
    userId: userId(),
    skill: text("skill").notNull(),
    severity: text("severity").default("gap").notNull(), // gap | partial
    status: text("status").default("not_started").notNull(), // not_started | learning | done
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index("gaps_user_idx").on(t.userId)],
);

/** Counters for the app's own rate limits (uploads, job checks). One row per user + action. */
export const appRateLimits = pgTable("app_rate_limits", {
  key: text("key").primaryKey(),
  count: integer("count").notNull(),
  windowStart: timestamp("window_start", { withTimezone: true }).notNull(),
});
