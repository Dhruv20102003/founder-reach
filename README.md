# Founder Reach

A modular-monolith Next.js application for cold outreach to Indian startup founders: upload a CV (or try a sample profile), confirm structured background facts, see founders ranked deterministically by real shared overlap, review and edit an 80–130 word grounded cold email, send a `[TEST]` copy only to an allow-listed inbox, and track outcomes.

## Quick Setup

### 1. Prerequisites

- **Node.js:** `26.x` (LTS, pinned in `.nvmrc` and `package.json`)
- **npm:** `11.x`
- **PostgreSQL:** Neon free tier (or local PostgreSQL 15+)

### 2. Install & Configure Environment

```bash
npm install
cp .env.example .env.local
```

Fill in `.env.local`:

| Variable | Required | Purpose |
|---|---|---|
| `DATABASE_URL` | Yes | PostgreSQL connection string |
| `AUTH_COOKIE_SECRET` | Yes | 32+ char secret for HMAC-signed workspace & admin cookies |
| `ADMIN_PASSWORD` | Yes | Password protecting `/admin` and `/api/admin/*` |
| `TEST_RECIPIENT_EMAIL` | For test send | Allow-listed destination for all `[TEST]` emails |
| `GMAIL_SMTP_USER` | For test send | Gmail sender address for Nodemailer SMTP |
| `GMAIL_SMTP_APP_PASSWORD` | For test send | Gmail App Password (`smtp.gmail.com:465`) |
| `AI_PROVIDER` | Optional | `"none"` (default fallback) or `"openai_compatible"` (Groq / Ollama) |
| `AI_BASE_URL` | Optional | OpenAI-compatible base URL (default `https://api.groq.com/openai/v1`) |
| `AI_API_KEY` | Optional | Provider key (optional for local Ollama; leave empty with `AI_PROVIDER=none`) |
| `AI_MODEL` | Optional | Open-weight model ID (e.g. `openai/gpt-oss-120b`) |
| `TEST_SEND_DAILY_GLOBAL_CAP` | Optional | Global daily test-send cap in `usage_events` (default `20`) |
| `TEST_SEND_PER_USER_DAILY_CAP` | Optional | Per-workspace daily test-send cap (default `5`) |
| `AI_DAILY_USER_CAP` | Optional | Per-workspace daily AI call cap (default `25`) |
| `ADMIN_LOGIN_HOURLY_CAP` | Optional | Per-IP hourly admin login attempt cap (default `10`) |

> The app runs with **no AI key** (`AI_PROVIDER=none`): CV skill matching and grounded 60-100 word template email generation act as the automatic fallback.

### 3. Database Migration

```bash
npm run db:migrate
```

### 4. Run Locally

```bash
npm run dev
```

Open `http://localhost:3000`.

## Commands

| Command | Description |
|---|---|
| `npm run dev` | Start Next.js development server |
| `npm run build` | Production build (`next build --webpack`) |
| `npm run lint` | Run ESLint (including module boundary checks) |
| `npm run typecheck` | Run `tsc --noEmit` |
| `npm run test` | Run Vitest unit tests |
| `npm run test:e2e` | Run Playwright full-flow E2E test (mocked AI & mail) |
| `npm run db:generate` | Generate Drizzle SQL migration from schema |
| `npm run db:migrate` | Apply Drizzle migrations (reads `.env.local` / `.env`) |
| `npm run directory:import -- <file.csv> [--preview]` | Preview or upsert CSV rows into the directory |
| `npm run directory:check-mx [--all]` | Run DNS MX checks for imported contact emails |

## CSV Format

See [template.csv](data/template.csv) and the [sample directory](https://drive.google.com/file/d/13ReRALZmV5V0O2AuTBJMKZk-_s-DkcEU/view?usp=sharing).

Required header columns (16 total):

`company,website,city,sector,tech_stack,one_line_product,why_chosen,founder_name,role,founder_background,experience,education,email,email_status,email_source,source_url`

- Lists in `tech_stack`, `experience`, and `education` are separated by `;` (e.g. `TypeScript; PostgreSQL; Next.js`).
- Missing values stay empty and render in the UI as `"Not added"`.
- Re-importing upserts companies by normalized `domain` (falling back to `lower(name)` when `website` is blank) and never overwrites an existing filled value with an empty CSV cell.
- Allowed `email_status` values: `imported_unverified`, `published`, `guessed`, `domain_ok`, `verified`, `invalid`, `company_inbox`, `not_found`.
