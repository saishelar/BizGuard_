# BizGuard

Evidence-driven compliance and readiness platform for Indian MSMEs. From one business profile it shows which frameworks, laws and licences **may** apply and why, what proof is missing, what is due for renewal, and what to fix first.

> BizGuard assesses readiness. It never certifies that a business is compliant and is not legal advice.

MCA final project (two semesters). Design documents are in [`docs/`](docs/).

## Features

| Area | What it does |
|---|---|
| **Compliance & readiness** | Applicability results with reasons, frameworks library, DPDP law pages (`/dpdp`), CERT-In rules and guidelines (`/cert-in`), evidence uploads, readiness score (weights 3/2/1), gaps, tasks |
| **Licences & registrations** | "Set up my business" wizard with a live radar preview, what you need (central + Maharashtra + Karnataka), licence register, tracker board, renewal calendar with `.ics` export, expansion planner, printable report, certificate PDF scan |
| **Alerts** | Renewal reminders (90/60/30/7 days), expiry and "what changed" alerts in the header bell, optional emails |
| **Accounts & security** | Email or username sign-in, Google sign-in, email code at sign-up, two-step verification (TOTP), team invites, roles (Owner, Compliance manager, Employee, CA/Consultant, Admin), row-level security per business |
| **Government schemes** | 49 central and 94 state/UT schemes covering all 36 states and UTs: benefits, eligibility checks with reasons (May be eligible / Needs more information / Not eligible on current answers), documents, official apply links, optional eligibility questions, and an application tracker with reminders |

## Tech stack

- **Web:** React 19, TypeScript, Vite, React Router, GSAP, Three.js (landing page), pdf.js (certificate scan), lucide-react icons
- **API:** Node.js, Express 5, TypeScript, zod validation, helmet, express-rate-limit, nodemailer
- **Database & auth:** Supabase (PostgreSQL with row-level security, Auth, Storage)
- **Tests:** Vitest + Supertest

```
docs/       Synopsis, documentation pack, presentation, design notes, email templates
supabase/   SQL migrations (schema, security policies, seed content) and seed.sql
server/     Express API (TypeScript): auth, rules engines, licences, tasks, evidence, notifications
web/        React app (Vite)
```

## What you need to install

| Tool | Version | Notes |
|---|---|---|
| [Node.js](https://nodejs.org/) | **20 or later** (LTS recommended) | Comes with npm |
| [Git](https://git-scm.com/) | any recent | To clone the repo |
| A [Supabase](https://supabase.com/) project | free plan is enough | Region Mumbai (`ap-south-1`) is closest for India |

All JavaScript dependencies are installed with `npm install` (see below); nothing needs to be installed globally.

## Setup

### 1. Clone and install

```powershell
git clone https://github.com/saishelar/BizGuard_.git
cd BizGuard_
```

```powershell
cd server; npm install
```

```powershell
cd web; npm install
```

### 2. Add your keys (never commit them)

Copy the example files and fill them in. Both copies are git-ignored.

```powershell
Copy-Item server/.env.example server/.env
```

```powershell
Copy-Item web/.env.example web/.env.local
```

**`server/.env`**

| Variable | Where to find it |
|---|---|
| `SUPABASE_URL` | Supabase → Project Settings → Data API → Project URL |
| `SUPABASE_ANON_KEY` | Project Settings → API Keys → anon / publishable key |
| `SUPABASE_SERVICE_ROLE_KEY` | Project Settings → API Keys → service_role / secret key (**server only**) |
| `SUPABASE_DB_URL` | **Connect** button → Session pooler, with your database password |
| `DEMO_PASSWORD` | Any password (10+ characters) for the demo accounts |
| `WEB_ORIGIN`, `PORT` | Defaults work locally (`http://localhost:5173`, `4000`) |
| `SMTP_*`, `MAIL_FROM` | Optional: lets BizGuard email invites and renewal reminders (see below). Leave empty to keep them in the app only |
| `REMINDER_JOB` | Optional: `off` stops the 6-hourly reminder job |

**`web/.env.local`**

| Variable | Value |
|---|---|
| `VITE_SUPABASE_URL` | Same as `SUPABASE_URL` |
| `VITE_SUPABASE_ANON_KEY` | Same as `SUPABASE_ANON_KEY` |
| `VITE_EMAIL_OTP_LENGTH` | Optional, default `8`: must match Supabase's Email OTP Length |

Never put the service-role key, the database URL or SMTP passwords in `web/.env.local`: everything there is sent to the browser.

### 3. Build the database and demo accounts

```powershell
cd server; npm run db:setup; npm run seed:demo-users; npm run db:check
```

- `db:setup` runs each file in `supabase/migrations` in order, then `supabase/seed.sql`, once each and in its own transaction (tracked in `bizguard_meta.applied_sql`). `npm run db:setup -- --status` lists what is applied.
- `seed:demo-users` creates one account per role, all with `DEMO_PASSWORD`: `admin@bizguard.test` (username `admin`), `owner@demo.bizguard.test` (`demo.owner`), `manager@demo.bizguard.test` (`demo.manager`), `employee@demo.bizguard.test` (`demo.employee`). These need no email confirmation.
- `db:check` confirms keys, tables, seed data, the storage bucket and auth settings, and says what to fix.

### 4. Supabase dashboard settings

| Setting | Where | Value |
|---|---|---|
| Confirm email | Authentication → Sign In / Providers → Email | **On** (the sign-up code depends on it) |
| Email OTP length | same page | `8` (or change `VITE_EMAIL_OTP_LENGTH` to match) |
| Confirm signup template | Authentication → Emails → Confirm signup | Subject `Your BizGuard code: {{ .Token }}`, body from [`docs/email-templates/confirm-signup.html`](docs/email-templates/confirm-signup.html) |
| Reset password template | Authentication → Emails → Reset password | Body from [`docs/email-templates/reset-password.html`](docs/email-templates/reset-password.html) |
| Site URL and redirects | Authentication → URL Configuration | Site URL `http://localhost:5173`; Redirect URLs `http://localhost:5173/**` (add your live URL later) |
| Two-step verification | Authentication → Multi-Factor | TOTP **on** |
| Google sign-in (optional) | Authentication → Providers → Google | Client ID and secret; redirect `http://localhost:5173/auth/callback` |
| Custom SMTP | Authentication → Emails → SMTP Settings | Needed for real users: Supabase's built-in sender only reaches project members, about 2 emails an hour |

**SMTP that works without your own domain (development):** Gmail with an [app password](https://myaccount.google.com/apppasswords) (needs 2-Step Verification on the Google account): host `smtp.gmail.com`, port `587`, username and sender = your Gmail address, password = the app password. Put the same values in Supabase's SMTP settings and in `server/.env` (`SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `MAIL_FROM`). For production use a provider such as Brevo or Resend with your own verified domain.

## Run

Two terminals:

```powershell
cd server; npm run dev
```

```powershell
cd web; npm run dev
```

Open http://localhost:5173. The web app proxies `/api` to the API on port 4000. Sign in with a demo account, or sign up (you will get an email code if SMTP is set up).

## Test and build

```powershell
cd server; npm test; npm run typecheck
```

```powershell
cd web; npm run build
```

The server tests cover sign-in and refusal, roles, identifier formats (PAN / GSTIN / Udyam), the applicability, licence and scheme rules engines, the readiness score (56% worked example), reminders, one-time code lengths, and security checks (unknown fields, injection-style input, rate limits, identical messages for unknown accounts, security headers).

In development, http://localhost:5173/states shows every error page (404/403/500/503), toast, dialog and the loading screen.

## How security is layered

- **Secrets:** keys live only in `server/.env` and `web/.env.local`, which git ignores. The browser only ever gets the public anon key.
- **Passwords:** hashed and stored by Supabase Auth; the API never sees a stored password.
- **Tenants:** every business table has `org_id`, and the API queries Supabase with the user's own token, so row-level security limits every read and write to that business. The service-role key is used only for registration, token checks, the reminder job and seed scripts.
- **Sensitive actions:** restrictive policies require a 2FA-verified session (`aal2`) for deletes and, once 2FA is on, for business data, enforced in the database, not just the UI.
- **Input:** every request body passes a strict zod schema; no hand-written SQL in the API (supabase-js only).
- **Abuse:** rate limits on sign-in, sign-up, email codes, 2FA codes and the whole API; one generic message for failed sign-ins and wrong codes.
- **Team access:** others join only through owner invites; only a hash of each invite token is stored. Consultants are read-only by database policy.
- **Files:** private `evidence` bucket with folders per business, signed upload URLs, and a server-side check before a file is linked.

## Content rule

Seeded requirements and licence data are **drafts in our own words** (`DRAFT_UNVERIFIED` / `NEEDS_VERIFICATION`). Links are stored only after the official page was checked. Verify each item against its official source before relying on it.

## Troubleshooting

| Problem | Fix |
|---|---|
| Sign-up email has a link, not a code | Paste the Confirm signup template (step 4) |
| Code email never arrives | Set up custom SMTP; check the provider's logs (e.g. a blocked sender) |
| Code is refused | The box count must match Supabase's Email OTP Length (`VITE_EMAIL_OTP_LENGTH`) |
| Password reset link opens a broken page | Add `http://localhost:5173/**` to Redirect URLs and set the Site URL |
| Pages show 503 | The API can't reach Supabase: check `server/.env` and run `npm run db:check` |
