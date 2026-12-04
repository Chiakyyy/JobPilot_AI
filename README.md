# JobPilot AI

> **Documentation & Reports**
> - [Architecture & Interview Guide](docs/ARCHITECTURE_AND_INTERVIEW_GUIDE.md) — End-to-end architecture diagrams, RLS & Storage security model, AI grounding safeguards, and 30+ interview Q&As.
> - [Delivery, AI & QA Report](docs/DELIVERY_AND_QA_REPORT.md) — End-to-end verification matrix (`WF-01`–`WF-05`, `F01`–`F09`), AI cost/token budgets, and MVP roadmap.

**JobPilot AI** is a French-first mobile career companion built with **Expo SDK 58**, **React Native**, **TypeScript**, **Expo Router**, **Supabase**, and **Cloudflare Workers AI**. Candidates can browse a shared job marketplace, post job offers, track applications with recruiter consultation alerts, manage private PDF CVs, run grounded CV-to-offer AI analyses, practice with 20–28 tailored HR & Technical interview questions, and delete their account and files cleanly (GDPR Article 17).

---

## Tech Stack

- **Mobile Framework**: Expo SDK 58 (`expo` ~58.1.0, React Native 0.88, React 19, Hermes engine)
- **Navigation**: Expo Router (`src/app/`) with auth route guards & hardware back protection
- **State & Offline Resilience**: TanStack Query + `@react-native-community/netinfo` (`onlineManager`)
- **Backend & Database**: Supabase (PostgreSQL, Auth, Row-Level Security, Storage, Deno Edge Functions)
- **Session Persistence**: `expo-secure-store` (iOS Keychain / Android Keystore)
- **Forms & Validation**: React Hook Form + Zod
- **AI Inference**: Cloudflare Workers AI (`@cf/meta/llama-3.1-8b-instruct`) behind a swappable `AIProvider`

---

## Prerequisites

No **Docker**, **Android Studio**, or **Xcode** installation is required.

- **Node.js LTS** (v20+ recommended) and **npm**
- **Git**
- **Expo Go** installed on an Android or iOS phone (for local testing)
- **Supabase account** (free tier works)
- **Cloudflare account** with Workers AI enabled (free tier: 10,000 Neurons/day)
- **Expo (EAS) account** at [expo.dev](https://expo.dev) (for cloud Android APK compilation)

---

## Step-by-Step Setup & Reproduction

### 1. Clone and Install Dependencies

```bash
git clone <repository-url>
cd JobPilot_AI
npm install
```

### 2. Configure Client Environment Variables

Copy `.env.example` to `.env` and fill in your Supabase public credentials:

```bash
cp .env.example .env
```

Edit `.env`:

```env
EXPO_PUBLIC_SUPABASE_URL=https://your-project-ref.supabase.co
EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY=your-supabase-publishable-anon-key
EXPO_PUBLIC_ENABLE_AI_QUOTA=false
```

> **Security Note**: Never place `SUPABASE_SERVICE_ROLE_KEY`, `CLOUDFLARE_API_TOKEN`, or `CLOUDFLARE_ACCOUNT_ID` inside `.env` or anywhere in `src/`. All server secrets live exclusively inside Supabase Edge Function Secrets.

### 3. Run the 6 Supabase SQL Migrations (in order)

Apply the migrations in your Supabase Dashboard (**SQL Editor**) or via Supabase CLI (`npx supabase link --project-ref <ref> && npx supabase db push`) strictly in order:

1. [`supabase/migrations/001_profiles_and_rls.sql`](supabase/migrations/001_profiles_and_rls.sql) — `public.profiles`, signup trigger `on_auth_user_created`, and base RLS.
2. [`supabase/migrations/002_offers_and_applications.sql`](supabase/migrations/002_offers_and_applications.sql) — `public.job_offers`, `public.applications`, indexes, and triggers.
3. [`supabase/migrations/003_marketplace_rls.sql`](supabase/migrations/003_marketplace_rls.sql) — Shared marketplace `SELECT` policies, dual-party recruiter/applicant access, and anti-self-application rules.
4. [`supabase/migrations/004_application_viewed_indicator.sql`](supabase/migrations/004_application_viewed_indicator.sql) — `viewed_by_recruiter_at` column, idempotent `mark_application_viewed` RPC, and status-change trigger.
5. [`supabase/migrations/005_private_cv_storage.sql`](supabase/migrations/005_private_cv_storage.sql) — `public.user_cvs`, private `cvs` bucket (5 MB / `application/pdf`), and Storage folder RLS.
6. [`supabase/migrations/006_ai_usage_and_quotas.sql`](supabase/migrations/006_ai_usage_and_quotas.sql) — `public.ai_usage_logs`, unique idempotency constraint, and daily quota indexes.

### 4. Set Supabase Edge Function Secrets

Configure Cloudflare Workers AI credentials and the quota feature flag in Supabase Secrets (via CLI or Dashboard -> **Edge Functions** -> **Secrets**):

```bash
npx supabase secrets set \
  CLOUDFLARE_ACCOUNT_ID="your-cloudflare-account-id" \
  CLOUDFLARE_API_TOKEN="your-cloudflare-api-token" \
  CLOUDFLARE_AI_MODEL="@cf/meta/llama-3.3-70b-instruct-fp8-fast" \
  ENABLE_AI_QUOTA="false"
```

- Set `ENABLE_AI_QUOTA="false"` (default) for unlimited QA testing (`Mode test illimité`).
- Set `ENABLE_AI_QUOTA="true"` (and `EXPO_PUBLIC_ENABLE_AI_QUOTA=true`) in production to enforce **3 CV analyses/day** and **5 interview preps/day** per user.
- Note: `SUPABASE_URL`, `SUPABASE_ANON_KEY`, and `SUPABASE_SERVICE_ROLE_KEY` are provisioned automatically by Supabase inside the Edge Function runtime.

### 5. Deploy the 3 Supabase Edge Functions

```bash
npx supabase functions deploy analyze-cv-offer
npx supabase functions deploy generate-interview-prep
npx supabase functions deploy delete-account
```

---

## Running Locally (Expo Go)

Start the Metro bundler:

```bash
npx expo start
```

- Scan the QR code using **Expo Go** on Android or iOS.
- Press `a` for a local Android emulator (if installed) or `w` to open the web preview.

---

## Building the Standalone Android APK (EAS Cloud Build)

`eas.json` is preconfigured so both `preview` (`distribution: "internal"`) and `production` profiles generate directly installable **`.apk`** binaries (not `.aab`) in the cloud—no local Android Studio or Gradle setup required.

1. Log in to Expo and initialize the project (first time only):
   ```bash
   npx eas-cli@latest login
   npx eas-cli@latest init
   ```

2. Push public build-time environment variables to EAS (since `.env` is ignored by Git and not uploaded during cloud builds):
   ```bash
   npx eas-cli@latest env:set --name EXPO_PUBLIC_SUPABASE_URL --value "https://your-project-ref.supabase.co" --environment preview --visibility plaintext
   npx eas-cli@latest env:set --name EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY --value "your-supabase-publishable-anon-key" --environment preview --visibility plaintext
   npx eas-cli@latest env:set --name EXPO_PUBLIC_ENABLE_AI_QUOTA --value "false" --environment preview --visibility plaintext
   ```
   *(Repeat with `--environment production` if building the `production` profile.)*

3. Trigger the cloud APK build:
   ```bash
   npx eas-cli@latest build --platform android --profile preview
   # or for the production APK profile:
   npx eas-cli@latest build --platform android --profile production
   ```

4. Open the build URL printed in the terminal (or your Expo dashboard) to download and install the `.apk` directly on any Android device.

---

## Quality, Security & Diagnostic Commands

Run all static, security, and Expo health checks before building:

```bash
npx tsc --noEmit     # TypeScript typecheck (0 errors expected)
npm run lint         # ESLint check via expo lint
npm run qa:audit     # Automated secret-leak scan, PDF validation & AI grounding unit tests
npx expo-doctor      # Expo SDK 58 config & dependency diagnostics (20/20 checks)
```
