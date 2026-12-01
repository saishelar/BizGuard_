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
- Web visual system is the "bahi-khata ledger" (`web/src/index.css`): ledger red, ink blue, marigold accent, Mukta type, ruled `.sheet` with a red margin. Reuse its classes; don't introduce a new look per page.
