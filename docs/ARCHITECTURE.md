# Architecture

Founder Reach is structured as a **modular monolith** inside a single Next.js (App Router) codebase.

## Diagram

```mermaid
flowchart TD
  Browser["Browser UI (Background, People, Draft, Tracker, Admin)"]
  Routes["src/app/api/* (Thin Route Handlers)"]
  Profile["modules/profile (CV PDF, Facts, Sample, Workspace Delete)"]
  Directory["modules/directory (Companies, People, CSV Upsert, MX)"]
  Matching["modules/matching (On-Request Signal Scoring & Campaigns)"]
  Outreach["modules/outreach (Grounded Drafting, Validation, Test Send)"]
  Tracking["modules/tracking (Stages, Notes, Events, Safe CSV Export)"]
  Platform["src/platform/* (DB, Auth, Rate Limit, AI, Mail, Config, Logging)"]
  Postgres[("PostgreSQL (Neon)")]
  LLM["OpenAI-Compatible AI (Groq / Ollama) or Fallback"]
  SMTP["Gmail SMTP (Allow-Listed Test Inbox Only)"]

  Browser --> Routes
  Routes --> Profile
  Routes --> Directory
  Routes --> Matching
  Routes --> Outreach
  Routes --> Tracking
  Profile --> Platform
  Directory --> Platform
  Matching --> Profile
  Matching --> Directory
  Outreach --> Matching
  Outreach --> Profile
  Outreach --> Tracking
  Tracking --> Directory
  Platform --> Postgres
  Platform --> LLM
  Platform --> SMTP
```

## Module Boundaries

- Each domain module (`profile`, `directory`, `matching`, `outreach`, `tracking`) lives under `src/modules/<name>/` and exposes only `index.ts`.
- [eslint.config.mjs](../eslint.config.mjs) enforces `no-restricted-imports`:
  - Deep imports (`@/modules/<name>/*` or cross-module relative paths) are build errors.
  - `src/app/**` and `src/modules/*/service.ts` are blocked from importing `@/platform/db`. Only repositories (`repo.ts`) and platform DB helpers query PostgreSQL.
- External services sit behind interfaces:
  - `LlmProvider` ([provider.ts](../src/platform/ai/provider.ts))
  - `MailProvider` ([provider.ts](../src/platform/mail/provider.ts))
  - `EmailVerifier` ([verifier.ts](../src/platform/mail/verifier.ts))
  - `DirectorySource` ([types.ts](../src/modules/directory/types.ts))

## Data Ownership & Security Controls

- **Workspace isolation:** Visitors receive an HMAC-SHA256 signed HTTP-only cookie (`founder_reach_ws`). All queries on `profiles`, `profile_facts`, `drafts`, `outreach`, and `outreach_events` require `workspaceId` and filter by it.
- **No `matches` table:** Match scores and reasons are computed deterministically on request in `modules/matching/service.ts` from confirmed user facts and stored directory fields.
- **Usage rate limiting:** `usage_events` tracks `test_send` (per-workspace and global daily caps), `ai_call` (per-workspace daily cap), and `admin_login` (per-IP hourly cap), with no foreign-key cascade from `workspaces`.
- **Recipient lock:** `MailProvider.sendTestEmail` sends only to `TEST_RECIPIENT_EMAIL` from environment config, rejects newlines in subjects, omits CC/BCC, prefixes `[TEST]`, and marks stage as `test_sent` (never `contacted`).
- **Privacy:** Raw uploaded PDFs and extracted CV text are discarded after extraction; public APIs, pages, and tracker CSV exports mask all email addresses (`maskEmail`) and neutralize CSV formula injection (`=`, `+`, `-`, `@`, `\t`, `\r`).
