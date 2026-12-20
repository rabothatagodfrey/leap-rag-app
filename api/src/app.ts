import { Hono } from "hono";
import { cors } from "hono/cors";
import { logger } from "hono/logger";
import { env } from "./env.js";
import { health } from "./routes/health.js";

const app = new Hono();

app.use(logger());
app.use("*", cors({ origin: env.WEB_URL, credentials: true }));

app.route("/health", health);

export default app;
