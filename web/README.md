# Leap — web

Next.js frontend for Leap: the landing page and the app UI.

**Stack:** Next.js (App Router) · TypeScript · Tailwind CSS v4 · shadcn/ui · Motion · lucide-react

## Run locally

```bash
cp .env.example .env.local   # API_URL: where leap-api runs (default http://localhost:8787)
pnpm install
pnpm dev                     # http://localhost:3000
```

## Add shadcn/ui components

shadcn is already configured (`components.json`, theme in `src/app/globals.css`). Add components as you need them:

```bash
pnpm dlx shadcn@latest add button card input
```

## How it talks to the API

`next.config.ts` forwards every `/api/*` request to leap-api. The browser only ever talks to this web app, so sign-in cookies work the same locally and on Vercel.

## Pages

| Route | What it is |
|---|---|
| `/` | Landing page |
| `/sign-up`, `/sign-in` | Create an account or log in (Better Auth) |
| `/dashboard` | Signed-in home (redirects to `/sign-in` when logged out) |
