import { sql } from "drizzle-orm";
import { createMiddleware } from "hono/factory";
import { db } from "../db/index.js";
import type { AuthedEnv } from "./session.js";

type Rule = { name: string; max: number; windowSeconds: number };

/** Limits for the app's own actions, per signed-in user. */
export const limits = {
  upload: [{ name: "upload-hour", max: 10, windowSeconds: 3600 }],
  check: [
    { name: "check-minute", max: 3, windowSeconds: 60 },
    { name: "check-day", max: 30, windowSeconds: 86_400 },
  ],
  preview: [{ name: "preview", max: 20, windowSeconds: 600 }],
  deleteData: [{ name: "delete-data", max: 5, windowSeconds: 600 }],
} satisfies Record<string, Rule[]>;

/**
 * Counts one use and says whether it's allowed. A single SQL statement does the
 * read-and-increment, so two requests at the same moment can't both slip through.
 */
async function consume(userId: string, rule: Rule) {
  const key = `${rule.name}:${userId}`;
  const window = `${rule.windowSeconds} seconds`;
  const res = await db.execute<{ count: number; retry_after: number }>(sql`
    insert into app_rate_limits (key, count, window_start) values (${key}, 1, now())
    on conflict (key) do update set
      count = case when app_rate_limits.window_start <= now() - ${window}::interval then 1 else app_rate_limits.count + 1 end,
      window_start = case when app_rate_limits.window_start <= now() - ${window}::interval then now() else app_rate_limits.window_start end
    returning count, ceil(extract(epoch from (window_start + ${window}::interval - now())))::int as retry_after
  `);
  const row = res.rows[0];
  return { allowed: row.count <= rule.max, retryAfter: Math.max(1, row.retry_after) };
}

function wait(seconds: number) {
  if (seconds < 90) return `${seconds} seconds`;
  if (seconds < 5400) return `${Math.ceil(seconds / 60)} minutes`;
  return `${Math.ceil(seconds / 3600)} hours`;
}

/** Middleware: rejects with 429 and a clear message when any of the rules is used up. Use after requireUser. */
export function rateLimit(rules: Rule[], what: string) {
  return createMiddleware<AuthedEnv>(async (c, next) => {
    for (const rule of rules) {
      const { allowed, retryAfter } = await consume(c.var.userId, rule);
      if (!allowed) {
        c.header("Retry-After", String(retryAfter));
        return c.json(
          { error: `You've ${what} a lot in a short time. Try again in ${wait(retryAfter)}.`, retryAfter },
          429,
        );
      }
    }
    await next();
  });
}

/** Today's date in South Africa, plus seconds until midnight there (when the daily cap resets). */
function saToday() {
  const now = new Date();
  const day = new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Johannesburg" }).format(now); // YYYY-MM-DD
  const midnight = new Date(`${day}T00:00:00+02:00`).getTime() + 86_400_000;
  return { day, secondsLeft: Math.max(60, Math.ceil((midnight - now.getTime()) / 1000)) };
}

/**
 * App-wide cap on job checks per day, across every user, so the free AI quota can't be used up
 * by one person making many accounts. Counts only checks that actually start.
 */
export async function takeDailyCheck(cap: number) {
  const { day, secondsLeft } = saToday();
  const key = `global-checks:${day}`;
  const res = await db.execute<{ count: number }>(sql`
    insert into app_rate_limits (key, count, window_start) values (${key}, 1, now())
    on conflict (key) do update set count = app_rate_limits.count + 1
    returning count
  `);
  const count = res.rows[0].count;
  if (count === 1) {
    // First check of a new day: clear out old days' counters
    await db.execute(sql`delete from app_rate_limits where key like 'global-checks:%' and key < ${key}`);
  }
  return { allowed: count <= cap, retryAfter: secondsLeft };
}

export const DAILY_CAP_MESSAGE =
  "Leap has reached today's limit of free checks. Please try again tomorrow; your resume and past checks are safe.";
