// Creates the database named in DATABASE_URL if it doesn't exist yet.
// Usage: pnpm db:create
import pg from "pg";

const url = process.env.DATABASE_URL;
if (!url) {
  console.error("DATABASE_URL is not set. Copy .env.example to .env first.");
  process.exit(1);
}

const target = new URL(url);
const dbName = decodeURIComponent(target.pathname.slice(1));
if (!/^[a-zA-Z0-9_]+$/.test(dbName)) {
  console.error(`Invalid database name: "${dbName}"`);
  process.exit(1);
}

// Connect to the default "postgres" database to create the target one
const admin = new URL(url);
admin.pathname = "/postgres";
const client = new pg.Client({ connectionString: admin.toString() });

try {
  await client.connect();
  const { rowCount } = await client.query("SELECT 1 FROM pg_database WHERE datname = $1", [dbName]);
  if (rowCount) {
    console.info(`Database "${dbName}" already exists.`);
  } else {
    await client.query(`CREATE DATABASE "${dbName}"`);
    console.info(`Created database "${dbName}".`);
  }
} catch (err) {
  console.error("Could not create the database:", (err as Error).message);
  process.exitCode = 1;
} finally {
  await client.end();
}
