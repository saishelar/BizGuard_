# BizGuard: notes for Claude

MSME compliance readiness platform (MCA project). Design docs in `docs/`. The **Phase 1 documentation pack v2** is the source of truth: Node + Express + Supabase, not Spring Boot (the older final draft still says Spring Boot).

## Rules that must hold

- **Never claim compliance.** Copy says "potentially applicable", "needs review", "readiness". Every result screen shows `<Disclaimer />` (NFR6).
- **Rules are data.** No framework name or rule condition in code. Applicability lives in `applicability_rule` rows and is evaluated by `server/src/engine/applicability.ts`.
- **Tenant isolation.** Request-scoped DB access uses `req.auth.db`, the user-token client, so RLS applies. Use `adminClient()` (service role) only for registration, token checks and seed scripts. Every new tenant table needs `org_id` plus an RLS policy using `public.current_org_id()`.
- **Scoring formula is fixed:** weights 3/2/1; evidence 1.0/0.7/0.4/0/0. Keep `server/test/readiness.test.ts` (56% worked example) passing.
- **Security:** every request body goes through a `.strict()` zod schema; never build SQL strings (supabase-js only). Auth failures use one generic message. Legal text versions live in `server/src/legal.ts` and `web/src/pages/legal.tsx`; bump both together.
- **OTP and 2FA:** email codes (`/auth/verify-email`, `/auth/resend-code`) and TOTP checks (`/auth/mfa/verify`) go through the API so the OTP limiters in `middleware/rateLimit.ts` apply; keep one generic message for wrong, expired or malformed codes. Sensitive actions need `aal2`: restrictive RLS policies in `20261203000002_mfa_aal2.sql` plus `requireAal2()` on the route. New sensitive tables or deletes get the same treatment.
- **Team access is granted by the business.** Sign-up creates owners only; other roles join by invite (`modules/team`, `lib/invites.ts`). Store only the token hash; keep invite errors generic (`INVITE_INVALID`). `CONSULTANT` is read-only via restrictive RLS in `20261203000004_team_invites.sql`: new tenant tables need the same. "Verified CA" means an admin checked the ICAI number, nothing more.
- **Seeded content is draft.** New requirements go in as `DRAFT_UNVERIFIED` with a source URL, in our own words, never copied standard text.

## Commands

- API: `cd server && npm run dev` (port 4000), `npm test`, `npm run typecheck`
- Web: `cd web && npm run dev` (port 5173, proxies `/api`), `npm run build`
- DB: `cd server && npm run db:setup` (runs new `supabase/migrations/*.sql` then `seed.sql` via `SUPABASE_DB_URL`, tracked in `bizguard_meta.applied_sql`), `npm run db:check` to verify. Never edit an applied migration; add a new one. `pg` is used only by this script; app code stays on supabase-js

## Conventions

- Server is ESM TypeScript: relative imports end in `.js`. Validate input with zod. Throw `HttpError` for user-facing errors; Express 5 forwards async errors.
- One router per module under `server/src/modules/<name>/`, mounted in `src/app.ts`.
- Landing page (`web/src/landing/`) matches the reference video (mint + purple, coin drop, disc marquee, pinned feature card), scoped under `.lp` (design.md section 15); logo A is the outlined "bizguard" wordmark.
- Sign-in/sign-up, password reset, Terms/Privacy and onboarding use the landing look via `web/src/styles/light.css`: wrap the page in `.lt` and the shared classes switch to mint + purple.
- App visual system is v3 in `docs/design.md`: dark green-black surfaces, one mint accent (`--mint`), radial glows, honeycomb motif (`components/Honeycomb.tsx`), Inter, two-tone headlines. Reuse the classes in `web/src/index.css` (`btn-*`, `card`, `badge-*`, `table`, `field`); do not add a new look per page.
