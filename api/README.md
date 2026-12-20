# Leap — api

Hono backend for Leap: auth, resume and job parsing, AI analysis, and history.

**Stack:** Hono · Node · TypeScript · Drizzle ORM + Postgres · Vercel AI SDK (LM Studio locally, AI Gateway in production)

## Run locally

1. Set up and start (run these in PowerShell on Windows):

```bash
cp .env.example .env    # edit DATABASE_URL to match your Postgres user/password
pnpm install
pnpm db:create          # creates the database if it doesn't exist
pnpm db:push            # creates the tables
pnpm dev                # http://localhost:8787
```

2. Make sure LM Studio's server is running with your model loaded (Developer tab → Start server), and that `LMSTUDIO_MODEL` in `.env` matches the model ID it shows.

## Auth (Better Auth)

- Email + password sign-up and sign-in work out of the box.
- Google sign-in turns on when `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` are set. In Google Cloud Console, add `http://localhost:3000/api/auth/callback/google` as an authorised redirect URI.
- The web app forwards `/api/*` to this API, so auth cookies live on the web app's domain. That's why `BETTER_AUTH_URL` is the web app URL.

| Route | What it does |
|---|---|
| `/api/auth/*` | Better Auth (sign-up, sign-in, sign-out, session, Google) |
| `GET /api/me` | The signed-in user, or 401 |
| `GET /api/auth-providers` | Which sign-in methods are on |

## Health checks

| Route | Checks |
|---|---|
| `GET /health` | The API is up |
| `GET /health/db` | Postgres connection |
| `GET /health/ai` | The model replies, plus response time in ms |

## Switching AI provider

Set `AI_PROVIDER=lmstudio` for local dev (free), or `AI_PROVIDER=gateway` with `AI_GATEWAY_API_KEY` and `GATEWAY_MODEL` to use Vercel AI Gateway.
