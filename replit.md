# FiveStudy Kids

A ten-minute nightly learning session for children 4 to 8 (math, reading, writing), from the makers of FiveStudy.
Its own website and app, under the FiveStudy brand. Plan and status: `docs/LAUNCH_PLAN.md`. How every screen looks
and reads, with the owner's ten rules: `docs/DESIGN.md`. Read it before changing a screen.

## Working on it

- GitHub `main` (msdkim0424/dotbit) is the one copy that counts. Pull before you start (`git pull --ff-only`) and push
  when you finish, so this project, GitHub and the Mac never drift apart.
- After a pull, the setup script (`scripts/post-merge.sh`) installs packages and updates the development tables. A
  pull from the Shell doesn't run it: run it yourself, then restart both workflows.

## Run & Operate

- `pnpm --filter @workspace/prism-studio run dev` — the web app (Vite)
- `pnpm --filter @workspace/api-server run dev` — the API server at `/api` (parent sign-in and family sync)
- `pnpm --filter db push` — create or update the tables in the development database (runs after every pull, `scripts/post-merge.sh`)
- `pnpm run typecheck` — TypeScript check for everything
- Env: `DATABASE_URL` (Replit Postgres). Sign-in emails use the Replit Resend connector; without it, development logs the link and code.

## Stack

- Web app: React 19 + TypeScript 5.9 + Vite 7 + Tailwind CSS v4, served as static files, offline first (service worker)
- API server: Express 5, Drizzle ORM on Replit Postgres, Resend for sign-in emails
- No outside backend: everything runs on Replit, like FiveStudy

## Where things live

- `artifacts/prism-studio/src/session/` — the ten-minute session: engine, content, tasks, voice
- `artifacts/prism-studio/src/parent/` — the parent page (`/parent`)
- `artifacts/prism-studio/src/account/` — offline-first sync between a device and the parent's account
- `artifacts/api-server/src/routes/auth.ts`, `family.ts` — sign-in links and codes, sessions, the family's data
- `lib/db/src/schema/families.ts` — the tables
- `e2e/` — Playwright tests (iPad and phone, Chrome and WebKit)
