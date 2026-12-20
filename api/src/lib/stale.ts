import { and, eq, inArray, lt } from "drizzle-orm";
import { db } from "../db/index.js";
import { analyses } from "../db/schema.js";

/** A check that hasn't moved for this long was cut off (a restart or a function timeout). */
const STALE_AFTER_MS = 6 * 60_000;

/** Marks a user's cut-off checks as failed so they can retry instead of waiting forever. */
export async function expireStaleChecks(userId: string) {
  await db
    .update(analyses)
    .set({ status: "failed", error: "This check was interrupted before it finished. Try again.", updatedAt: new Date() })
    .where(
      and(
        eq(analyses.userId, userId),
        inArray(analyses.status, ["pending", "matched"]),
        lt(analyses.updatedAt, new Date(Date.now() - STALE_AFTER_MS)),
      ),
    );
}
