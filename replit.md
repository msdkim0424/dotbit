# Prism Studio

Collaborative AI creative studio built for Supabase Builder Day, showcasing live Supabase Auth, PostgreSQL Row Level Security, private Supabase Storage buckets with signed URLs, and live Deno Edge Functions.

## Run & Operate

- `pnpm --filter @workspace/prism-studio run dev` — run the Prism Studio Vite web app
- `pnpm --filter @workspace/prism-studio run build` — build the production bundle
- `pnpm --filter @workspace/prism-studio run typecheck` — TypeScript check for Prism Studio
- Required env: `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` (public client configuration only; never expose service role keys in client code)

## Stack

- React 19 + TypeScript 5.9 + Vite 7 + Tailwind CSS v4
- `@supabase/supabase-js` for Auth, RLS queries, private Storage uploads & signed URLs, and Edge Function invocations
- Live Supabase backend: `profiles`, `studios`, `studio_assets`, `edge_runs`, private bucket `studio-assets`, and Deno Edge Function `studio-ai-engine`

## Where things live

- `artifacts/prism-studio/src/lib/supabase.ts` — Supabase client, types, Storage upload, signed URLs, and Edge Function helpers
- `artifacts/prism-studio/src/components/AuthGate.tsx` — Live email/password Auth + instant two account demo login
- `artifacts/prism-studio/src/components/AssetGallery.tsx` — Drag and drop private Storage uploads and live Edge Function asset analysis
- `artifacts/prism-studio/src/components/CreativeBriefPanel.tsx` — Live Edge Function AI Creative Brief generator
- `artifacts/prism-studio/src/components/SecurityInspector.tsx` — Live RLS policy matrix, one click RLS isolation audit, and Edge Function execution ledger
- `supabase/migrations/20261210_prism_studio.sql` — Reference schema and RLS migration
