# Delivery, AI Architecture & QA Report — JobPilot AI

This report summarizes the final Step 7 (Phase P6 / S07) delivery status of **JobPilot AI**, covering the end-to-end feature and workflow matrix, security verification, AI inference architecture and cost controls, known MVP limitations, and the v2 roadmap.

---

## 1. End-to-End Verification Matrix (`WF-01`–`WF-05` & `F01`–`F09`)

| ID | Feature / Workflow | Implementation Scope | Security & Reliability Controls | Verification Status |
| :--- | :--- | :--- | :--- | :--- |
| **F01 / WF-01** | Authentication & Session Persistence | `(auth)/login.tsx`, `register.tsx`, `forgot-password.tsx`, `AuthContext.tsx` | Encrypted tokens via `expo-secure-store`; root layout guards; `queryClient.clear()` on sign-out | TypeScript + Lint + Code/Config verified |
| **F02** | Candidate Profile & Marketplace Discovery | `(tabs)/profile.tsx`, `001_profiles_and_rls.sql`, `003_marketplace_rls.sql` | Auto-provisioning `handle_new_user` trigger; `SELECT` open to `authenticated`, mutations bound to `auth.uid() = id` | SQL RLS verified + TypeScript verified |
| **F03 / WF-03** | Private PDF CV Upload, Preview & Deletion | `cv.tsx`, `cvService.ts`, `useCv.ts`, `005_private_cv_storage.sql` | Client `%PDF-` magic-byte, 5 MB limit, `/Encrypt` scan; Storage folder RLS `(storage.foldername(name))[1] = auth.uid()::text`; 300s signed URLs; rollback on DB failure | Automated unit tests (`qa:audit`) + SQL RLS verified |
| **F04** | Shared Job Offers Marketplace CRUD | `(tabs)/offers.tsx`, `offers/new.tsx`, `offers/[id].tsx`, `002`, `003` | Paginated queries, React Hook Form + Zod; `INSERT`/`UPDATE`/`DELETE` locked to `auth.uid() = user_id` | SQL RLS verified + TypeScript verified |
| **F05 / WF-02** | Dual-Party Applications & Recruiter Viewed Indicator | `(tabs)/applications.tsx`, `applications/[id].tsx`, `003`, `004` | Anti-self-application RLS; recruiter `EXISTS` access; idempotent `mark_application_viewed` RPC & status trigger (`viewed_by_recruiter_at`); recruiter CV signed URL preview | SQL RLS + RPC verified + TypeScript verified |
| **F06** | Candidate Overview Dashboard | `(tabs)/index.tsx`, `useDashboardStats.ts` | Explicit `.eq('user_id', user.id)` scoping; pull-to-refresh; loading & error retry states | TypeScript + Code audited |
| **F07 / WF-04** | CV-to-Offer AI Matching Analysis | `ai/analysis.tsx`, `analyze-cv-offer/index.ts`, `_shared/*`, `006` | Mandatory French consent; BFF Edge Function (`userClient` + `adminClient`); `unpdf` stream decompression; `422` scanned-PDF gate; XML prompt delimiters; Zod schema; deterministic `applyGroundingFilter` | Automated unit tests (`qa:audit`) + TypeScript verified |
| **F08 / WF-05** | Parallel HR + Technical Interview Prep | `ai/interview.tsx`, `generate-interview-prep/index.ts`, `_shared/*` | Parallel `Promise.all` (`5–8` HR + `15–20` Technical questions); category filter pills & accordion UI; optional CV inclusion | TypeScript + Zod schema verified |
| **F09** | GDPR Erasure, Offline Resilience & QA | `settings.tsx`, `delete-account/index.ts`, `_layout.tsx`, `scripts/qa-security-audit.mjs` | Server-side Storage purge before `auth.admin.deleteUser()`; `SUPPRIMER` modal confirmation; `NetInfo` + `onlineManager` + offline banner; `qa:audit` secret-leak scanner | Automated audit (`qa:audit` 3/3) + `expo-doctor` (20/20) passed |

### Automated QA Verification Output (`npm run qa:audit` & Static Checks)

Executed on the project workspace:
- **`npm run qa:audit`**:
  - **Secret Leak Scanner**: Verified `0` occurrences of `service_role`, `SUPABASE_SERVICE_ROLE_KEY`, `CLOUDFLARE_API_TOKEN`, or `CLOUDFLARE_ACCOUNT_ID` across all files in `src/` and `.env.example`.
  - **PDF Validation Assertions**: Verified `%PDF-` magic header acceptance, non-PDF rejection, zero-byte rejection, and 5 MB (`5,242,880` bytes) upper-bound enforcement.
  - **AI Grounding Assertions**: Verified `<untrusted_cv_data>` / `<untrusted_job_offer>` framing, verbatim CV token pruning from `missing_skills`, word-boundary isolation (`c` vs `c#`, `go` vs `django`), and mutual exclusivity with `matched_skills`.
- **`npx tsc --noEmit`**: `0` TypeScript compilation errors.
- **`npm run lint`**: `0` ESLint errors and `0` warnings.
- **`npx expo-doctor`**: `20/20` configuration and dependency health checks passed.

### Manual Two-Account & Device Verification Checklist (Pre-Submission Gate P6)

When evaluating a freshly provisioned Supabase backend + built APK on device:
1. **Two-Account RLS Isolation**: Create User A (recruiter) and User B (candidate). Confirm User B sees User A's offer, applies to it, uploads a CV, and User A sees User B's application + CV preview—while confirming User C (third party) cannot access User B's CV URL or User B's applications.
2. **Scanned PDF Rejection**: Upload an image-only PDF and verify `analyze-cv-offer` returns HTTP `422` (`"Ce document ne peut pas être analysé dans cette version"`) without charging quota.
3. **Offline Resilience**: Toggle Airplane Mode and confirm the top banner (`Aucune connexion Internet — certaines actions sont indisponibles`) renders while cached tabs remain browsable.
4. **GDPR Account Erasure**: Confirm typing `SUPPRIMER` in `Paramètres et confidentialité` purges `cvs/{user_id}/*`, deletes `auth.users`, clears local cache, and redirects to `/(auth)/login`.

---

## 2. AI Architecture & Cost Control Summary

- **Inference Provider & Model**:
  - Default model: `@cf/meta/llama-3.1-8b-instruct` hosted on **Cloudflare Workers AI** (overridable via `CLOUDFLARE_AI_MODEL` secret), abstracted behind `AIProvider` in `supabase/functions/_shared/aiProvider.ts`.
  - Free-tier budget: **10,000 Neurons/day** under Cloudflare Workers AI's free tier.
- **Input & Output Token Budgets**:
  - **Server-Side PDF Truncation**: `extractCvText` (`supabase/functions/_shared/pdfExtractor.ts`) normalizes whitespace and caps extracted CV input at **`7,000` characters** to prevent context bloat and control Neuron consumption.
  - **Early Rejection Guard**: PDFs with fewer than **`60` alphanumeric/accented characters** throw `ScannedPdfError` (HTTP `422`) before any Cloudflare API request is dispatched.
  - **CV-to-Offer Analysis (`analyze-cv-offer`)**: Configured with `max_tokens: 2048`, `temperature: 0.1`, and a `35s` `AbortController` timeout to favor factual precision over creative variance.
  - **Parallel Interview Generation (`generate-interview-prep`)**: Split into two concurrent Cloudflare Workers AI requests (`Promise.all`)—**Call A** (`5–8` HR questions, `max_tokens: 2800`, `temperature: 0.2`) and **Call B** (`15–20` Technical questions, `max_tokens: 2800`, `temperature: 0.2`), each with a `40s` `AbortController` timeout—preventing single-call JSON truncation while halving latency.
- **Quota Control & Cost Protection**:
  - **Feature Flag (`ENABLE_AI_QUOTA`)**: Defaults to `'false'` (`Mode test illimité`) for seamless QA evaluation while keeping full `ai_usage_logs` telemetry, stale `pending` cleanup (> 60s), and `idempotency_key` deduplication active.
  - Setting `ENABLE_AI_QUOTA=true` in Supabase Secrets (and `EXPO_PUBLIC_ENABLE_AI_QUOTA=true` in EAS env) enforces **3 CV analyses/day** and **5 interview preps/day** per authenticated user atomically in PostgreSQL (`006_ai_usage_and_quotas.sql`). Failed inferences update `status = 'failed'` so user quotas are preserved.

---

## 3. Known MVP Limitations & v2 Roadmap

### Known MVP Limitations
- **Selectable-Text PDF Only (No OCR)**: Image-only or scanned PDFs lacking an embedded text layer cannot be analyzed in v1 and return HTTP `422` (`"Ce document ne peut pas être analysé dans cette version"`).
- **Single CV per Candidate**: `public.user_cvs` enforces `UNIQUE (user_id)` in MVP; uploading a new CV replaces the existing document and removes the prior Storage object.
- **Ephemeral AI Session Outputs**: Per PRD data-minimization rules, CV analysis summaries and interview prep questions remain in client memory only and are not stored in PostgreSQL (`ai_usage_logs` logs telemetry metadata only).
- **Android APK Primary Build Target**: `eas.json` targets standalone installable Android `.apk` files (`preview` and `production` profiles). iOS device distribution requires an Apple Developer membership and provisioning profiles.

### Future v2 Roadmap
1. **Serverless OCR Fallback**: Route scanned PDFs through a lightweight OCR worker (or multimodal vision endpoint) when `unpdf` detects fewer than 60 characters.
2. **Real-Time Push Notifications**: Integrate `expo-notifications` triggered by Supabase Database Webhooks when `viewed_by_recruiter_at` transitions from `NULL` or when an application status changes.
3. **Multi-CV Portfolio**: Relax the `UNIQUE (user_id)` constraint on `user_cvs` to allow tailored CVs per target role (e.g., Mobile vs. Backend).
4. **Play Store Release Pipeline**: Add a dedicated `playstore` profile in `eas.json` configured with `"android": { "buildType": "app-bundle" }` (`.aab`) and automated `eas submit` track uploads.
