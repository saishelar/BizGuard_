# BizGuard: notes for Claude

MSME compliance readiness platform (MCA project). Design docs in `docs/`. The **Phase 1 documentation pack v2** is the source of truth: Node + Express + Supabase, not Spring Boot (the older final draft still says Spring Boot).

## Rules that must hold

- **Never claim compliance.** Copy says "potentially applicable", "needs review", "readiness". Every result screen shows `<Disclaimer />` (NFR6).
- **Rules are data.** No framework name or rule condition in code. Applicability lives in `applicability_rule` rows and is evaluated by `server/src/engine/applicability.ts`.
- **Tenant isolation.** Request-scoped DB access uses `req.auth.db`, the user-token client, so RLS applies. Use `adminClient()` (service role) only for registration, token checks and seed scripts. Every new tenant table needs `org_id` plus an RLS policy using `public.current_org_id()`.
- **Scoring formula is fixed:** weights 3/2/1; evidence 1.0/0.7/0.4/0/0. Keep `server/test/readiness.test.ts` (56% worked example) passing.
- **Seeded content is draft.** New requirements go in as `DRAFT_UNVERIFIED` with a source URL, in our own words, never copied standard text.

## Commands

- API: `cd server && npm run dev` (port 4000), `npm test`, `npm run typecheck`
- Web: `cd web && npm run dev` (port 5173, proxies `/api`), `npm run build`
- DB: run `supabase/migrations/*.sql` in order, then `supabase/seed.sql`, in the Supabase SQL editor

## Conventions

- Server is ESM TypeScript: relative imports end in `.js`. Validate input with zod. Throw `HttpError` for user-facing errors; Express 5 forwards async errors.
- One router per module under `server/src/modules/<name>/`, mounted in `src/app.ts`.
- Landing page (`web/src/landing/`) has its own light 3D theme, scoped under `.lp` (design.md section 15); logo A is the outlined "bizguard" wordmark.
- App visual system is v3 in `docs/design.md`: dark green-black surfaces, one mint accent (`--mint`), radial glows, honeycomb motif (`components/Honeycomb.tsx`), Inter, two-tone headlines. Reuse the classes in `web/src/index.css` (`btn-*`, `card`, `badge-*`, `table`, `field`); do not add a new look per page.
