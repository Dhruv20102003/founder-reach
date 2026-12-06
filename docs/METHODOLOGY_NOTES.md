# Methodology Notes

## Approach

- Built as a Next.js App Router modular monolith backed by Neon PostgreSQL and Drizzle ORM, prioritizing simple, explainable deterministic flows over black-box automation.
- Every step is visible to the user in sequence: Background (`/`), People (`/people`), Draft (`/people/[personId]`), and Tracker (`/tracker`), plus a password-protected `/admin` directory manager.
- **Judgment / motivation notes:** `TODO`

## Data sourcing

- The application never scrapes or invents founder or company records. Directory rows come solely from user-supplied CSV imports (`npm run directory:import` or `/admin` CSV preview/import) and manual admin CRUD.
- The repository ships only [template.csv](../data/template.csv) and clearly fictional rows in [sample-directory.csv](../data/sample-directory.csv) (`.example` domains).
- **Real CSV curation process & selection criteria (`why_chosen`):** `TODO`

## Email-finding method

- Imported emails default to `imported_unverified` unless explicitly tagged (`published`, `guessed`, `company_inbox`, `not_found`, etc.).
- `npm run directory:check-mx` ([check-mx.ts](../scripts/check-mx.ts)) runs DNS MX lookups via `DnsMxEmailVerifier`:
  - A passing MX check updates `mx_status = 'ok'` and promotes only `imported_unverified` / `guessed` to `domain_ok` — never `verified`.
  - A missing MX record (`ENODATA` / `ENOTFOUND`) sets `mx_status = 'no_mx'`.
  - Any DNS lookup error or timeout records `mx_status = 'check_failed'`, never `invalid`.
- The optional public-website email crawler (`scripts/fetch-public-emails.ts`) was not implemented; an SSRF guard ([ssrf.ts](../src/platform/net/ssrf.ts)) blocking private IPv4/IPv6 ranges is included for future use.
- **Manual email sourcing / verification workflow used for real data:** `TODO`

## Matching and personalisation

- Scores are computed on request in [service.ts](../src/modules/matching/service.ts) (no `matches` table) using six registered plugin signals in [signals.ts](../src/modules/matching/signals.ts):
  1. `skills` (up to 30 pts) — matches confirmed user `skill` facts against normalized `;`-separated `companies.tech_stack` (and secondary product/background text).
  2. `sector` (20 pts) — matches confirmed `sector` facts against `companies.sector`.
  3. `city` (15 pts) — matches confirmed `city` facts against `companies.city` (with Bengaluru/Bangalore and Delhi NCR aliases).
  4. `education` (15 pts) — matches confirmed `education` facts against normalized `;`-separated `people.education`.
  5. `company` (15 pts) — matches confirmed `company` facts against normalized `;`-separated `people.experience` (stripping parenthetical role suffixes).
  6. `interests` (up to 10 pts) — matches confirmed `interest` / `project` keywords against stored product and founder background text.
- Unconfirmed CV facts are excluded from both matching and drafting. Reasons are emitted only when both sides have matching stored data.
- Cold emails target 80–130 words with one clear ask. Both confirmed user facts (`u:*`) and stored recipient fields (`r:*`) carry stable IDs; AI outputs citing unknown IDs or failing word-count bounds retry once and otherwise fall back to a deterministic template ([template.ts](../src/modules/outreach/template.ts)). When overlap is empty, the draft explicitly avoids inventing shared history.
- **Weighting rationale and personalisation evaluation on real founders:** `TODO`

## Tools and AI used

- **PDF extraction:** `unpdf` (serverless Mozilla `pdf.js` wrapper without native `canvas` dependencies). Scanned/image-only PDFs are rejected with a clear prompt for manual entry; raw PDFs and CV text are never stored.
- **AI provider:** OpenAI-compatible client (`openai` SDK) configured for `openai/gpt-oss-120b` on Groq (free tier: 30 RPM, 1,000 RPD, 8,000 TPM, 200,000 TPD per official Groq docs), with full fallback to local skill extraction and template drafting when `AI_PROVIDER=none` or on HTTP `429` rate limits.
- **Diagnostic observation:** Reasoning models such as `openai/gpt-oss-120b` count reasoning tokens against `max_tokens`; setting `maxTokens: 2048` resolved Groq `400 Failed to validate JSON` errors observed at `maxTokens: 700`.
- **Coding / workflow tools used during development:** `TODO`

## Tech stack and architecture

- **App:** Next.js 16.5 (App Router), React 19, TypeScript (`strict: true`), Tailwind CSS v4.
- **Database:** PostgreSQL (Neon Singapore) + Drizzle ORM + versioned SQL migrations (`drizzle/`).
- **Email:** Nodemailer (`smtp.gmail.com:465`), strictly locked server-side to `TEST_RECIPIENT_EMAIL` with no CC/BCC and subject newline rejection.
- **Auth & Rate Limits:** HMAC-SHA256 signed HTTP-only cookies for workspace isolation (`founder_reach_ws`) and admin access (`founder_reach_admin`); `usage_events` (non-cascading) enforces limits on `test_send` (per-workspace and global daily caps), `ai_call`, and `admin_login`.
- **Quality:** ESLint module-boundary enforcement, Vitest unit tests, Playwright E2E test, GitHub Actions CI, and Vercel deployment (`sin1` region).

## Costs

- Built exclusively on free-tier infrastructure targets: Vercel Hobby, Neon Free Tier (1 GB storage, 100 CU-hours/month, auto-suspend after 5 min), Groq Free Tier, Gmail SMTP, and GitHub Actions.
- **Actual measured usage / billing incurred (if any):** `TODO`

## Limitations and trade-offs

- **On-request matching:** Computing scores per request avoids stale `matches` tables and simplifies schema consistency, at the cost of scanning all directory people in memory per `/people` request (fine for hundreds/low-thousands of rows; would need SQL/precomputed indexing at larger scale).
- **Cookie-based workspaces:** Frictionless onboarding without user accounts/passwords, but clearing browser cookies loses access to that workspace (and requires explicit "Delete my data" to purge server rows before clearing).
- **Local fallback without AI:** When `AI_PROVIDER=none` or rate-limited, CV extraction relies on an explicit known-skills keyword list and manual entry rather than arbitrary education/project parsing.
- **No automated outbound sending to founders:** Intentionally ships **test send only** to `TEST_RECIPIENT_EMAIL`; marking a founder `contacted` is manual.
- **Additional trade-offs observed in real use:** `TODO`

## Beyond the product

- **Next steps, real-world outreach results, and what I would build next:** `TODO`
