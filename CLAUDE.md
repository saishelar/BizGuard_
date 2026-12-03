# BizGuard: notes for Claude

MSME compliance readiness platform (MCA project). Design docs in `docs/`. The **Phase 1 documentation pack v2** is the source of truth: Node + Express + Supabase, not Spring Boot (the older final draft still says Spring Boot).

## Three main features

Everything in the product sits under one of these (config: `web/src/lib/pillars.ts`, used by the app header menus and the Overview cards):

1. **Compliance & readiness**: applicability, frameworks, DPDP law, evidence, gaps and readiness score, tasks, rules library (admin).
2. **Government scheme intelligence**: scheme matching with pass/fail eligibility reasons, application readiness (Semester 2).
3. **Licenses & registrations**: Udyam/GST/PAN and licence checklist, licence register, renewals and deadlines.

A new screen gets an item in the right pillar (no `to` = shows "Soon"). Team and Security are account settings and live in the user menu.

## Rules that must hold

- **Never claim compliance.** Copy says "potentially applicable", "needs review", "readiness". Every result screen shows `<Disclaimer />` (NFR6).
- **Rules are data.** No framework name or rule condition in code. Applicability lives in `applicability_rule` rows and is evaluated by `server/src/engine/applicability.ts`.
- **Tenant isolation.** Request-scoped DB access uses `req.auth.db`, the user-token client, so RLS applies. Use `adminClient()` (service role) only for registration, token checks and seed scripts. Every new tenant table needs `org_id` plus an RLS policy using `public.current_org_id()`.
- **Scoring formula is fixed:** weights 3/2/1; evidence 1.0/0.7/0.4/0/0. Keep `server/test/readiness.test.ts` (56% worked example) passing.
- **Security:** every request body goes through a `.strict()` zod schema; never build SQL strings (supabase-js only). Auth failures use one generic message. Legal text versions live in `server/src/legal.ts` and `web/src/pages/legal.tsx`; bump both together.
- **OTP and 2FA:** email codes (`/auth/verify-email`, `/auth/resend-code`) and TOTP checks (`/auth/mfa/verify`) go through the API so the OTP limiters in `middleware/rateLimit.ts` apply; keep one generic message for wrong, expired or malformed codes. Email codes are 8 digits (Supabase "Email OTP Length"; the server accepts 6 to 10, the page uses `VITE_EMAIL_OTP_LENGTH`, default 8); authenticator codes stay 6. Sensitive actions need `aal2`: restrictive RLS policies in `20261203000002_mfa_aal2.sql` plus `requireAal2()` on the route. New sensitive tables or deletes get the same treatment.
- **Team access is granted by the business.** Sign-up creates owners only; other roles join by invite (`modules/team`, `lib/invites.ts`). Store only the token hash; keep invite errors generic (`INVITE_INVALID`). `CONSULTANT` is read-only via restrictive RLS in `20261203000004_team_invites.sql`: new tenant tables need the same. "Verified CA" means an admin checked the ICAI number, nothing more.
- **Law library** (`law_instrument`, `law_provision`, `law_event`; migration `...0005`) is shared reference content: no `org_id`, readable by `anon`, written by ADMIN with MFA. Public `GET /api/laws/:code` uses `anonClient()` so RLS still applies. DPDP content lives in migration `...0006` (own-words summaries, `DRAFT_UNVERIFIED`). A new version is a new migration: add the instrument, its provisions, set `previous_provision_id` to what each one replaces, and mark the old instrument `SUPERSEDED`. Pages: `/dpdp` (latest) and `/dpdp/:slug`.
- **Applicability results** (`GET /api/applicability`, page `/app/applicability`) are computed per request from `applicability_rule` rows by the engine; nothing is stored. Frameworks no rule flags show as Not applicable; placeholders are hidden unless flagged.
- **Seeded content is draft.** New requirements go in as `DRAFT_UNVERIFIED` with a source URL, in our own words, never copied standard text.
- **Licences module** (migrations `...0008` schema, `...0009` content; `server/src/engine/licensing.ts`, `renewals.ts`; `modules/licences`; pages under `web/src/pages/licences`). Reference tables (`jurisdiction`, `authority`, `sector`, `business_activity`, `licence_requirement`, `licence_rule`, `licence_document_requirement`) have no `org_id` and are written by ADMIN with MFA; `org_licence` and `licence_document` are tenant tables with the usual RLS. `licence_rule.condition` is a JSON tree (`all`/`any`/`not`/leaf `{field, op, value}`); a missing answer is unknown, which gives "Needs verification". Results: Likely required / Potentially applicable / Needs verification / Not currently indicated. Each `licence_requirement` row is a version of a stable `code`; a change is a new version, the old one is marked `SUPERSEDED`.
- **Licence data quality.** Never invent licence names, fees, validity, document lists, sections or URLs. A link is stored only after the official page was opened and confirmed; otherwise it stays null with `verification = NEEDS_VERIFICATION` and a `verification_note`. Coverage today: central plus Maharashtra and Karnataka (others `NOT_COVERED`). Reminder days (90/60/30/7) are BizGuard policy in code; a legal renewal window is stored per requirement. Calendar events are derived from licences, documents and tasks, never stored.
- **Notifications and email** (migration `...0010`): `notification` rows per org (renewal reminders, expiries, "what changed" alerts) with per-user `notification_read`. Users only read; writers are the reminder job (`server/src/jobs/reminders.ts`, rules in `engine/reminders.ts`, every 6 h inside the API, `REMINDER_JOB=off` stops it) and the `licence_requirement_changed` trigger. The job is the one allowed background use of `adminClient()`. Supabase's built-in email sends only Auth emails (sign-up code: template in `docs/email-templates/confirm-signup.html` must contain `{{ .Token }}`; reset link: `reset-password.html` with `{{ .ConfirmationURL }}`, landing on `/reset-password`, which must be in Supabase's Redirect URLs); BizGuard's own emails (reminders, alerts, invites) go through `lib/mailer.ts` and are skipped until `SMTP_*` and `MAIL_FROM` are set. Header bell and next-deadline chip: `components/HeaderAlerts.tsx`.
- **Tasks and Evidence** (`modules/tasks`, `modules/evidence`, pages `/app/tasks`, `/app/evidence`): the shared `task` table (licence renewal tasks included) and evidence per applicable requirement with the fixed readiness formula. Employees may only move their own tasks; Verified evidence is set by owners/compliance managers and means "reviewed by the team". Task deletes need aal2 (`...0011`). Licence extras: tracker board, expansion planner (uses `POST /api/licences/preview`, saves nothing), printable report, `.ics` export (`lib/ics.ts`), activity history from `audit_log.detail`, certificate scan (`lib/certScan.ts`, pdf.js in the browser, suggestions only, user confirms).
- **File uploads** (licence documents): the server issues a signed upload URL for the private `evidence` bucket at `${orgId}/...`, the browser uploads to it, then POSTs metadata; the server checks the object exists before linking it.

## Errors and feedback

- One system, no per-feature error components. Full-page errors are only 404/403/500/503 (`components/ErrorScreen.tsx`, landing look, dot-particle code); `fullPageError(err)` picks one for a failed page load, `ErrorBoundary` shows 500 on a crash. The server answers 503 when Supabase/the DB is unreachable (`isServiceUnavailable` in `middleware/errors.ts`).
- Everything else uses `lib/feedback.ts`: `toast.success/warning/info/error`, `toast.kind(...)` for the six standard errors (validation, auth, permission, network, save, session), `toast.fromError(err, { what, retry })`, and `await confirmDialog({...})` before any delete. Inline: `<ErrorCard>`, `<LoadError>`, `<Notice>` from `components/Feedback.tsx`. Styles in `styles/feedback.css`.
- Field validation errors still show under the field; a toast is extra, not a replacement. Dev gallery of every state: `/states` (dev builds only).

## Commands

- API: `cd server && npm run dev` (port 4000), `npm test`, `npm run typecheck`
- Web: `cd web && npm run dev` (port 5173, proxies `/api`), `npm run build`
- DB: `cd server && npm run db:setup` (runs new `supabase/migrations/*.sql` then `seed.sql` via `SUPABASE_DB_URL`, tracked in `bizguard_meta.applied_sql`), `npm run db:check` to verify. Never edit an applied migration; add a new one. `pg` is used only by this script; app code stays on supabase-js

## Conventions

- Server is ESM TypeScript: relative imports end in `.js`. Validate input with zod. Throw `HttpError` for user-facing errors; Express 5 forwards async errors.
- One router per module under `server/src/modules/<name>/`, mounted in `src/app.ts`.
- Landing page (`web/src/landing/`) matches the reference video (mint + purple, coin drop, disc marquee, pinned feature card), scoped under `.lp` (design.md section 15); logo A is the outlined "bizguard" wordmark.
- **One light theme everywhere, no dark mode.** The whole site uses the landing look: pale mint `#d8ffe5`, deep purple `#481264` accents and buttons, white cards, Fraunces headings, DM Sans body. `index.css` `:root` holds these tokens (the `--mint` token is the purple accent role); `styles/light.css` restyles shared controls inside `.lt`; the app root is `<div className="app lt">` and `styles/app.css` adjusts the app frame. Reuse `btn-*`, `card`, `badge-*`, `table`, `field`; never add dark surfaces or a per-page look. References: landing page and the `/dpdp` pages.
- Full-page loading states use `<LoadingScreen>` (mint coin), never a blank or dark screen.
