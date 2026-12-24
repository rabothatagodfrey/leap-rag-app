import { Hono } from "hono";
import { cors } from "hono/cors";
import { logger } from "hono/logger";
import { secureHeaders } from "hono/secure-headers";
import { bodyLimit } from "hono/body-limit";
import { HTTPException } from "hono/http-exception";
import { env, trustedOrigins } from "./env.js";
import { auth, authProviders } from "./lib/auth.js";
import { health } from "./routes/health.js";
import { me } from "./routes/me.js";
import { resumeRoutes } from "./routes/resumes.js";
import { jobRoutes } from "./routes/jobs.js";
import { analysisRoutes } from "./routes/analyses.js";
import { gapRoutes } from "./routes/gaps.js";
import { dashboardRoutes } from "./routes/dashboard.js";

const app = new Hono();

app.use(logger());
// Same protections on API responses (on Vercel, /api is served by this service directly)
app.use(
  secureHeaders({
    contentSecurityPolicy: { defaultSrc: ["'none'"], frameAncestors: ["'none'"] },
    xFrameOptions: "DENY",
    referrerPolicy: "strict-origin-when-cross-origin",
    strictTransportSecurity: "max-age=63072000; includeSubDomains",
    crossOriginResourcePolicy: "same-origin",
  }),
);
app.use(
  "/api/*",
  cors({
    origin: env.WEB_URL,
    credentials: true,
    allowHeaders: ["Content-Type", "Authorization"],
    allowMethods: ["GET", "POST", "PATCH", "DELETE", "OPTIONS"],
  }),
);

// Requests may be at most 256 KB (room for a 30,000-character job post in any language).
// Resume uploads have their own 1 MB limit on that route.
const smallBody = bodyLimit({
  maxSize: 256 * 1024,
  onError: (c) => c.json({ error: "That request is too big." }, 413),
});
app.use("/api/*", (c, next) =>
  c.req.method === "POST" && c.req.path === "/api/resumes" ? next() : smallBody(c, next),
);

// Changes (anything but GET) must come from Leap's own pages. Better Auth checks its own
// routes the same way; this covers Leap's routes, so another website can't act for a
// logged-in visitor. Requests with no browser origin at all (scripts, health checks) carry
// no visitor's cookie, so they're let through.
app.use("/api/*", async (c, next) => {
  if (["GET", "HEAD", "OPTIONS"].includes(c.req.method) || c.req.path.startsWith("/api/auth/")) return next();
  const origin = c.req.header("origin");
  const site = c.req.header("sec-fetch-site");
  const foreign = origin ? !trustedOrigins.includes(origin) : site === "cross-site";
  if (foreign) return c.json({ error: "This request came from another website, so it was blocked." }, 403);
  return next();
});

// Better Auth: sign up, sign in, sign out, sessions, Google OAuth
app.on(["GET", "POST"], "/api/auth/*", (c) => auth.handler(c.req.raw));

// Which sign-in methods are switched on (the web app uses this to show/hide Google)
app.get("/api/auth-providers", (c) => c.json(authProviders));

app.route("/api/me", me);
app.route("/api/resumes", resumeRoutes);
app.route("/api/jobs", jobRoutes);
app.route("/api/analyses", analysisRoutes);
app.route("/api/gaps", gapRoutes);
app.route("/api/dashboard", dashboardRoutes);
app.route("/health", health);

app.notFound((c) => c.json({ error: "Not found." }, 404));

// One place for unexpected errors: no internal details go to the visitor, the full error goes to the log
app.onError((err, c) => {
  if (err instanceof HTTPException) return err.getResponse();
  // Postgres "invalid input syntax" (e.g. a malformed id in the address): treat as not found
  const code = (err as { code?: string; cause?: { code?: string } }).cause?.code ?? (err as { code?: string }).code;
  if (code === "22P02") return c.json({ error: "Not found." }, 404);
  console.error(`[api] ${c.req.method} ${c.req.path} failed:`, err);
  return c.json({ error: "Something went wrong on our side. Try again in a moment." }, 500);
});

export default app;
