# Leap

Check your resume against any job post. Leap shows where you match and where the gaps are, then gives you a study plan to close them, or interview prep if you're ready.

## Repo layout

```
leap-rag-app/
├── web/   Next.js frontend: landing page and app UI   → http://localhost:3000
└── api/   Hono backend: auth, parsing, AI, history     → http://localhost:8787
```

## Quick start on Windows

1. Double-click **`setup-windows.cmd`** once. It installs pnpm, the packages, and creates the database.
2. Double-click **`dev.cmd`** whenever you want to run Leap. It starts the API and web app and opens http://localhost:3000.

Postgres and LM Studio need to be running first.

## Prerequisites

- Node.js 22+ and pnpm (`corepack enable`, then `corepack prepare pnpm@latest --activate`)
- PostgreSQL running locally
- LM Studio with a model loaded and the local server started (port 1234)

## Run both

```bash
# terminal 1
cd api && cp .env.example .env && pnpm install && pnpm db:push && pnpm dev

# terminal 2
cd web && cp .env.example .env.local && pnpm install && pnpm dev
```

See `web/README.md` and `api/README.md` for details.

## Checks

Run these in `api` and `web` before pushing (Jenkins runs the same):

- `pnpm lint`: code style and common mistakes
- `pnpm typecheck` (api): TypeScript
- `pnpm test`: automated tests (no database, network or AI needed)

## Deploy (Vercel)

One Vercel project runs both parts through `vercel.json` (Vercel Services, beta): `/api/*` goes to the Hono API, everything else to the Next.js site, on one address. Env vars on the project: `BETTER_AUTH_SECRET`, `DATABASE_URL` (Neon), `GOOGLE_GENERATIVE_AI_API_KEY` (free Gemini key from aistudio.google.com; the app then uses Gemini), optional `GOOGLE_MODEL`, `ENABLE_EXPERIMENTAL_COREPACK=1`. The site URL is picked up automatically. Each build pushes the database schema.

Optional settings on the Vercel project:
- `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `EMAIL_FROM`: email for confirming new accounts and "forgot password" (works with Gmail and an app password). Without them, sign-up logs people straight in and password reset is hidden.
- `DAILY_CHECK_CAP`: most job checks the whole app may start per day (default 100).
- `HEALTH_TOKEN`: lets you run the live AI test at `/health/ai?live=1` with `Authorization: Bearer <token>`.
