# BizGuard

Evidence-driven MSME compliance and readiness platform. From one business profile, it shows which requirements and schemes may apply, what proof is missing, and what to fix first.

> BizGuard assesses readiness. It never certifies that a business is compliant and is not legal advice.

MCA final project, two semesters. Design documents are in [`docs/`](docs/). The stack follows the Phase 1 documentation pack v2: **React + TypeScript, Node.js + Express, Supabase** (Auth, PostgreSQL with row-level security, Storage). The Python AI service is Semester 2.

## Layout

```
docs/       Synopsis, documentation pack, final draft, presentation
supabase/   SQL: schema, row-level security, storage bucket, library seed
server/     Express API (TypeScript): auth, roles, library, rules engine, scoring
web/        React + TypeScript app (Vite)
```

### Server modules (`server/src`)

| Path | What it holds | Status |
|---|---|---|
| `engine/applicability.ts` | Rules engine: profile + stored rules → label and reasons (section 9) | Done, tested |
| `engine/readiness.ts` | Readiness % and gap ranking (section 10) | Done, tested |
| `engine/identifiers.ts` | PAN / GSTIN / Udyam format checks (FR6) | Done, tested |
| `middleware/auth.ts` | Supabase token check, `requireRole` RBAC (FR2) | Done, tested |
| `modules/auth` | Register organisation + owner (FR1), `/me` | Done |
| `modules/library` | Read frameworks, requirements, evidence types | Done |
| `modules/admin` | Admin-only rules view (UC4 grows here) | Started |
| `modules/team` | Members, owner invites, removing people, CA verification | Done, tested |
| `modules/profile`, `applicability`, `evidence`, `readiness`, `tasks` | Demo flow, see schedule below | To do |

## One-time setup

You need Node.js 20 or later and a free Supabase project.

1. **Create a Supabase project** at supabase.com (free plan, region Mumbai is closest). Keep the database password you choose.
2. **Fill in the keys.** `server/.env` and `web/.env.local` already exist as empty copies of the examples (both are git-ignored).
   - `server/.env`: `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` (Project Settings → API Keys), `SUPABASE_DB_URL` (the **Connect** button → Session pooler, with your database password) and a `DEMO_PASSWORD`.
   - `web/.env.local`: `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` only. Never put the service-role key or database URL here.
3. **Install, build the database and create demo accounts.**
   ```powershell
   cd server; npm install; npm run db:setup; npm run seed:demo-users; npm run db:check
   ```
   ```powershell
   cd web; npm install
   ```
   `db:setup` runs every file in `supabase/migrations` in order, then `supabase/seed.sql`, each once and in its own transaction, and records them in `bizguard_meta.applied_sql`. `npm run db:setup -- --status` lists what is applied. If you prefer, paste the same files in order into the Supabase SQL editor instead, then run `npm run db:setup -- --baseline` once so later runs only apply new files.
   `db:check` confirms the keys, tables, seed data, storage bucket and auth settings, and says what to fix.
   `seed:demo-users` creates one account per role, all using `DEMO_PASSWORD`: `admin@bizguard.test` (username `admin`), `owner@demo.bizguard.test` (`demo.owner`), `manager@demo.bizguard.test` (`demo.manager`) and `employee@demo.bizguard.test` (`demo.employee`). The owner, manager and employee accounts belong to a sample textiles business.

## Run

Two terminals:

```powershell
cd server; npm run dev
```

```powershell
cd web; npm run dev
```

Open http://localhost:5173. The web app proxies `/api` to the API on port 4000.

## Test

```powershell
cd server; npm test
```

The tests map to the test plan in documentation pack section 12. They cover T1 and T2 (sign-in success and refusal), T4 (employee blocked from admin), T6 (identifier and profile formats), T7, T8 and T9 (rules engine), and T10 and T11 (56% worked example, expired evidence scores 0), plus security checks: injection-style input, unknown fields, missing consent, identical messages for unknown accounts, rate limiting, malformed and oversized requests, and security headers. T5 (tenant isolation) is enforced by row-level security; an end-to-end test against Supabase is still to write.

## Sign-in, sign-up and Google

- **Sign-up** is a 5-step flow: step 1 is the account (name, username, email, password, role, plus required Terms of Use and Privacy Notice consent), then the onboarding wizard at `/app/onboarding` collects business basics, data and systems, then money and registrations and ownership details (the last two can be skipped).
- **Sign-in** accepts an email or a username. Email sign-in goes straight to Supabase Auth; username sign-in goes through `POST /api/auth/login`, which finds the email server-side so emails are never exposed.
- **Google**: in Supabase go to Authentication → Providers → Google, add a Google OAuth client ID and secret, and add `http://localhost:5173/auth/callback` (and your live URL) under Authentication → URL Configuration → Redirect URLs. New Google users land on `/complete-signup` to choose a role and accept the terms; a username is generated if they skip it.
- **Team invites**: sign-up creates a business owner only. Compliance managers, employees and CAs / consultants join through an invite: the owner opens **Team** (`/app/team`), enters an email and role, and copies the link (`/join#t=...`). The link is shown once, works once, expires after 7 days and only for that email; the database keeps just a SHA-256 hash of the token, and the token sits after `#` so it never reaches server logs. BizGuard does not email the link yet: the owner sends it themselves. Picking Employee or CA on the sign-up page without an invite shows "Ask your business owner to invite you".
- **Consultants are read-only**: restrictive RLS policies stop the `CONSULTANT` role from writing the business profile, documents, evidence, tasks or evidence files, even with a direct database call.
- **CA verification**: a consultant can enter their 6-digit ICAI membership number on the Team page. A BizGuard admin checks it by hand against ICAI's member records and marks it verified or rejected on the Rules library page; only then do clients see a "Verified CA" badge. It confirms the number, not the quality of advice. (A later option: check a UDIN on each signed document.)
- **One business per account** for now. A CA advising several businesses needs a separate account (email) per business until a membership table is added.
- **Apple** shows as "Coming soon". Sign in with Apple needs a paid Apple Developer Program membership; planned for Semester 2.
- **Password reset** uses Supabase's emailed link back to `/reset-password`; add that URL to the redirect list as well.

## Email codes, two-step verification and passkeys

Order of sign-in methods: password, then Google, then the 6-digit email code at sign-up, then 2FA (TOTP), with passkeys planned.

- **Email code at sign-up.** With Confirm email on, `POST /api/auth/register` returns `needsVerification: true` and the page asks for the 6-digit code from the email (`POST /api/auth/verify-email`). "Resend code" (`POST /api/auth/resend-code`) waits 30 seconds between sends. Signing in with an unconfirmed email sends a fresh code and shows the same step.
  - In Supabase, Authentication → Emails → **Confirm signup**: put `{{ .Token }}` in the template so the email shows the code (not only a link).
  - Supabase's built-in email sender allows only a few emails an hour. Set up **custom SMTP** (Authentication → Emails → SMTP settings) before a demo with many sign-ups, and keep using the pre-created demo accounts, which need no email.
- **Two-step verification (TOTP).** Users turn it on at `/app/security`: scan the QR code with Google Authenticator or similar, then confirm a code. From then on sign-in asks for a code at `/verify-2fa`. Codes are checked through `POST /api/auth/mfa/verify`, so the server's rate limit applies.
  - Enable it in Supabase: Authentication → Multi-Factor → **TOTP** on.
  - No recovery codes yet. If someone loses their phone, an admin deletes the factor in the Supabase dashboard (Authentication → Users → the user → Multi-factor) or with the admin API, and the user sets it up again.
  - Google sign-in skips the password but still asks for the 2FA code if 2FA is on.
- **Enforced in the database.** Migration `20261203000002_mfa_aal2.sql` adds restrictive RLS policies: users who have 2FA on see their business data only in a 2FA-verified session (`aal2`), and deleting documents and evidence files always needs `aal2`. The API also has `requireAal2()` for sensitive routes. Viva line: *"sensitive actions require 2FA, and that is enforced in the database, not just the UI."*
- **Passkeys** show as "Coming soon", and the button appears only in browsers that support them.
- **OTP rate limits:** 5 wrong email codes per email and IP per 10 minutes (30 per IP); 1 resend per 30 seconds and 5 per hour per email; 5 wrong 2FA codes per factor and IP per 5 minutes. Wrong, expired and malformed codes all get the same message.

### Supabase settings to turn on before real users

- Authentication → Providers → Email: enable **Confirm email** (the demo creates accounts pre-confirmed).
- Authentication → Policies: enable **leaked password protection** and a minimum length of 10.
- Authentication → Attack protection: consider **CAPTCHA** on sign-up and sign-in.
- Note: username sign-ins go through the server, so Supabase sees one IP for them; its per-IP auth limits apply to that traffic. The server has its own per-username and per-IP limits.

## How security is layered

- **Passwords:** Supabase Auth hashes and stores them. The API never sees a stored password (NFR1).
- **Roles:** `requireRole(...)` on API routes (FR2), and the same checks in RLS policies.
- **Tenants:** every tenant table has `org_id`. The API queries Supabase *with the user's own token*, so row-level security limits every read and write to the user's organisation (NFR2). The service-role key is used only for registration, token checks and seeding.
- **SQL injection:** there is no hand-written SQL in the API. All database calls go through supabase-js/PostgREST, which sends values as parameters, never as SQL text. Every request body is checked by a strict zod schema (unknown fields rejected, lengths capped, choices from closed lists), and the database repeats the key checks with constraints (for example, usernames must match `^[a-z0-9][a-z0-9._]{1,18}[a-z0-9]$`).
- **Brute force and abuse:** sign-in is limited to 5 failed attempts per username and IP per 15 minutes, 30 per IP; sign-up to 10 per IP per hour; the whole API to 300 requests per minute.
- **Account discovery:** failed sign-ins and password-reset requests give the same message whether or not the account exists, and username sign-in always performs a real check so response time doesn't reveal it.
- **Consent (DPDP):** acceptance of the Terms of Use and Privacy Notice is required, stored in `consent_record` with the document version and time; optional sensitive details (women-led, social category) are recorded separately and used only for scheme matching.
- **Headers and inputs:** helmet sets security headers (the API's CSP forbids everything since it only returns JSON); CORS allows only the web app's origin; request bodies are JSON-only and capped at 100 KB; errors never include stack traces or SQL.
- **Browser:** React escapes all text, so user input can't inject scripts; sign-in uses the PKCE flow; only same-site paths are accepted as redirects after sign-in.
- **Files:** the private `evidence` bucket stores objects under `<org_id>/…`, and storage policies check the folder against the user's organisation (NFR3).

## Content rule

Every requirement in `supabase/seed.sql` is a **draft in our own words** (`status = DRAFT_UNVERIFIED`). Check each one against its official source (section 13 of the pack), then fill `source_url`, `version` and `last_verified` and set `status = 'ACTIVE'`.

## Schedule to the 7 Dec demo

| Day | Focus | State |
|---|---|---|
| Wed 2 Dec | Supabase + Express setup, login, roles, tables, seed data | Scaffolded (this commit) |
| Thu 3 Dec | Profile form, applicability rules, results page with reasons | Engine ready |
| Fri 4 Dec | Requirements per framework, document upload, evidence linking | Schema + bucket ready |
| Sat 5 Dec | Gap analysis, readiness score, tasks, dashboard | Scoring ready |
| Sun 6 Dec | Bugs, sample data, test cases, backup video, slides | |
| Mon 7 Dec | Rehearse and present | |
