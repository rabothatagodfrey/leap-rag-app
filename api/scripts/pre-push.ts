// Runs before `drizzle-kit push`. The first scaffold had a "cvs" table (now "resumes")
// and older versions of "analyses" and "gaps". Drizzle would stop and ask whether
// they were renamed, so we drop those old tables first, but only when they are empty.
import pg from "pg";

const url = process.env.DATABASE_URL;
if (!url) {
  console.error("DATABASE_URL is not set. Copy .env.example to .env first.");
  process.exit(1);
}

const client = new pg.Client({ connectionString: url });
await client.connect();
try {
  const { rows } = await client.query(
    "SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'cvs'",
  );
  if (rows.length) {
    const counts = await client.query(
      "SELECT (SELECT count(*) FROM cvs)::int AS cvs, (SELECT count(*) FROM analyses)::int AS analyses",
    );
    const { cvs, analyses } = counts.rows[0];
    if (cvs > 0 || analyses > 0) {
      console.error("Old 'cvs'/'analyses' tables have data. Back them up and remove them by hand, then run db:push again.");
      process.exit(1);
    }
    await client.query("DROP TABLE IF EXISTS gaps, analyses, cvs CASCADE");
    console.info("Removed the old empty scaffold tables (cvs, analyses, gaps).");
  }
} finally {
  await client.end();
}
