import { integer, jsonb, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";

// Better Auth will add the user/session tables; userId links to them later.

export const cvs = pgTable("cvs", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: text("user_id").notNull(),
  label: text("label"),
  text: text("text").notNull(), // extracted CV text, never the file
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const analyses = pgTable("analyses", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: text("user_id").notNull(),
  cvId: uuid("cv_id").references(() => cvs.id, { onDelete: "cascade" }),
  jobTitle: text("job_title"),
  company: text("company"),
  jobUrl: text("job_url"),
  jobText: text("job_text").notNull(),
  score: integer("score"), // 0–100
  verdict: text("verdict"), // "apply" | "apply_with_gaps" | "not_yet"
  result: jsonb("result"), // full structured analysis
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const gaps = pgTable("gaps", {
  id: uuid("id").primaryKey().defaultRandom(),
  analysisId: uuid("analysis_id")
    .references(() => analyses.id, { onDelete: "cascade" })
    .notNull(),
  skill: text("skill").notNull(),
  status: text("status").default("not_started").notNull(), // not_started | learning | done
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});
