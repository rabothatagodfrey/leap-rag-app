# Leap — web

Next.js frontend for Leap: the landing page and the app UI.

**Stack:** Next.js (App Router) · TypeScript · Tailwind CSS v4 · shadcn/ui · Motion · lucide-react

## Run locally

```bash
cp .env.example .env.local   # points at the API on http://localhost:8787
pnpm install
pnpm dev                     # http://localhost:3000
```

## Add shadcn/ui components

shadcn is already configured (`components.json`, theme in `src/app/globals.css`). Add components as you need them:

```bash
pnpm dlx shadcn@latest add button card input
```
