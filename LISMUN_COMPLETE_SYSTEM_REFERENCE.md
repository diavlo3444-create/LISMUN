# LISMUN Complete System Reference & Integration Blueprint

> **Purpose**: Authoritative technical reference and integration blueprint for recreating the complete **LISMUN** conference management system inside a separate **New MUN Website** whose public homepage and conference identity have **already been designed and built**.
>
> **Critical Preservation Rule**: **DO NOT rebuild, replace, redesign, or overwrite the New MUN Website's existing homepage, landing sections, visual identity, or public copy.** Mount the management system additively alongside the existing site.
>
> **Companion Deliverables**:
> - [`/LISMUN_DATABASE_SCHEMA.sql`](./LISMUN_DATABASE_SCHEMA.sql) — Consolidated verbatim PostgreSQL DDL (7 migrations, 62 tables, 13 explicit indexes, 2 RLS policies), seed defaults, and commented additive fixes for verified schema drift.
> - [`/LISMUN_FEATURE_INVENTORY.md`](./LISMUN_FEATURE_INVENTORY.md) — Exhaustive checklist of every feature, portal, route, endpoint, table, migration, permission key, department, track, module, and env var tagged by verification status.
>
> **Audit Scope & Unverified Items**:
> - The **New MUN Website** codebase is **not present** in this workspace. Do not assume its framework, router, hosting provider, or styling system; inspect that target repository first before implementing the additive integration.
> - Live PostgreSQL runtime state (`DATABASE_URL`) is **unconfigured** in this environment; all schema, route, permission, and UI findings are verified directly against source files and SQL migrations.
> - No passwords, API keys, tokens, secrets, or private credentials are included in this document.

---

## 1. System Architecture, Tech Stack & Deployment

### 1.1 Runtime Stack (LISMUN Reference)
| Layer | Implementation in LISMUN | Key Source Files |
|---|---|---|
| Frontend | React 19 SPA, Vite, TypeScript, Tailwind CSS v4, custom pathname router (`history.pushState`) | `src/main.tsx`, `src/App.tsx`, `src/client/AppRouter.tsx`, `src/client/router.ts` |
| Backend API | Express 4 mounted under `/api/*`, TypeScript (`server.ts` in dev/Node, `api/index.ts` for Vercel serverless) | `server.ts`, `api/index.ts`, `src/server/app.ts` |
| Database | PostgreSQL (Neon-compatible via `pg` pool), `pgcrypto` extension, 7 sequential SQL migrations + programmatic seed | `src/server/db/pool.ts`, `src/server/db/migrate.ts`, `src/server/db/migrations/001`–`007` |
| Auth & Crypto | Opaque 32-byte DB-backed session tokens (SHA-256 hashed), `scrypt` password hashing, HMAC-SHA256 signed URLs/tokens, AES-256-GCM Gmail refresh token encryption | `src/server/services/crypto.ts`, `src/server/middleware/auth.ts` |
| Email Providers | Manual Gmail web BCC composer (active UI), Resend API (backend wired), Gmail OAuth2 API (backend wired) | `src/server/routes/emails.ts`, `src/portals/EmailsDashboardView.tsx`, `src/shared/emailBatches.ts` |
| File Storage | PostgreSQL `BYTEA` table (`application_files`) with HMAC-signed init/upload/download URLs | `src/server/routes/public.ts`, `src/server/routes/applications.ts` |
| Real-Time Sync | In-memory Server-Sent Events (`GET /api/qr/stream`) + browser `BroadcastChannel` for QR scanner sync | `src/server/routes/qr.ts`, `src/portals/ScannerAndPassPages.tsx` |
| SEO & Static | Express serves `/robots.txt`, `/sitemap.xml`, and SPA HTML fallback | `server.ts`, `src/shared/seo.ts` |

### 1.2 Environment Variables (`.env.example` + Runtime Checks)
| Variable | Purpose | Required For |
|---|---|---|
| `APP_URL` | Base URL for OAuth callbacks, invite links, and canonical links | Gmail OAuth2, email links |
| `DATABASE_URL` | PostgreSQL connection string (Neon/hosted Postgres) | All persistent features & API routes |
| `EMAIL_FROM` | Sender address for Resend transactional mail | Resend email sending |
| `GMAIL_TOKEN_ENCRYPTION_KEY` | Passphrase hashed via SHA-256 for AES-256-GCM encryption of Gmail refresh tokens | Gmail OAuth2 |
| `GOOGLE_CLIENT_ID` | Google OAuth2 client ID for Gmail send integration | Gmail OAuth2 |
| `GOOGLE_CLIENT_SECRET` | Google OAuth2 client secret | Gmail OAuth2 |
| `PRIMARY_SUPER_ADMIN_EMAIL` | Optional lock restricting first-run `/setup` bootstrap and forcing `super_admin` effective role | Initial bootstrap / privilege anchor |
| `RESEND_API_KEY` | Resend server-side API key | Backend Resend 1:1 / bulk routes |
| `SESSION_SECRET` | HMAC-SHA256 signing secret (falls back to `JWT_SECRET` if present; otherwise ephemeral random per cold start — **set in prod!**) | Signed upload/download URLs, HMAC fallback test tokens |
| `VITE_BING_SITE_VERIFICATION` | Bing webmaster verification meta tag | SEO |
| `VITE_GOOGLE_SITE_VERIFICATION` | Google Search Console verification meta tag | SEO |

> **Security & Reliability Note**: `src/server/services/crypto.ts` also checks `process.env.JWT_SECRET` as an undocumented fallback before generating an ephemeral random signing key per process boot. On serverless platforms (e.g., Vercel), leaving `SESSION_SECRET` unset invalidates signed attachment URLs and HMAC payloads across cold starts.

### 1.3 HTTP Security Headers & API Bootstrap (`src/server/app.ts`)
- `app.set('trust proxy', 1)` for reverse-proxy IP / cookie correctness.
- Same-host CORS reflection only (`parsed.host === req.headers.host`); never wildcard `*`.
- Allowed headers: `Content-Type, Authorization, X-Test-Session`.
- Security headers: `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy: camera=(self)` (required for live QR camera scanning), `Cache-Control: no-store` on `/api/*`.
- Raw stream upload bypass: `/api/public/files/upload` runs before `express.json({ limit: '2mb' })`.
- Lazy migration middleware: first non-health `/api/*` request triggers `runMigrationsAndSeed()` if `DATABASE_URL` is configured.
- Centralized error handler returns `{ error: 'INTERNAL_ERROR', message: 'Unexpected server error.' }` (never leaks stack traces).
- Health endpoints: `GET /api/health` and `GET /api/system/status`.

---

## 2. Authentication, Sessions, Onboarding & Account Management

### 2.1 Roles & Ranks
- **5 Roles (`UserRole`)**: `super_admin`, `admin`, `department_head`, `executive_board`, `staff`.
  - No delegate or chair login portals exist.
- **5 EB Ranks (`EbRank`)**: `head`, `co_head`, `member`, `designer`, `marketing`.
- **Gender / Section Scope (`GenderSection`)**: `'male' | 'female' | null` (applied on sectioned departments: `media_press`, `security`, `volunteers`).
- **Primary Super Admin Override**: In `resolveProfileByUserId()` (`src/server/middleware/auth.ts:78-81`), if `PRIMARY_SUPER_ADMIN_EMAIL` is set and matches `profiles.email` (case-insensitive), `effectiveRole` is forced to `'super_admin'` and `is_primary_super_admin = true`.

### 2.2 Session Mechanism & Password Hashing
- **Password Hashing (`crypto.ts:43-58`)**: `crypto.scryptSync(password, randomSalt16Hex, 64)` stored as `scrypt$<saltHex>$<derivedHex>`. Verified with `crypto.timingSafeEqual`. Password length policy across setup endpoints: **10–128 characters**.
- **Session Tokens (`auth.ts`, `middleware/auth.ts`)**:
  - 32-byte random opaque hex token generated on login / first-run setup.
  - Only `SHA-256(token)` is persisted in `sessions.token_hash`.
  - Default TTL: **7 days** (`now() + interval '7 days'`).
  - Dual transport:
    1. `HttpOnly`, `SameSite=Lax`, `Secure` (when `NODE_ENV === 'production'`), `Path=/` cookie named **`lismun_session`** (preferred by middleware so sessions survive reloads).
    2. `Authorization: Bearer <token>` header fallback.
  - Logout (`POST /api/auth/logout`) sets `sessions.revoked_at = now()` and clears the cookie.
- **Portal Enforcement on Login (`POST /api/auth/login`)**:
  - Accepts `{ email, password, expectedPortal }`.
  - Rejects invalid credentials (`401`), banned users (`banned_until > now()`, `403 ACCOUNT_SUSPENDED`), or inactive profiles (`!is_active`, `403 ACCOUNT_INACTIVE`).
  - Checks `canAccessPortal(profile, expectedPortal, departments)`. On denial, inserts an audit record into `security_violation_logs` and returns `403 PORTAL_ACCESS_DENIED`.
  - Explicitly blocks `admin` from logging directly into `/security-login` (must use `/admin-login` and open Security from the Admin Portal).
  - Automatically ensures a QR pass exists (`ensureQrPassForUser`) on every successful login.

### 2.3 First-Run Super Admin Bootstrap (`/setup`)
- Route: `/setup` -> `SuperAdminSetupPage.tsx` -> `POST /api/auth/claim-super-admin`.
- Locks `profiles` table in `SHARE ROW EXCLUSIVE MODE` inside a transaction to prevent race conditions.
- Succeeds **only when zero active `super_admin` profiles exist**.
- If `PRIMARY_SUPER_ADMIN_EMAIL` env var is set, submitted email **must match** it (`403 PRIMARY_EMAIL_MISMATCH`).
- Creates `users` row, `profiles` row (`role = 'super_admin'`), `qr_passes` row, and 7-day `sessions` row.
- **Note for Adaptation**: `SuperAdminSetupPage.tsx:17` pre-fills a hardcoded default email (`diavlo3444@gmail.com`) in client state — **replace or clear this default** in the New MUN Website.

### 2.4 Account Onboarding & Setup Flows
LISMUN contains **five distinct onboarding / password-setup mechanisms** across backend and UI:

| Flow | Public Route / Endpoint | Token / Auth Requirement | Status & Risks |
|---|---|---|---|
| 1. Head Setup / Password Reset Token | `/head-setup` -> `POST /api/auth/head-setup` | Requires one-time token from `password_setup_tokens` (`purpose`: `'head_setup' \| 'password_reset'`), checked for `used_at IS NULL` & `expires_at > now()`. | **[Implemented & Safe]** Marks `used_at`, activates profile, clears `banned_until`, records `users.setup_completed_at`. |
| 2. Permanent Account Setup Link | `/account-setup` -> `POST /api/emails/account-setup/complete` | **NONE!** Accepts `{ email, password }` directly. Mounted **before** `emailsRouter.use(requireAuth)`. | **[CRITICAL SECURITY RISK]** Overwrites `password_hash`, clears `banned_until`, activates profile for **any non-`super_admin` account** with zero token, OTP, or rate limit. `AdminPortal.tsx` claims it sends a 10-minute OTP (`account_setup_codes` table exists from migration `004`), **but neither frontend nor backend sends or checks OTP codes.** **DO NOT recreate unauthenticated!** |
| 3. Simplified Team Member Signup | `/team-signup` or `/signup` -> `POST /api/invites/hr/team-signup` | No token required; checks accepted staff application email in `applications`. | **[Implemented — Weak Binding]** Anyone knowing an accepted applicant's email can claim their account first if unclaimed. |
| 4. Tokenized HR Invite Claim | Backend only: `POST /api/invites/hr/create`, `/create-batch`, `/claim` | Signed single-use invite token in `hr_signup_invites` / `hr_signup_invite_tokens`. | **[Backend Only / Legacy]** Not used by current simplified `TeamMemberSignupPage`. Recommended replacement for Flow #3. |
| 5. Executive Board (EB) Signup (3 modes) | `/eb-signup` -> `POST /api/invites/eb/signup` (created via `POST /api/invites/eb/admin-create`) | Supports: (a) 7-day email-locked personal invite (`eb_invites`), (b) reusable link (`eb_signup_links` + public head picker `GET /api/invites/eb/active-heads`), and (c) pre-approved allowlist (`eb_signup_allowlist`). | **[Implemented]** Allowlist records also support email aliases and pre-assigned `eb_rank`, `permissions`, and `eb_permissions`. |

### 2.5 Super Admin "Sign In As" Preview (Test Mode)
- Header: **`X-Test-Session: <token>`** (honored **only** when the underlying `lismun_session` / Bearer user is an active `super_admin`).
- Durable DB tables: `test_mode_launch_tickets` (migrations `002`, `003`), `test_mode_sessions` (migration `003`), `test_mode_audit_logs` (`001`).
- Flow:
  1. `POST /api/super-admin/test-mode/launch` creates a one-time launch ticket (with `ticket_hash`).
  2. `POST /api/super-admin/test-mode/consume` atomically consumes the ticket and mints a durable `test_mode_sessions` token.
  3. On each request with `X-Test-Session`, `attachAuthOptional` validates the DB session (or HMAC fallback), enforces `target_user_id` still matches an active `department_head`/`executive_board` in the exact department & section, **never falls back to Super Admin on mismatch**, and sets `req.effectiveActor` to the previewed user (or synthetic `<Dept> Head (Test Mode)` actor).
  4. `requireSuperAdmin` explicitly blocks Super Admin actions while `req.testSession?.active === true`.
  5. `requirePermission` evaluates permissions strictly against `req.effectiveActor` during test mode (never inheriting Super Admin bypass).
  6. `POST /api/super-admin/test-mode/terminate` revokes the preview session. `GET /api/super-admin/test-mode/audit` returns launch/action logs.

---

## 3. Super Admin & Admin Portal — Complete Feature Inventory

Component: `src/portals/AdminPortal.tsx` (2,137 lines). Routes: `/admin` and `/super-admin`.

### 3.1 Sidebar Navigation (`navItems`, lines 349–369)
| Tab ID | Sidebar Label | Group | Visibility | Key Components / Actions |
|---|---|---|---|---|
| `overview` | Overview & Statistics | Overview | `admin`, `super_admin` | KPI cards, application counts by status/track/department, summary stats |
| `applications` | `Applications (N)` | Admissions | `admin`, `super_admin` | Full filterable table (search, track/department, status, gender), CSV export, detail modal with Q11–Q18 answers, **isolated Volunteer Q14 medical panel (admin/super_admin only)**, signed attachment viewer (`SecureAttachmentGallery`), Accept / Waitlist / Reject actions, Super Admin Override modal, Super Admin Stealth Attribution (`Spoof`) modal, Super Admin permanent Delete confirmation dialog |
| `recommendations` | Head Recommendations | Admissions | `admin`, `super_admin` | Dedicated filtered queue of applications with `head_recommendation` (`recommend_accept` / `recommend_reject`) and `head_notes`, fast Accept/Waitlist/Reject review |
| `app_toggles` | Registration Toggles | Admissions | `admin`, `super_admin` | Enable/disable registration per department (`PATCH /api/departments/:slug/registration`) and global track toggles (`settings`: `registration_open`, `chair_registration_open`, `team_security_open`, `team_media_open`, `team_press_open`, `team_volunteers_open`) |
| `emails` | Email Management | Communications | `admin`, `super_admin` | Renders `EmailsDashboardView` (manual Gmail web BCC batch composer — see §6.4) |
| `inquiries` | Inquiries Inbox | Communications | `admin`, `super_admin` | Renders `InquiriesManagerView` (`new`, `read`, `resolved`, `archived`, admin notes, delete) |
| `scanner` | Live QR Scanner | Attendance & QR | `admin`, `super_admin` | Renders `LiveQrScannerWorkspace` (camera scan, manual code lookup, check-in/check-out, gate selector, duplicate warning, live SSE feed) |
| `qr_registry` | QR Attendance Registry | Attendance & QR | `admin`, `super_admin` | Full pass registry (`GET /api/qr/registry`), inside/outside filter, manual status correction modal (`POST /api/qr/manual-correct` with mandatory reason -> `qr_correction_logs`), Super Admin full attendance reset (`POST /api/qr/reset-all` -> `qr_attendance_resets`) |
| `committees` | Committees & Windows | Content & CMS | `admin`, `super_admin` | Renders `CommitteesManagerView`: delegate registration toggle, `early_bird_opens`/`early_bird_closes`, create/publish/delete committees |
| `sponsors` | Sponsors | Content & CMS | `admin`, `super_admin` | Renders `SponsorsManagerView`: create/delete institutional sponsors & tiers |
| `eb_signups` | EB Sign Ups | Governance | **`super_admin` only** | Account Setup / permanent `/account-setup` link display (note: misleading OTP copy vs actual backend), Registered Members CSV export (`src/shared/registeredMembersExport.ts`) |
| `accounts` | Accounts & Permissions / Staff Directory | Governance | `super_admin` (full) / `admin` (view) | Create account modal, **Bulk CSV account import (up to 100 rows, supports `'secretariat'` alias)**, edit/activate/deactivate/suspend (`banned_until`), reset password token issuance (`/head-setup`), delete account, **EB Allowlist manager** (add/remove pre-approved members), **EB Personal Invite (7-day email-locked) & Reusable Link generator**, **`AccountManagementPanel` modal** (48-key permission matrix with preset toggles), **Security Violation Logs viewer** |
| `test_mode` | Super IT Test Mode | Governance | **`super_admin` only** | Launch "Sign In As" preview by department (+ male/female section) or specific active Head/EB account, active preview indicator, audit log viewer |
| `spoof_audit` | Spoof & Override Logs | Governance | **`super_admin` only** | Immutable ledger from `application_decision_overrides` showing normal overrides and stealth attributions (`is_spoof = true`, `previous_decision_by`, `spoofed_decision_by`, `actor_user_id`, reason, timestamp) |

### 3.2 Orphaned / Unrendered Admin CMS State
`AdminPortal.tsx` fetches the full `/api/cms/bundle` (`announcements`, `scheduleDays`, `scheduleSessions`, `secretariat`, `documents`, `faqs`, `customForms`) and declares React form state (`annTitle`, `faqQ`, `secName`, `docTitle`, `formTitle`, etc.), **but NO sidebar navigation items or tabs render editors for announcements, schedule days/sessions, secretariat members, documents, FAQs, or custom forms.** Those endpoints exist and work on the backend (`src/server/routes/cms.ts`), except for the `secretariat_members` column mismatch noted in §8.2.

### 3.3 Admin Modals Verified in `AdminPortal.tsx`
- **Application Detail Modal**: Applicant metadata, `emergency_contact_relationship`, track-specific answers, `SecureAttachmentGallery` (signed temporary links), confidential Volunteer Q14 medical box (restricted to `admin`/`super_admin`), review notes textarea, Accept / Waitlist / Reject buttons, and Delete button (`super_admin` only).
- **Super Admin Override Modal** (`lines 1989–2046`): Force status (`accepted`, `waitlisted`, `rejected`, `pending`) with mandatory reason logged to `application_decision_overrides`.
- **Stealth Decision Attribution (Spoof) Modal** (`lines 2049–2120`): Set status attributed to another Admin selected from `GET /api/applications/spoof/admins` (when status != `pending`), optional note; writes `is_spoof = true` to `application_decision_overrides`.
- **Delete Application Confirmation Dialog** (`lines 2122–2134`): `super_admin` only; cascades attached files.
- **Account Management Panel Modal** (`AccountManagementPanel.tsx`): Full role, department, gender/division, `eb_rank`, active status, and 48-key permission matrix editor.

---

## 4. Complete Applications System

### 4.1 Six Application Tracks
| Track (`application_type`) | Stored `department_slug` | Public Endpoint | Gender Sectioned? | Department Intake Toggle Setting |
|---|---|---|---|---|
| `media` | `media_press` | `POST /api/public/applications/team` | Yes (`male`/`female`) | `team_media_open` |
| `press` | `media_press` | `POST /api/public/applications/team` | Yes (`male`/`female`) | `team_press_open` |
| `volunteers` | `volunteers` | `POST /api/public/applications/team` | Yes (`male`/`female`) | `team_volunteers_open` |
| `security` | `security` | `POST /api/public/applications/team` | Yes (`male`/`female`) | `team_security_open` |
| `delegate` | `dcc` | `POST /api/public/applications/delegate` | Optional | `registration_open` |
| `chair` | `dcc` | `POST /api/public/applications/chair` | Optional | `chair_registration_open` |

### 4.2 Uniqueness, Validation & Intake Drift
- **Pending Duplicate Lock**: Partial unique index `idx_applications_unique_pending_track_email` on `(lower(application_type), lower(email)) WHERE status IN ('pending', 'received', 'under_review')`.
- **Country Phone Validation**: `CountryPhoneField.tsx` + `src/shared/intake.ts` normalize/validate international phone numbers & emergency phone numbers.
- **Legal Consent**: Stores `privacy_policy_accepted`, `terms_accepted`, `legal_consent_version` (default `'2026-11-22'`), and `consent_accepted_at`.
- **Two-Stage Intake Wizard Drift (VERIFIED)**:
  - **Currently Mounted UI**: `src/components/ApplySection.tsx` mounts `<PublicApplicationPage embedded />`, which is a **2-stage form** using `DRAFT_STORAGE_KEY = 'lismun_application_draft_v2'` and team age bounds **`TEAM_MIN_AGE = 14`, `TEAM_MAX_AGE = 25`** from `src/shared/intake.ts`.
  - **Unmounted Newer Wizard**: `src/client/components/apply/` contains an 8-component 5-step wizard (`trackCatalog.ts`, `TeamSelectorStage`, `PersonalInfoStage`, `TeamQuestionsStage`, `SupportingInfoStage`, `ApplicationReviewStage`, `ConsentAndSubmitStage`, `ApplicationConfirmationStage`, `ApplicationProgressHeader`) using `DRAFT_STORAGE_KEY = 'lismun_application_draft_v3'` with age bounds **12–35** (matching delegate/chair fallback bounds in `intake.ts:516-519`).
  - **Recommendation**: Pick **one** canonical wizard and one age bound policy when integrating into the New MUN Website.

### 4.3 Confidential Volunteer Medical Data Isolation (RLS)
- Volunteer Q14 (`volunteer_medical_info`) is:
  1. Excluded from `localStorage` browser drafts.
  2. Stripped from `applications.answers` JSONB on submit.
  3. Stored **exclusively** in `public.application_medical` inside the submission transaction with `app.allow_medical_insert = 'true'`.
  4. Protected at the PostgreSQL layer by **Migration 007 (`007_volunteer_medical_rls.sql`)**:
     - `SELECT` requires `app.actor_role IN ('super_admin', 'admin')`, OR `app.allow_scoped_medical = 'true'` **only when `application_type <> 'volunteers'`**.
     - Therefore **even Volunteer Department Heads cannot read Volunteer Q14 medical records**.
     - `INSERT` requires `app.allow_medical_insert = 'true'`.

### 4.4 Attachment Upload & Secure Download Pipeline
1. Client requests signed upload ticket: `POST /api/public/files/init-upload` (returns HMAC-signed upload URL & `storage_key`).
2. Client streams raw binary bytes: `PUT /api/public/files/upload` (stored as `BYTEA` in `application_files`; route bypasses `express.json()`).
3. Application submission attaches `attachments` metadata array (`storage_key`, `file_name`, `mime_type`, `size_bytes`).
4. Viewing attachments from Admin/Head portals:
   - `GET /api/applications/:id/attachment` or `POST /api/applications/:id/sign-attachment` checks actor department/section scope and returns a short-lived HMAC-signed URL pointing to `GET /api/public/files/download`.
   - Rendered in `src/client/components/SecureAttachmentGallery.tsx`.

### 4.5 Two-Stage Review Workflow
- **Stage 1 (Department Head)**: `POST /api/applications/:id/recommend` saves `head_recommendation` (`recommend_accept` | `recommend_reject`), `head_notes`, `recommended_by`, `recommended_by_name`, `recommended_at`, and mirrors into `staffing_decisions`. Does **not** finalize application status.
- **Stage 2 (Admin / Super Admin)**: `PATCH /api/applications/:id/decision` (with optional optimistic concurrency check `expected_status`) updates `status` (`pending` | `received` | `under_review` | `accepted` | `waitlisted` | `rejected` | `withdrawn`), `decision_by`, `decision_by_name`, `decision_at`, `review_notes`.
- **Stage 2B (Super Admin Override / Stealth Attribution)**:
  - `POST /api/applications/:id/override`: forced decision change with mandatory reason -> `application_decision_overrides` (`is_spoof = false`).
  - `POST /api/applications/:id/spoof`: forced decision attributed to another Admin -> `application_decision_overrides` (`is_spoof = true`).

---

## 5. Executive Board, Department Hierarchy & All Portals

### 5.1 11 Seeded Core Departments (`CORE_DEPARTMENTS` in `src/shared/permissions.ts`)
| Slug | Name | Sectioned (M/F)? | Public Intake? | Org Chart / Groups / Shifts Flags | QR Scanner Flag | Special Module |
|---|---|---|---|---|---|---|
| `media_press` | Media & Press | Yes | Yes (`media`, `press`) | Yes | No | `intake_review` |
| `security` | Security & Protocol | Yes | Yes (`security`) | Yes | Yes | `intake_review` |
| `volunteers` | Volunteers & Runners | Yes | Yes (`volunteers`) | Yes | No | `intake_review` |
| `hr` | Human Resources | No | No | No | No | `hr` |
| `pr` | Public Relations | No | No | No | No | `pr` |
| `dcc` | Delegate & Committee Coordination | No | No | No | No | `dcc` |
| `design` | Design Studio | No | No | No | No | `workspace` |
| `marketing` | Marketing & Campaigns | No | No | No | No | `workspace` |
| `logistics` | Logistics & Venue | No | No | No | No | `workspace` |
| `it` | Information Technology | No | No | No | No | `workspace` |
| `ceremonies` | Ceremonies | No | No | No | No | `workspace` |

> **Note**: `DepartmentSlug` TypeScript union in `src/shared/types.ts` defines **13 values** (the 11 above plus sub-scopes `'media'` and `'press'`). `canonicalDepartmentForStorage()` maps `'media'` and `'press'` -> `'media_press'`. `getMediaPressSubScope()` inspects `department_slug` and `title` to scope Media-only vs Press-only vs combined Heads. **Migration 006** explicitly dropped `idx_profiles_unique_active_section_head`, allowing **multiple active Department Heads per department and gender section**.

### 5.2 Complete Portal Routing Matrix (`src/client/AppRouter.tsx`)
| Route Path(s) | Portal Component | Target Role(s) | Actually Exposed Navigation Tabs | Unreachable / Notable Gaps |
|---|---|---|---|---|
| `/`, `/preview` | Public Website | Public | Conference homepage & embedded `<ApplySection />` | Preserve untouched on New MUN Website! |
| `/learn`, `/learn/` | `MunGuidePage.tsx` | Public | MUN Guide / educational docs | Optional / reference only |
| `/apply` | `PublicApplicationPage.tsx` | Public | Standalone 2-stage team application form | v3 5-step wizard in `apply/*` is unmounted |
| `/privacy`, `/terms` | Legal pages | Public | Privacy Policy & Terms | Retain/adapt to new conference org |
| `/setup` | `SuperAdminSetupPage.tsx` | Public (0 super admins) | First-run Super Admin claim | Hardcoded default email on line 17 |
| `/portal`, `/login`, `/super-admin-login`, `/admin-login`, `/head-login`, `/eb-login`, `/security-login`, `/staff-login` | `PortalLoginPages.tsx` | Public -> Auth | Role-scoped login screens sending `expectedPortal` | Admins blocked from `/security-login` |
| `/team-signup`, `/signup` | `OnboardingPages.tsx` | Accepted staff | 3-field email+password+confirm signup | No invite token check |
| `/eb-signup` | `OnboardingPages.tsx` | Invited/allowlisted EB | Personal invite, reusable link, or allowlist claim | Exposes public `/api/invites/eb/active-heads` |
| `/account-setup` | `OnboardingPages.tsx` | Existing non-super_admin | Email + new password only | **CRITICAL: Unauthenticated takeover** |
| `/head-setup` | `OnboardingPages.tsx` | Token holder | One-time password setup/reset token form | Safe |
| `/super-admin/*`, `/admin/*` | `AdminPortal.tsx` | `super_admin`, `admin` | 14 tabs (super_admin) / 11 tabs (admin) | Missing CMS tabs (announcements/schedule/secretariat/docs/FAQs/forms) |
| `/head/*` | `HeadPortal.tsx` | `department_head` (+ co_head) | **Only** `registrations`, `my_qr`, and `scanner` (Security) | JSX blocks exist for `overview`, `hr_accepted`, `dcc_apps`, `emails`, `inquiries`, `sponsors`, `committees`, **but are omitted from `navItems`!** Also line 183 & 557 **double-render `<MyQrPassView />`** when `isCoHead && activeTab === 'my_qr'`. `OrgChartAndRolesView`, `GroupManagementView`, `ShiftManagementView`, `DepartmentWorkspaceView` are not imported here. |
| `/eb/*` | `EbPortal.tsx` | `executive_board` | `overview`, `specialty`, `tasks`, `schedule`, `stations`, `hierarchy`, `announcements`, `event_day`, `my_qr`, `scanner` (if `canScan`) | **Co-Head Lockout Bug**: When `ebRank === 'co_head'`, `navItems` only returns `[{ id: 'my_qr', label: 'My QR Code' }]`, hiding all operational tabs even though `canManageDept` grants Co-Heads management rights. |
| `/staff/*`, `/team-members`, `/volunteer`, `/media`, `/press` | `StaffPortal.tsx` | `staff` | `my_qr` (+ `scanner` for Security) | No tasks, shifts, or groups views wired despite backend APIs |
| `/pass` | `ScannerAndPassPages.tsx` | Any authenticated | `MyQrPassView` personal pass | Auto-generated on login |
| `/scanner`, `/security`, `/scanner-desk` | `ScannerAndPassPages.tsx` | Security / Admin | `LiveQrScannerWorkspace` | Camera permission via `Permissions-Policy: camera=(self)` |

---

## 6. Operational Systems

### 6.1 Department Operations (`src/server/routes/departments.ts`, `OperationalHubComponents.tsx`)
Separate from EB Ops tables; covers general staff & department workspaces:
- **Generic Workspace Records** (`department_records`): tasks/items/incidents/assets with JSONB `data`. Incident category restricted to `security` and admins.
- **Org Chart / Positions & Tasks** (`department_positions`, `department_tasks`, `department_task_logs`): hierarchical `parent_position_id` tree, member assignment, task priority/status/deadline, immutable task audit logs. UI exists as `OrgChartAndRolesView` in `OperationalHubComponents.tsx` (currently unwired in `HeadPortal`).
- **Custom Groups** (`team_groups`, `team_group_members`): named groups per department/section with `UNIQUE (group_id, member_email)`. UI exists as `GroupManagementView` (currently unwired).
- **Modern Shifts** (`shifts`, `shift_assignments`): start/end timestamps, capacity, overlap detection on assignment, assign entire group (`POST /shifts/:id/assign-group`), duplicate shift (`POST /shifts/:id/duplicate`), attendance statuses (`assigned`, `confirmed`, `completed`, `no_show`, `cancelled`). UI exists as `ShiftManagementView` (currently unwired).

### 6.2 Executive Board (EB) Operations (`src/server/routes/eb.ts`, `EbPortal.tsx`)
Strictly separated tables from staff/department operations:
- **Stations & SOPs** (`eb_stations`): SOP manuals, required equipment arrays, emergency contacts, opening/closing JSONB checklists.
- **EB Shifts & Swaps** (`eb_shifts`, `eb_shift_assignments`, `eb_shift_swaps`): linked to stations, break schedules, peer swap requests with `pending`/`approved`/`rejected` approval workflow.
- **EB Tasks & Comments** (`eb_tasks`, `eb_task_comments`): status (`not_started`, `in_progress`, `blocked`, `completed`), blocker reasons, completion notes, checklists, comment threads.
- **EB Bulletins & Acknowledgments** (`eb_announcements`, `eb_announcement_acks`): severity levels (`normal`, `important`, `critical`), per-user read-receipt acknowledgment.
- **Event-Day Incidents** (`eb_incidents`): severity, location, open -> resolved lifecycle with resolution note.

### 6.3 QR Pass & Attendance System (`src/server/routes/qr.ts`, `src/server/services/qrService.ts`, `ScannerAndPassPages.tsx`)
- **Passes (`qr_passes`)**: `holder_type` (`staff` | `eb_member` | `applicant`), unique `pass_code` (`LMP-XXXXXXXX`), unique `token_hash` (SHA-256 of `LMQR-<32hex>`), unique partial indexes on `user_id`, `application_id`, and normalized phone digits (`>= 7` digits).
- **Atomic Scan State Machine (`POST /api/qr/scan`)**: Tracks `inside` boolean, `scan_count`, `checkout_count`, last gate/actor/timestamp. Outcomes logged in `qr_scans`: `valid_checkin`, `valid_checkout`, `already_checked_in`, `not_checked_in`, `checkout_warning`, `duplicate_recent`, `invalid_token`, `revoked_pass`, `denied`.
- **Real-Time Multi-Desk Sync**: `GET /api/qr/stream` broadcasts SSE scan/reset events server-side; client also syncs tabs via `BroadcastChannel`.
- **Corrections & Resets**: Manual state overrides (`POST /api/qr/manual-correct` -> `qr_correction_logs` with mandatory reason); Super Admin full conference reset (`POST /api/qr/reset-all` -> `qr_attendance_resets`).
- **Legacy Table**: `qr_checkins` exists in migration `001` alongside the modern `qr_passes`/`qr_scans` model.

### 6.4 Email Management (`src/server/routes/emails.ts`, `src/shared/emailBatches.ts`, `EmailsDashboardView.tsx`)
- **Active Frontend Flow (`EmailsDashboardView.tsx`)**: Calls **only** `GET /api/emails/decision-batches` and opens manual Gmail web compose BCC links (**max URL length 1850, max BCC recipients 80**). Never auto-sends.
- **Backend-Wired Unconnected Flows** (exist in `emails.ts`, not called by current `EmailsDashboardView.tsx`):
  - `GET /simple-overview`, `POST /send-accepted` (Resend 1:1), `GET /dashboard`, `PUT /templates/:key`.
  - `POST /hr-bulk/preview`, `POST /hr-bulk/send` (deduplicated via `idx_email_deliveries_dedupe_bulk`).
  - `POST /application-send`, `POST /mark-sent` (`email_manual_confirmations`), `POST /retry/:deliveryId`.
  - Gmail OAuth2 connect flow: `POST /gmail/start`, `GET /gmail/callback`, `POST /gmail/disconnect` (stores AES-256-GCM encrypted refresh token in singleton `gmail_oauth_credentials`).
- **Hardcoded Production URL**: `TEAM_SIGNUP_URL = 'https://lismun.vercel.app/team-signup'` (`emails.ts:41`) and in `DEFAULT_EMAIL_TEMPLATES` (`migrate.ts:18`) — **must be parameterized** via `APP_URL` / config on the New MUN Website.

---

## 7. CMS & Website Management

Backend router: `src/server/routes/cms.ts` (24 endpoints) + public read bundle `GET /api/public/overview`.

| CMS Entity | DB Table | Admin Backend CRUD | Public Read? | Wired in `AdminPortal` UI? |
|---|---|---|---|---|
| Settings & Reg Windows | `settings` | `PUT /api/cms/settings` | Yes (`/overview`) | Partially (`app_toggles`, `committees`) |
| Committees | `committees` | `GET`, `POST`, `DELETE` | Yes (`/overview`) | Yes (`CommitteesManagerView`) |
| Sponsors | `sponsors` | `GET`, `POST`, `DELETE` | Yes (`/overview`) | Yes (`SponsorsManagerView`) |
| Announcements | `announcements` | `POST`, `DELETE` (+ `/bundle`) | Yes (`/overview`) | **No** (state exists, no nav tab) |
| Schedule Days & Sessions | `schedule_days`, `schedule_sessions` | `POST`, `DELETE` (+ `/bundle`) | Yes (`/overview`) | **No** (state exists, no nav tab) |
| Secretariat Members | `secretariat_members` | `POST`, `DELETE` (+ `/bundle`) | Yes (`/overview`) | **No** + **Schema Column Drift!** |
| Documents | `documents` | `POST`, `DELETE` (+ `/bundle`) | Yes (`/overview`) | **No** (state exists, no nav tab) |
| FAQs | `faqs` | `POST`, `DELETE` (+ `/bundle`) | Yes (`/overview`) | **No** (state exists, no nav tab) |
| Custom Forms & Submissions | `custom_forms`, `custom_form_submissions` | `POST /forms`, `GET /forms/:id/submissions` (+ `/bundle`) | `POST /api/public/forms/:slug/submit` | **No** (state exists, no nav tab) |
| Notifications | `notifications` | `GET /notifications`, `PATCH /notifications/:id/read` | Auth only | `NotificationsCenterView` exists, unwired |

---

## 8. Database Schema Summary & Mermaid ERD

Full verbatim DDL (62 tables, 13 explicit indexes, 2 RLS policies, 7 migrations, seeds): see [`/LISMUN_DATABASE_SCHEMA.sql`](./LISMUN_DATABASE_SCHEMA.sql).

### 8.1 Core Domain ERD
```mermaid
erDiagram
    departments ||--o{ profiles : assigns
    departments ||--o{ applications : receives
    users ||--|| profiles : has
    users ||--o{ sessions : owns
    users ||--o{ password_setup_tokens : receives
    users ||--o{ account_setup_codes : receives
    users ||--o{ qr_passes : holds
    applications ||--o| application_medical : isolates_Q14_RLS
    applications ||--o{ staffing_decisions : tracks
    applications ||--o{ application_decision_overrides : audits
    applications ||--o| hr_signup_invites : issues
    hr_signup_invites ||--o{ hr_signup_invite_tokens : stores
    applications ||--o| qr_passes : issues
    qr_passes ||--o{ qr_scans : records
    qr_passes ||--o{ qr_correction_logs : corrects
    departments ||--o{ eb_signup_allowlist : scopes
    users ||--o{ eb_shift_assignments : works
    eb_stations ||--o{ eb_shifts : hosts
    eb_shifts ||--o{ eb_shift_assignments : assigns
    eb_shifts ||--o{ eb_shift_swaps : swaps
    eb_tasks ||--o{ eb_task_comments : discusses
    eb_announcements ||--o{ eb_announcement_acks : acks
    department_positions ||--o{ department_positions : parent
    department_positions ||--o{ department_tasks : links
    department_tasks ||--o{ department_task_logs : logs
    team_groups ||--o{ team_group_members : contains
    shifts ||--o{ shift_assignments : assigns
    schedule_days ||--o{ schedule_sessions : contains
    custom_forms ||--o{ custom_form_submissions : collects
    applications ||--o{ email_deliveries : notifies
    applications ||--o{ email_manual_confirmations : confirms
    email_deliveries ||--o{ email_manual_confirmations : links
```

### 8.2 Verified Schema Drift & Comment Mismatches
1. **`applications.emergency_contact_relationship` missing in migrations**: `public.ts` (`L511`, `L515`, `L780`), `shared/types.ts`, `shared/intake.ts`, `PublicApplicationPage.tsx`, `AdminPortal.tsx`, and `HeadPortal.tsx` all read/write this column, yet none of migrations `001`–`007` define it. Fresh Postgres databases will fail on team/chair submission until added.
2. **`secretariat_members` column mismatch**: `001_lismun_core_schema.sql:719` defines `(full_name, role_title, division, bio, sort_order, published)`, whereas `src/server/routes/cms.ts:426` INSERTs `(full_name, title, department, bio, photo_url, sort_order, published)`.
3. **`account_setup_codes` unused at runtime**: Created in migration `004` for 10-minute OTP codes; `POST /api/emails/account-setup/complete` does not generate, email, or validate codes.
4. **Comment vs Mounted Route in `superAdmin.ts`**: Line 152 comment says `POST /api/super-admin/accounts/bulk`; actual mounted route is `POST /api/super-admin/bulk` (matches `AdminPortal.tsx`).
5. **Migration 001 vs 006**: `001` already dropped the inline unique constraint for section heads (comment on line 54); `006` safely runs `DROP INDEX IF EXISTS public.idx_profiles_unique_active_section_head;` for legacy databases.

---

## 9. Complete REST API Endpoint Reference

### 9.1 System & Auth
| Method | Path | Auth / Guard | Notes |
|---|---|---|---|
| `GET` | `/api/health` | Public | Runs lazy migrations + `SELECT 1` |
| `GET` | `/api/system/status` | Public | DB status, `firstRunSetupNeeded`, Resend/Gmail config flags, `legalConsentVersion` |
| `GET` | `/api/auth/session` | Optional auth | Returns `authUser`, `effectiveActor`, `resolvedPermissions`, `testSession`, `departments` |
| `POST` | `/api/auth/claim-super-admin` | Public (0 super admins) | Locked bootstrap honoring `PRIMARY_SUPER_ADMIN_EMAIL` |
| `POST` | `/api/auth/login` | Public | Checks `expectedPortal`, logs denials to `security_violation_logs`, sets `lismun_session` cookie |
| `POST` | `/api/auth/logout` | `requireAuth` | Revokes session hash & clears cookie |
| `POST` | `/api/auth/head-setup` | Public (token required) | Consumes one-time `password_setup_tokens` row |

### 9.2 Public & Intake (`/api/public`)
| Method | Path | Auth / Guard | Notes |
|---|---|---|---|
| `GET` | `/api/public/overview` | Public | Published settings, departments, committees, schedule, secretariat, announcements, docs, FAQs, sponsors |
| `POST` | `/api/public/files/init-upload` | Public | Issues HMAC-signed upload URL & `storage_key` |
| `PUT` | `/api/public/files/upload` | Signed URL | Raw binary stream stored as `BYTEA` in `application_files` |
| `GET` | `/api/public/files/download` | Signed URL / Auth | Serves stored attachment |
| `POST` | `/api/public/applications/team` | Public | Media / Press / Volunteers / Security; isolates Volunteer Q14 into `application_medical` under RLS |
| `POST` | `/api/public/applications/delegate` | Public | Single or school delegation |
| `POST` | `/api/public/applications/chair` | Public | Chair / Vice-Chair application |
| `POST` | `/api/public/inquiries` | Public | General contact inbox |
| `POST` | `/api/public/forms/:slug/submit` | Public | Custom form submission |

### 9.3 Applications (`/api/applications`)
| Method | Path | Auth / Guard | Notes |
|---|---|---|---|
| `GET` | `/api/applications` | Auth + scope | Filters by role/department/section; Volunteer Q14 stripped for non-admins |
| `POST` | `/api/applications/:id/recommend` | Head / Admin | Stage 1 recommendation + `staffing_decisions` |
| `GET` | `/api/applications/:id/attachment` | Auth + scope | Streams/returns scoped attachment |
| `POST` | `/api/applications/:id/sign-attachment` | Auth + scope | Returns short-lived HMAC download URL |
| `PATCH` | `/api/applications/:id/decision` | Admin / Super Admin | Stage 2 final decision (supports `expected_status`) |
| `POST` | `/api/applications/:id/override` | `requireSuperAdmin` | Logged override (`is_spoof = false`) |
| `GET` | `/api/applications/spoof/admins` | `requireSuperAdmin` | Target admin list for stealth attribution |
| `GET` | `/api/applications/spoof/audit` | `requireSuperAdmin` | Reads `application_decision_overrides` |
| `POST` | `/api/applications/:id/spoof` | `requireSuperAdmin` | Stealth attribution (`is_spoof = true`) |
| `DELETE` | `/api/applications/:id` | `requireSuperAdmin` | Permanent delete |

### 9.4 Super Admin (`/api/super-admin`)
| Method | Path | Notes |
|---|---|---|
| `GET` | `/api/super-admin/accounts` | Full account directory, EB allowlist, security violation logs |
| `POST` | `/api/super-admin/bulk` | Bulk CSV import (up to 100 rows; comment erroneously says `/accounts/bulk`) |
| `POST` | `/api/super-admin/accounts` | Create single account |
| `PATCH` | `/api/super-admin/accounts/:userId` | Update role, dept, gender, rank, active/ban, 48-key permissions |
| `POST` | `/api/super-admin/accounts/:userId/reset-password` | Issue `/head-setup` password reset token |
| `DELETE` | `/api/super-admin/accounts/:userId` | Delete account |
| `POST` | `/api/super-admin/eb-allowlist` | Add/update EB allowlist entry |
| `DELETE` | `/api/super-admin/eb-allowlist/:memberKey` | Remove EB allowlist entry |
| `POST` | `/api/super-admin/test-mode/launch` | Mint one-time `test_mode_launch_tickets` |
| `POST` | `/api/super-admin/test-mode/consume` | Consume ticket -> mint `test_mode_sessions` token |
| `POST` | `/api/super-admin/test-mode/terminate` | Revoke preview session |
| `GET` | `/api/super-admin/test-mode/audit` | Preview audit logs |

### 9.5 Invites (`/api/invites`)
| Method | Path | Auth / Guard | Notes |
|---|---|---|---|
| `POST` | `/api/invites/hr/create` | `requireAuth` | Backend-only HR invite token |
| `POST` | `/api/invites/hr/create-batch` | `requireAuth` | Batch HR invite tokens |
| `POST` | `/api/invites/hr/claim` | Public (token) | Tokenized HR signup |
| `POST` | `/api/invites/hr/team-signup` | Public (email check) | Active `/team-signup` flow (no token) |
| `GET` | `/api/invites/eb/active-heads` | **Public (no auth)** | **[Security Finding]** Exposes active Head IDs, names, depts, titles, gender |
| `POST` | `/api/invites/eb/admin-create` | `requireAuth` | Create 7-day email-locked invite or reusable link |
| `POST` | `/api/invites/eb/signup` | Public (invite/allowlist) | Claim EB account |

### 9.6 Departments (`/api/departments`) & EB (`/api/eb`)
- **Departments (24 routes)**:
  - `PATCH /:slug/registration`
  - `GET /records`, `POST /records` (**non-operational staff allowed!**), `PATCH /records/:id`, `DELETE /records/:id`
  - `GET /roster`
  - `GET /roles`, `POST /roles/positions`, `PATCH /roles/positions/:id`, `DELETE /roles/positions/:id`, `POST /roles/tasks`, `PATCH /roles/tasks/:id`
  - `GET /groups`, `POST /groups`, `DELETE /groups/:id`
  - `GET /shifts`, `POST /shifts`, `POST /shifts/:id/assign-group`, `POST /shifts/:id/duplicate`, `PATCH /shifts/assignments/:assignmentId` (**missing dept/role check!**), `DELETE /shifts/:id`
  - `GET /inquiries`, `PATCH /inquiries/:id`, `DELETE /inquiries/:id`
- **EB Operations (13 routes)**:
  - `GET /workspace`
  - `POST /tasks`, `PATCH /tasks/:id`, `POST /tasks/:id/comments` (**no dept guard!**)
  - `POST /stations`, `PATCH /stations/:id/checklists` (**no dept guard!**)
  - `POST /shifts`, `POST /swaps`, `PATCH /swaps/:id`
  - `POST /announcements`, `POST /announcements/:id/ack` (**no dept guard!**)
  - `POST /incidents` (**no dept guard!**), `PATCH /incidents/:id/resolve` (**no dept guard!**)

### 9.7 QR (`/api/qr`), Emails (`/api/emails`), CMS (`/api/cms`)
- **QR (7 routes)**: `GET /stream` (SSE), `GET /my-pass`, `GET /department-passes`, `GET /registry`, `POST /scan`, `POST /manual-correct`, `POST /reset-all` (`requireSuperAdmin`).
- **Emails (14 routes)**:
  - Pre-auth: `GET /gmail/callback`, **`POST /account-setup/complete` (CRITICAL UN-AUTH TAKEOVER)**
  - Auth + Admin/HR Head: `GET /decision-batches` (used by UI), `GET /simple-overview`, `POST /send-accepted`, `GET /dashboard`, `PUT /templates/:key`, `POST /hr-bulk/preview`, `POST /hr-bulk/send`, `POST /application-send`, `POST /mark-sent`, `POST /retry/:deliveryId`, `POST /gmail/start`, `POST /gmail/disconnect`.
- **CMS (24 routes)**:
  - `PUT /settings`
  - `GET/POST/DELETE /committees` (`/:id`)
  - `GET/POST/DELETE /sponsors` (`/:id`)
  - `GET /bundle`
  - `POST/DELETE /announcements` (`/:id`), `/faqs` (`/:id`), `/schedule-days` (`/:id`), `/schedule-sessions` (`/:id`), `/secretariat` (`/:id` — **column drift!**), `/documents` (`/:id`)
  - `POST /forms`, `GET /forms/:id/submissions`
  - `GET /notifications`, `PATCH /notifications/:id/read` (**missing `user_id` ownership check!**)

---

## 10. RBAC, 48-Key Permission Matrix & Security Findings Audit

### 10.1 All 48 Permission Keys (`ALL_PERMISSION_KEYS` in `src/shared/permissions.ts`)
- **Overview & Reports (4)**: `overview.view`, `analytics.view`, `analytics.export`, `reports.generate`
- **Applications & Review (9)**: `applications.view`, `applications.recommend`, `applications.review`, `applications.override`, `applications.spoof`, `applications.delete`, `applications.view_confidential`, `applications.chairs`, `applications.delegates`
- **Operations, Departments & Shifts (11)**: `departments.view`, `departments.manage_registration`, `departments.manage_records`, `roles.view`, `roles.manage`, `groups.manage`, `shifts.view`, `shifts.manage`, `eb.manage`, `eb.swaps_approve`, `eb.incidents_manage`
- **QR Pass & Attendance (6)**: `qr.my_pass`, `qr.view_department`, `qr.scan`, `qr.registry_view`, `qr.manual_correct`, `qr.reset_all`
- **Content & CMS (8)**: `cms.website_editor`, `cms.committees`, `cms.schedule`, `cms.secretariat`, `cms.announcements`, `cms.documents`, `cms.faq`, `cms.sponsors`
- **Communications & Forms (5)**: `emails.dashboard`, `emails.send_bulk`, `emails.templates`, `inquiries.manage`, `forms.manage`
- **Accounts, Governance & Testing (5)**: `accounts.view`, `accounts.manage_admins`, `accounts.manage_heads`, `permissions.manage`, `testing.impersonate_head`

**5 `SUPER_ADMIN_ONLY_KEYS`**: `accounts.manage_admins`, `accounts.manage_heads`, `roles.manage`, `permissions.manage`, `testing.impersonate_head`.

### 10.2 Ranked Security Findings (Fix Before Deploying on New MUN Website)
| Severity | Finding | Exact Location | Required Remediation |
|---|---|---|---|
| **CRITICAL** | Unauthenticated account takeover via `POST /api/emails/account-setup/complete` (no token, OTP, or rate limit; resets any non-`super_admin` password & activates account) | `src/server/routes/emails.ts:285-329` | Replace with OTP verification using `account_setup_codes` (10-min TTL, max attempts, rate limit) or signed `password_setup_tokens` via `/head-setup` |
| **HIGH** | Unauthenticated `POST /api/invites/hr/team-signup` allows claiming accepted applicant accounts using only email address | `src/server/routes/invites.ts:455` | Switch to tokenized `hr_signup_invites` (`/hr/claim`) or email verification OTP |
| **HIGH** | Missing department/role authorization guards on mutating endpoints | `departments.ts:1003` (`PATCH /shifts/assignments/:assignmentId`), `eb.ts:228,282,475,487,512`, `cms.ts:511` (`PATCH /notifications/:id/read`) | Verify `actor.role`, department scope, section scope, and `user_id` ownership server-side |
| **MEDIUM** | Publicly accessible `GET /api/invites/eb/active-heads` leaks active Head IDs, names, titles, depts, and gender sections | `src/server/routes/invites.ts:709-723` | Gate behind a valid reusable signup link token |
| **MEDIUM** | `POST /api/departments/records` allows `staff` in non-operational departments (`it`, `design`, `marketing`, `hr`, `dcc`, `logistics`, `ceremonies`, `pr`) to insert records while blocking operational staff | `src/server/routes/departments.ts:141-147` | Replace allow-list with explicit permission check (`departments.manage_records`) |
| **MEDIUM** | Ephemeral signing key fallback if `SESSION_SECRET` / `JWT_SECRET` unset | `src/server/services/crypto.ts:5-15` | Fail closed at startup in production when `SESSION_SECRET` is missing |
| **LOW** | Hardcoded production URLs & default email (`https://lismun.vercel.app`, `diavlo3444@gmail.com`) | `emails.ts:41`, `migrate.ts:18`, `seo.ts:1`, `SuperAdminSetupPage.tsx:17` | Move all URLs/emails to env vars / conference config |
| **LOW** | Missing rate limiting on login / setup / application endpoints (table `rate_limit_events` exists in schema `001`) | `auth.ts`, `emails.ts`, `public.ts` | Enforce DB-backed sliding-window rate limits using `rate_limit_events` |

---

## 11. Integration Blueprint for the New MUN Website

### 11.1 Strict Preservation Contract
1. **Do NOT** edit, replace, or restyle the New MUN Website's homepage, hero, navigation layout, typography, palette, or existing public content.
2. **Add only minimal entry hooks** (e.g., an "Apply" link to `/apply` and a subtle "Portal" / "Staff Login" link to `/portal` or footer link).
3. Mount all management pages under dedicated additive routes (`/setup`, `/portal`, `/login`, `/apply`, `/admin`, `/super-admin`, `/head`, `/eb`, `/staff`, `/pass`, `/scanner`, `/head-setup`, `/eb-signup`, `/team-signup`, `/account-setup`).
4. Mount all backend routes strictly under `/api/*` so they never collide with existing site routes.
5. Theme the portal components (`DashboardShell`, login screens, tables, modals) to match the New MUN Website's existing brand palette and typography rather than forcing LISMUN's dark navy/gold styling onto it.

### 11.2 Brand & Conference Adaptation Config Matrix
| Parameter | LISMUN Value (Replace) | Where It Lives |
|---|---|---|
| Conference Name & Acronym | `LISMUN` / `Leadership International School MUN` | Email templates, SEO, portal headers, pass codes (`LMQR-`, `LMP-`, `LM-`) |
| Production Base URL | `https://lismun.vercel.app` | `APP_URL` env var, `emails.ts:41`, `migrate.ts:18`, `seo.ts:1` |
| Session Cookie Name | `lismun_session` | `auth.ts:23`, `middleware/auth.ts:143` |
| Default Super Admin Email | `diavlo3444@gmail.com` | `SuperAdminSetupPage.tsx:17` + `PRIMARY_SUPER_ADMIN_EMAIL` env var |
| Dates, Windows & Fees | `2026-09-01`–`2027-04-30`, `150` / `200` | `DEFAULT_SETTINGS` in `src/server/db/migrate.ts` |
| Age Bounds (Team Tracks) | `14–25` (v2 UI) vs `12–35` (v3 draft) | `src/shared/intake.ts`, `PublicApplicationPage.tsx`, `trackCatalog.ts` |
| Legal Consent Version | `'2026-11-22'` | `src/shared/intake.ts`, `applications.legal_consent_version` |
| Departments & Gender Sections | 11 core depts; 3 sectioned (M/F) | `CORE_DEPARTMENTS` in `src/shared/permissions.ts` |
| Storage Draft Key | `lismun_application_draft_v2` / `v3` | `PublicApplicationPage.tsx`, `trackCatalog.ts` |

### 11.3 Recommended 8-Phase Integration Roadmap
1. **Phase 1 — Discovery & Database Setup**: Inspect New MUN Website repo stack, router, auth, and styling. Provision PostgreSQL, apply `/LISMUN_DATABASE_SCHEMA.sql` + the 2 additive drift fixes (`applications.emergency_contact_relationship`, `secretariat_members` columns), and verify RLS (`007_volunteer_medical_rls.sql`).
2. **Phase 2 — Core Auth, Sessions & Security Hardening**: Port `crypto.ts`, `middleware/auth.ts`, `auth.ts` (require `SESSION_SECRET` in prod, enforce rate limiting via `rate_limit_events`), `/setup` (remove hardcoded email), and `/portal` login pages. **Do NOT port unauthenticated `/account-setup/complete`** — use tokenized `/head-setup` or implement real OTP verification against `account_setup_codes`.
3. **Phase 3 — Super Admin & RBAC Foundation**: Port `shared/permissions.ts` (48 keys), `superAdmin.ts`, `AdminPortal.tsx` account management, `AccountManagementPanel.tsx`, EB Allowlist, Bulk CSV import, and Sign In As Test Mode (`X-Test-Session`).
4. **Phase 4 — Applications & Medical Isolation**: Choose **one** canonical intake wizard (recommend the cleaner 5-step `apply/*` components synced with the chosen age bounds). Port `public.ts` signed upload/download, `application_medical` RLS isolation, `applications.ts` Stage 1/2 review + override/spoof audit ledger.
5. **Phase 5 — Portals, Departments & EB Ops**: Fix the `EbPortal` Co-Head lockout bug, fix the `HeadPortal` double-rendered `<MyQrPassView />`, wire `OrgChartAndRolesView`, `GroupManagementView`, and `ShiftManagementView` where desired, and add the missing dept/role/ownership guards on `departments.ts`, `eb.ts`, and `cms.ts`.
6. **Phase 6 — QR Pass & Live Scanner**: Port `qrService.ts`, `qr.ts`, `ScannerAndPassPages.tsx`, and verify `Permissions-Policy: camera=(self)`.
7. **Phase 7 — Email Management & Inquiries**: Wire manual Gmail BCC (`decision-batches`) immediately; optionally connect Resend (`RESEND_API_KEY` + `EMAIL_FROM`) and/or Gmail OAuth2 (`GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GMAIL_TOKEN_ENCRYPTION_KEY`) using parameterized `APP_URL` signup links.
8. **Phase 8 — Optional CMS Modules & Final QA**: Connect only the CMS editors the New MUN Website actually needs (e.g., committees, sponsors, FAQs, custom forms) without overwriting its bespoke homepage.

### 11.4 Verification Test Cases (Pre-Launch Checklist)
1. **Bootstrap Lock**: Claim `/setup` with wrong email when `PRIMARY_SUPER_ADMIN_EMAIL` is set -> `403`; claim with correct email -> `201`; second claim -> `409`.
2. **Portal Enforcement**: Log in as `admin` on `/security-login` -> `403` + row inserted in `security_violation_logs`.
3. **Password Setup Safety**: Submit `{ email, password }` to account setup endpoint without valid token/OTP -> **must return `401`/`400`**.
4. **Volunteer Medical Isolation**: Volunteer Head calls `GET /api/applications` -> Volunteer Q14 is omitted/null; direct SQL `SELECT` on `application_medical` with `app.actor_role='department_head'` returns 0 rows for volunteers.
5. **Test Mode Containment**: Super Admin launches preview for Security Male Head; sending `X-Test-Session` to `POST /api/applications/:id/override` -> `403` (`requireSuperAdmin` blocks active preview); previewing a deactivated user -> `401` (never falls back to Super Admin).
6. **Co-Head Access**: Log in as `executive_board` with `eb_rank = 'co_head'` -> verify operational tabs are accessible (after fixing lockout bug).
7. **QR Atomic State**: Scan valid pass twice for `checkin` -> first returns `valid_checkin`, second returns `duplicate_recent`/`already_checked_in`; manual correct logs to `qr_correction_logs`; `reset-all` blocked for `admin` and allowed for `super_admin`.
8. **Duplicate Pending Application**: Submit same `(application_type, email)` twice while pending -> DB unique index rejects second submission with conflict.
9. **Cross-Department Guard**: Media Head attempts `PATCH /api/departments/shifts/assignments/:id` or `PATCH /api/eb/incidents/:id/resolve` belonging to Security -> **must return `403`**.
10. **Attachment Security**: Request download URL without signature or with wrong department scope -> `403`.
