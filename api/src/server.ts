// Local dev server: `pnpm dev`
import { serve } from "@hono/node-server";
import { inArray } from "drizzle-orm";
import app from "./app.js";
import { env } from "./env.js";
import { db } from "./db/index.js";
import { analyses } from "./db/schema.js";

// Checks run inside this process. If it restarted mid-check, those checks can never
// finish, so mark them as failed: the user can retry straight away instead of waiting.
async function failInterruptedChecks() {
  try {
    const rows = await db
      .update(analyses)
      .set({
        status: "failed",
        error: "Leap restarted while this check was running. Try again.",
        updatedAt: new Date(),
      })
      .where(inArray(analyses.status, ["pending", "matched"]))
      .returning({ id: analyses.id });
    if (rows.length) console.info(`Marked ${rows.length} interrupted check(s) as failed.`);
  } catch (err) {
    console.warn("Couldn't tidy interrupted checks (is the database up?)", (err as Error).message);
  }
}

serve({ fetch: app.fetch, port: env.PORT }, (info) => {
  console.info(`leap-api running on http://localhost:${info.port}`);
  void failInterruptedChecks();
});
