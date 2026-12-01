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
| `modules/profile`, `applicability`, `evidence`, `readiness`, `tasks` | Demo flow, see schedule below | To do |

## One-time setup

You need Node.js 20 or later and a free Supabase project.

1. **Create a Supabase project** at supabase.com. Note the project URL, the anon key and the service-role key (Project Settings → API).
2. **Create the database.** In the Supabase SQL editor, run these files in order:
   1. `supabase/migrations/20261202000001_schema.sql`
   2. `supabase/migrations/20261202000002_rls.sql`
   3. `supabase/migrations/20261202000003_storage.sql`
   4. `supabase/seed.sql` (7 frameworks, rules R1–R5, 19 draft requirements)
3. **Configure the API.**
   ```powershell
   cd server; copy .env.example .env
   ```
   Fill in `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` and pick a `DEMO_PASSWORD`.
4. **Configure the web app.**
   ```powershell
   cd web; copy .env.example .env.local
   ```
   Fill in `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`. Never put the service-role key here.
5. **Install and create demo accounts.**
   ```powershell
   cd server; npm install; npm run seed:demo-users
   ```
   ```powershell
   cd web; npm install
   ```
   This creates one account per role, all using `DEMO_PASSWORD`: `admin@bizguard.test`, `owner@demo.bizguard.test`, `manager@demo.bizguard.test` and `employee@demo.bizguard.test`. The owner, manager and employee accounts belong to a sample textiles business.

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

The tests map to the test plan in documentation pack section 12. They cover T2 (bad token refused), T4 (employee blocked from admin), T6 (identifier formats), T7, T8 and T9 (rules engine), and T10 and T11 (56% worked example, expired evidence scores 0). T5 (tenant isolation) is enforced by row-level security; an end-to-end test against Supabase is still to write.

## How security is layered

- **Passwords:** Supabase Auth hashes and stores them. The API never sees a stored password (NFR1).
- **Roles:** `requireRole(...)` on API routes (FR2), and the same checks in RLS policies.
- **Tenants:** every tenant table has `org_id`. The API queries Supabase *with the user's own token*, so row-level security limits every read and write to the user's organisation (NFR2). The service-role key is used only for registration, token checks and seeding.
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
