# LISMUN Feature & Architecture Inventory

> Exhaustive audit checklist of every discovered feature, route, API endpoint, database object, permission key, and environment variable in the **LISMUN** repository.
>
> **Status Tags**:
> - `[Implemented]` — Present and wired end-to-end in source code.
> - `[Partial]` — Implemented with gaps, bugs, or missing sub-features.
> - `[Unreachable UI / Backend Only]` — Exists in backend or unrendered JSX/components, not reachable in active navigation.
> - `[Schema Drift]` — Mismatch between SQL migrations and runtime code.
> - `[Security Risk]` — Confirmed security flaw or missing authorization check; remediate before recreating.
> - `[Unverified/DB Required]` — Requires live PostgreSQL connection (`DATABASE_URL`) or external New MUN Website repo (neither available in this workspace).

---

## 1. Environment Variables & Configuration
- [ ] `APP_URL` — `[Unverified/DB Required]` Base URL for OAuth callbacks & links (`.env.example`)
- [ ] `DATABASE_URL` — `[Unverified/DB Required]` Neon/PostgreSQL connection string (absent in this environment)
- [ ] `EMAIL_FROM` — `[Unverified/DB Required]` Resend sender address
- [ ] `GMAIL_TOKEN_ENCRYPTION_KEY` — `[Unverified/DB Required]` AES-256-GCM key passphrase for Gmail refresh tokens
- [ ] `GOOGLE_CLIENT_ID` — `[Unverified/DB Required]` Google OAuth2 client ID
- [ ] `GOOGLE_CLIENT_SECRET` — `[Unverified/DB Required]` Google OAuth2 client secret
- [ ] `PRIMARY_SUPER_ADMIN_EMAIL` — `[Implemented]` Locks `/setup` claim & enforces `super_admin` effective role
- [ ] `RESEND_API_KEY` — `[Unverified/DB Required]` Resend API key
- [ ] `SESSION_SECRET` — `[Security Risk]` Falls back to undocumented `JWT_SECRET` or ephemeral random key per boot (`src/server/services/crypto.ts:5-15`)
- [ ] `JWT_SECRET` — `[Partial]` Undocumented fallback secret read in `src/server/services/crypto.ts:8` (missing from `.env.example`)
- [ ] `VITE_BING_SITE_VERIFICATION` — `[Implemented]` Bing meta verification tag
- [ ] `VITE_GOOGLE_SITE_VERIFICATION` — `[Implemented]` Google Search Console meta verification tag

## 2. Authentication, Sessions & Onboarding
- [x] `scrypt` password hashing with random salt + `timingSafeEqual` — `[Implemented]` (`crypto.ts:43-58`)
- [x] Opaque 32-byte DB-backed session tokens (SHA-256 hashed, 7d TTL) — `[Implemented]` (`auth.ts`, `sessions`)
- [x] Dual session transport: `lismun_session` `HttpOnly` cookie + `Authorization: Bearer` — `[Implemented]` (`middleware/auth.ts`)
- [x] Role-scoped login enforcement + `security_violation_logs` audit — `[Implemented]` (`auth.ts:166-272`)
- [x] Block `admin` from direct `/security-login` — `[Implemented]` (`auth.ts:223-224`)
- [x] First-run Super Admin bootstrap (`/setup` -> `POST /api/auth/claim-super-admin`) — `[Partial]` Hardcoded default email `'diavlo3444@gmail.com'` in `SuperAdminSetupPage.tsx:17`
- [x] One-time token password setup / reset (`/head-setup` -> `POST /api/auth/head-setup`) — `[Implemented]` (`password_setup_tokens`)
- [ ] Permanent `/account-setup` (`POST /api/emails/account-setup/complete`) — `[Security Risk]` **CRITICAL**: unauthenticated password reset/account activation for any non-`super_admin` account; no OTP, token, or rate limit
- [ ] 10-minute OTP setup code table (`account_setup_codes`) — `[Unreachable UI / Backend Only]` `[Schema Drift]` Created in migration `004`, never issued or verified
- [ ] Simplified 3-field `/team-signup` (`POST /api/invites/hr/team-signup`) — `[Security Risk]` No invite token; validates only accepted applicant email
- [ ] Tokenized HR invite creation & claim (`/api/invites/hr/create`, `/create-batch`, `/claim`) — `[Unreachable UI / Backend Only]`
- [x] EB invite: 7-day email-locked personal invite (`eb_invites`) — `[Implemented]`
- [x] EB invite: reusable link (`eb_signup_links`) — `[Implemented]`
- [x] EB invite: pre-approved allowlist with email aliases (`eb_signup_allowlist`) — `[Implemented]`
- [ ] Public active heads list (`GET /api/invites/eb/active-heads`) — `[Security Risk]` Unauthenticated exposure of active Head `user_id`, `full_name`, `department_slug`, `gender`, `division`, `title`
- [x] Super Admin "Sign In As" preview (`X-Test-Session` header, durable tickets & sessions) — `[Implemented]` (`002`, `003`, `middleware/auth.ts`)
- [ ] DB-backed rate limiting (`rate_limit_events`) — `[Unreachable UI / Backend Only]` Table exists in `001`; auth/setup/public endpoints do not enforce it

## 3. Frontend Routes (`src/client/AppRouter.tsx`)
- [x] `/` and `/preview` — `[Implemented]` Public conference homepage (preserve on New MUN Website!)
- [x] `/learn`, `/learn/` — `[Implemented]` `MunGuidePage.tsx`
- [x] `/setup` — `[Implemented]` `SuperAdminSetupPage.tsx`
- [x] `/apply` — `[Implemented]` `PublicApplicationPage.tsx` (2-stage v2 flow)
- [x] `/portal`, `/login` — `[Implemented]` `PortalLoginPages.tsx`
- [x] `/super-admin-login` — `[Implemented]`
- [x] `/admin-login` — `[Implemented]`
- [x] `/head-login` — `[Implemented]`
- [x] `/eb-login` — `[Implemented]`
- [x] `/security-login`, `/staff-login` — `[Implemented]`
- [x] `/team-signup`, `/signup` — `[Implemented]`
- [x] `/eb-signup` — `[Implemented]`
- [ ] `/account-setup` — `[Security Risk]` Calls unauthenticated `/api/emails/account-setup/complete`
- [x] `/head-setup` — `[Implemented]`
- [x] `/privacy`, `/terms` — `[Implemented]`
- [x] `/super-admin/*` — `[Implemented]` `AdminPortal.tsx` (14 nav items)
- [x] `/admin/*` — `[Implemented]` `AdminPortal.tsx` (11 nav items)
- [ ] `/head/*` — `[Partial]` `HeadPortal.tsx` exposes only `registrations`, `my_qr`, `scanner` (Security); hides 7 coded JSX views; double-renders `<MyQrPassView />` for Co-Heads (`L183` & `L557`)
- [ ] `/eb/*` — `[Partial]` `EbPortal.tsx` locks out `ebRank === 'co_head'` to `my_qr` only (`L188-189`)
- [x] `/pass` — `[Implemented]` `MyQrPassView`
- [x] `/scanner`, `/security`, `/scanner-desk` — `[Implemented]` `LiveQrScannerWorkspace`
- [ ] `/volunteer`, `/media`, `/press`, `/staff/*`, `/team-members` — `[Partial]` `StaffPortal.tsx` exposes only `my_qr` (+ `scanner` for Security)

## 4. Super Admin & Admin Portal Tabs (`src/portals/AdminPortal.tsx`)
- [x] `overview` — Overview & Statistics — `[Implemented]`
- [x] `applications` — Applications table, filters, CSV export, detail modal, decision actions — `[Implemented]`
- [x] `recommendations` — Head Recommendations queue — `[Implemented]`
- [x] `app_toggles` — Per-department & global track registration toggles — `[Implemented]`
- [x] `emails` — Email Management (`EmailsDashboardView`, manual Gmail BCC) — `[Implemented]`
- [x] `inquiries` — Inquiries Inbox (`InquiriesManagerView`) — `[Implemented]`
- [x] `scanner` — Live QR Scanner (`LiveQrScannerWorkspace`) — `[Implemented]`
- [x] `qr_registry` — QR Attendance Registry + manual correction + Super Admin reset — `[Implemented]`
- [x] `committees` — Committees & Registration Windows (`CommitteesManagerView`) — `[Implemented]`
- [x] `sponsors` — Sponsors (`SponsorsManagerView`) — `[Implemented]`
- [ ] `eb_signups` — EB Sign Ups / Account Setup (`super_admin` only) — `[Partial]` `[Security Risk]` Misleading OTP description vs unauthenticated backend endpoint
- [x] `accounts` — Accounts, Bulk CSV Import (<=100 rows), EB Allowlist, EB Invites, 48-key `AccountManagementPanel`, Security Violation Logs — `[Implemented]`
- [x] `test_mode` — Super IT Test Mode (`super_admin` only) — `[Implemented]`
- [x] `spoof_audit` — Spoof & Override Audit Logs (`super_admin` only) — `[Implemented]`
- [x] Super Admin Override modal — `[Implemented]` (`AdminPortal.tsx:1989-2046`)
- [x] Super Admin Stealth Attribution (`Spoof`) modal — `[Implemented]` (`AdminPortal.tsx:2049-2120`)
- [x] Permanent Delete Application dialog — `[Implemented]` (`AdminPortal.tsx:2122-2134`)
- [ ] Admin CMS Editors (Announcements, Schedule, Secretariat, Documents, FAQs, Custom Forms) — `[Unreachable UI / Backend Only]` State & bundle fetched in `AdminPortal.tsx`, no sidebar nav items rendered

## 5. Applications System & Intake Tracks
- [x] Track: `media` -> `media_press` — `[Implemented]`
- [x] Track: `press` -> `media_press` — `[Implemented]`
- [x] Track: `volunteers` -> `volunteers` — `[Implemented]`
- [x] Track: `security` -> `security` — `[Implemented]`
- [x] Track: `delegate` -> `dcc` — `[Implemented]`
- [x] Track: `chair` -> `dcc` — `[Implemented]`
- [x] Duplicate pending application prevention (`idx_applications_unique_pending_track_email`) — `[Implemented]`
- [x] International phone field (`CountryPhoneField.tsx`) — `[Implemented]`
- [ ] `applications.emergency_contact_relationship` — `[Schema Drift]` Used in code (`public.ts`, UI), **missing from all 7 migrations**
- [ ] 2-stage v2 wizard (`PublicApplicationPage.tsx`, ages 14–25) vs 5-step v3 wizard (`src/client/components/apply/*`, ages 12–35) — `[Partial]` v2 is mounted by `ApplySection.tsx`; v3 is unmounted
- [x] Volunteer Q14 medical data isolation (`application_medical` + RLS migration `007`) — `[Implemented]`
- [x] Signed attachment upload (`init-upload` -> raw `PUT /upload`) & download (`SecureAttachmentGallery`) — `[Implemented]`
- [x] Stage 1 Head Recommendation (`POST /:id/recommend`, `staffing_decisions`) — `[Implemented]`
- [x] Stage 2 Admin Decision (`PATCH /:id/decision`) — `[Implemented]`

## 6. Departments (11 Seeded + 2 Sub-Scopes)
- [x] `media_press` (sectioned M/F, public intake; sub-scopes `media`, `press`) — `[Implemented]`
- [x] `security` (sectioned M/F, public intake, QR scanner) — `[Implemented]`
- [x] `volunteers` (sectioned M/F, public intake) — `[Implemented]`
- [x] `hr` — `[Implemented]` (special module: `hr`)
- [x] `pr` — `[Implemented]` (special module: `pr`)
- [x] `dcc` — `[Implemented]` (special module: `dcc`)
- [x] `design` — `[Implemented]` (special module: `workspace`)
- [x] `marketing` — `[Implemented]` (special module: `workspace`)
- [x] `logistics` — `[Implemented]` (special module: `workspace`)
- [x] `it` — `[Implemented]` (special module: `workspace`)
- [x] `ceremonies` — `[Implemented]` (special module: `workspace`)
- [x] Multiple active Heads per department & gender section (`006_allow_multiple_section_heads.sql`) — `[Implemented]`

## 7. Operational Modules
- [ ] Org Chart / Positions & Task Logs (`OrgChartAndRolesView`) — `[Unreachable UI / Backend Only]` Backend ready (`departments.ts`), not mounted in `HeadPortal`
- [ ] Custom Team Groups (`GroupManagementView`) — `[Unreachable UI / Backend Only]` Backend ready (`departments.ts`), not mounted in `HeadPortal`
- [ ] Modern Staff Shifts with overlap detection (`ShiftManagementView`) — `[Unreachable UI / Backend Only]` Backend ready (`departments.ts`), not mounted in `HeadPortal`
- [ ] Department Workspace Records (`DepartmentWorkspaceView`) — `[Unreachable UI / Backend Only]` Backend ready (`departments.ts`), not mounted in `HeadPortal` / `StaffPortal`
- [ ] `NotificationsCenterView` — `[Unreachable UI / Backend Only]` Component exists in `OperationalHubComponents.tsx:1582`, unwired
- [x] EB Stations, SOPs & Checklists (`EbPortal.tsx`) — `[Partial]` Hidden from `co_head`; `PATCH /stations/:id/checklists` lacks dept guard
- [x] EB Shifts & Peer Swaps (`EbPortal.tsx`) — `[Partial]` Hidden from `co_head`
- [x] EB Tasks & Comments (`EbPortal.tsx`) — `[Partial]` Hidden from `co_head`; `POST /tasks/:id/comments` lacks dept guard
- [x] EB Announcements & Read-Receipt Acks (`EbPortal.tsx`) — `[Partial]` Hidden from `co_head`; `POST /announcements/:id/ack` lacks dept guard
- [x] EB Event-Day Incidents (`EbPortal.tsx`) — `[Partial]` Hidden from `co_head`; `POST /incidents` & `PATCH /incidents/:id/resolve` lack dept guard
- [x] QR Pass auto-provisioning & personal pass view (`qr_passes`, `/pass`) — `[Implemented]`
- [x] Live QR Camera Scanner + atomic check-in/out + duplicate detection (`qr_scans`) — `[Implemented]`
- [x] SSE real-time sync (`GET /api/qr/stream`) + `BroadcastChannel` — `[Implemented]`
- [x] Manual QR correction logs (`qr_correction_logs`) & Super Admin reset (`qr_attendance_resets`) — `[Implemented]`
- [ ] Legacy `qr_checkins` table — `[Unreachable UI / Backend Only]` Exists in `001`, superseded by `qr_passes`/`qr_scans`
- [x] Manual Gmail web BCC email composer (`decision-batches`, max URL 1850 / max BCC 80) — `[Implemented]`
- [ ] Resend 1:1 & bulk email routes (`send-accepted`, `hr-bulk/preview`, `hr-bulk/send`, `application-send`, `retry`) — `[Unreachable UI / Backend Only]` Not wired in `EmailsDashboardView.tsx`
- [ ] Gmail OAuth2 connect / callback / disconnect (`gmail_oauth_states`, `gmail_oauth_credentials`) — `[Unreachable UI / Backend Only]` Not wired in `EmailsDashboardView.tsx`
- [ ] Manual email confirmation tracking (`POST /mark-sent`, `email_manual_confirmations`) — `[Unreachable UI / Backend Only]`
- [ ] Hardcoded `https://lismun.vercel.app/team-signup` in `emails.ts:41` & `migrate.ts:18` — `[Partial]` Must parameterize for New MUN Website

## 8. Backend API Endpoints (All 10 Routers + System)
### System (`src/server/app.ts`)
- [x] `GET /api/health` — `[Implemented]`
- [x] `GET /api/system/status` — `[Implemented]`
### Auth (`src/server/routes/auth.ts`) — 5 routes
- [x] `GET /api/auth/session` — `[Implemented]`
- [x] `POST /api/auth/claim-super-admin` — `[Implemented]`
- [x] `POST /api/auth/login` — `[Implemented]`
- [x] `POST /api/auth/logout` — `[Implemented]`
- [x] `POST /api/auth/head-setup` — `[Implemented]`
### Public (`src/server/routes/public.ts`) — 9 routes
- [x] `GET /api/public/overview` — `[Implemented]`
- [x] `POST /api/public/files/init-upload` — `[Implemented]`
- [x] `PUT /api/public/files/upload` — `[Implemented]`
- [x] `GET /api/public/files/download` — `[Implemented]`
- [x] `POST /api/public/applications/team` — `[Schema Drift]` Inserts `emergency_contact_relationship`
- [x] `POST /api/public/applications/delegate` — `[Implemented]`
- [x] `POST /api/public/applications/chair` — `[Schema Drift]` Inserts `emergency_contact_relationship`
- [x] `POST /api/public/inquiries` — `[Implemented]`
- [x] `POST /api/public/forms/:slug/submit` — `[Unreachable UI / Backend Only]`
### Applications (`src/server/routes/applications.ts`) — 10 routes
- [x] `GET /api/applications` — `[Implemented]`
- [x] `POST /api/applications/:id/recommend` — `[Implemented]`
- [x] `GET /api/applications/:id/attachment` — `[Implemented]`
- [x] `POST /api/applications/:id/sign-attachment` — `[Implemented]`
- [x] `PATCH /api/applications/:id/decision` — `[Implemented]`
- [x] `POST /api/applications/:id/override` — `[Implemented]`
- [x] `GET /api/applications/spoof/admins` — `[Implemented]`
- [x] `GET /api/applications/spoof/audit` — `[Implemented]`
- [x] `POST /api/applications/:id/spoof` — `[Implemented]`
- [x] `DELETE /api/applications/:id` — `[Implemented]`
### Super Admin (`src/server/routes/superAdmin.ts`) — 12 routes
- [x] `GET /api/super-admin/accounts` — `[Implemented]`
- [x] `POST /api/super-admin/bulk` — `[Partial]` Code comment on L152 wrongly says `/accounts/bulk`
- [x] `POST /api/super-admin/accounts` — `[Implemented]`
- [x] `PATCH /api/super-admin/accounts/:userId` — `[Implemented]`
- [x] `POST /api/super-admin/accounts/:userId/reset-password` — `[Implemented]`
- [x] `DELETE /api/super-admin/accounts/:userId` — `[Implemented]`
- [x] `POST /api/super-admin/eb-allowlist` — `[Implemented]`
- [x] `DELETE /api/super-admin/eb-allowlist/:memberKey` — `[Implemented]`
- [x] `POST /api/super-admin/test-mode/launch` — `[Implemented]`
- [x] `POST /api/super-admin/test-mode/consume` — `[Implemented]`
- [x] `POST /api/super-admin/test-mode/terminate` — `[Implemented]`
- [x] `GET /api/super-admin/test-mode/audit` — `[Implemented]`
### Invites (`src/server/routes/invites.ts`) — 7 routes
- [ ] `POST /api/invites/hr/create` — `[Unreachable UI / Backend Only]`
- [ ] `POST /api/invites/hr/create-batch` — `[Unreachable UI / Backend Only]`
- [ ] `POST /api/invites/hr/claim` — `[Unreachable UI / Backend Only]`
- [ ] `POST /api/invites/hr/team-signup` — `[Security Risk]`
- [ ] `GET /api/invites/eb/active-heads` — `[Security Risk]`
- [x] `POST /api/invites/eb/admin-create` — `[Implemented]`
- [x] `POST /api/invites/eb/signup` — `[Implemented]`
### Departments (`src/server/routes/departments.ts`) — 24 routes
- [x] `PATCH /api/departments/:slug/registration` — `[Implemented]`
- [x] `GET /api/departments/records` — `[Implemented]`
- [ ] `POST /api/departments/records` — `[Security Risk]` Allows non-operational `staff` to insert records
- [x] `PATCH /api/departments/records/:id` — `[Implemented]`
- [x] `DELETE /api/departments/records/:id` — `[Implemented]`
- [x] `GET /api/departments/roster` — `[Unreachable UI / Backend Only]`
- [x] `GET /api/departments/roles` — `[Unreachable UI / Backend Only]`
- [x] `POST /api/departments/roles/positions` — `[Unreachable UI / Backend Only]`
- [x] `PATCH /api/departments/roles/positions/:id` — `[Unreachable UI / Backend Only]`
- [x] `DELETE /api/departments/roles/positions/:id` — `[Unreachable UI / Backend Only]`
- [x] `POST /api/departments/roles/tasks` — `[Unreachable UI / Backend Only]`
- [x] `PATCH /api/departments/roles/tasks/:id` — `[Unreachable UI / Backend Only]`
- [x] `GET /api/departments/groups` — `[Unreachable UI / Backend Only]`
- [x] `POST /api/departments/groups` — `[Unreachable UI / Backend Only]`
- [x] `DELETE /api/departments/groups/:id` — `[Unreachable UI / Backend Only]`
- [x] `GET /api/departments/shifts` — `[Unreachable UI / Backend Only]`
- [x] `POST /api/departments/shifts` — `[Unreachable UI / Backend Only]`
- [x] `POST /api/departments/shifts/:id/assign-group` — `[Unreachable UI / Backend Only]`
- [x] `POST /api/departments/shifts/:id/duplicate` — `[Unreachable UI / Backend Only]`
- [ ] `PATCH /api/departments/shifts/assignments/:assignmentId` — `[Security Risk]` Missing dept/section/role guard
- [x] `DELETE /api/departments/shifts/:id` — `[Unreachable UI / Backend Only]`
- [x] `GET /api/departments/inquiries` — `[Implemented]`
- [x] `PATCH /api/departments/inquiries/:id` — `[Implemented]`
- [x] `DELETE /api/departments/inquiries/:id` — `[Implemented]`
### EB Operations (`src/server/routes/eb.ts`) — 13 routes
- [x] `GET /api/eb/workspace` — `[Implemented]`
- [x] `POST /api/eb/tasks` — `[Implemented]`
- [x] `PATCH /api/eb/tasks/:id` — `[Implemented]`
- [ ] `POST /api/eb/tasks/:id/comments` — `[Security Risk]` Missing dept/role guard
- [x] `POST /api/eb/stations` — `[Implemented]`
- [ ] `PATCH /api/eb/stations/:id/checklists` — `[Security Risk]` Missing dept/role guard
- [x] `POST /api/eb/shifts` — `[Implemented]`
- [x] `POST /api/eb/swaps` — `[Implemented]`
- [x] `PATCH /api/eb/swaps/:id` — `[Implemented]`
- [x] `POST /api/eb/announcements` — `[Implemented]`
- [ ] `POST /api/eb/announcements/:id/ack` — `[Security Risk]` Missing dept/role guard
- [ ] `POST /api/eb/incidents` — `[Security Risk]` Missing dept/role guard
- [ ] `PATCH /api/eb/incidents/:id/resolve` — `[Security Risk]` Missing dept/role guard
### QR (`src/server/routes/qr.ts`) — 7 routes
- [x] `GET /api/qr/stream` — `[Implemented]`
- [x] `GET /api/qr/my-pass` — `[Implemented]`
- [x] `GET /api/qr/department-passes` — `[Implemented]`
- [x] `GET /api/qr/registry` — `[Implemented]`
- [x] `POST /api/qr/scan` — `[Implemented]`
- [x] `POST /api/qr/manual-correct` — `[Implemented]`
- [x] `POST /api/qr/reset-all` — `[Implemented]` (`requireSuperAdmin`)
### Emails (`src/server/routes/emails.ts`) — 14 routes
- [ ] `GET /api/emails/gmail/callback` — `[Unreachable UI / Backend Only]`
- [ ] `POST /api/emails/account-setup/complete` — `[Security Risk]` **CRITICAL**
- [x] `GET /api/emails/decision-batches` — `[Implemented]` (active UI)
- [ ] `GET /api/emails/simple-overview` — `[Unreachable UI / Backend Only]`
- [ ] `POST /api/emails/send-accepted` — `[Unreachable UI / Backend Only]`
- [ ] `GET /api/emails/dashboard` — `[Unreachable UI / Backend Only]`
- [ ] `PUT /api/emails/templates/:key` — `[Unreachable UI / Backend Only]`
- [ ] `POST /api/emails/hr-bulk/preview` — `[Unreachable UI / Backend Only]`
- [ ] `POST /api/emails/hr-bulk/send` — `[Unreachable UI / Backend Only]`
- [ ] `POST /api/emails/application-send` — `[Unreachable UI / Backend Only]`
- [ ] `POST /api/emails/mark-sent` — `[Unreachable UI / Backend Only]`
- [ ] `POST /api/emails/retry/:deliveryId` — `[Unreachable UI / Backend Only]`
- [ ] `POST /api/emails/gmail/start` — `[Unreachable UI / Backend Only]`
- [ ] `POST /api/emails/gmail/disconnect` — `[Unreachable UI / Backend Only]`
### CMS (`src/server/routes/cms.ts`) — 24 routes
- [x] `PUT /api/cms/settings` — `[Implemented]`
- [x] `GET /api/cms/committees`, `POST /api/cms/committees`, `DELETE /api/cms/committees/:id` — `[Implemented]`
- [x] `GET /api/cms/sponsors`, `POST /api/cms/sponsors`, `DELETE /api/cms/sponsors/:id` — `[Implemented]`
- [ ] `GET /api/cms/bundle` — `[Partial]` Fetched in `AdminPortal.tsx`, most tabs unrendered
- [ ] `POST /api/cms/announcements`, `DELETE /api/cms/announcements/:id` — `[Unreachable UI / Backend Only]`
- [ ] `POST /api/cms/faqs`, `DELETE /api/cms/faqs/:id` — `[Unreachable UI / Backend Only]`
- [ ] `POST /api/cms/forms`, `GET /api/cms/forms/:id/submissions` — `[Unreachable UI / Backend Only]`
- [ ] `POST /api/cms/schedule-days`, `DELETE /api/cms/schedule-days/:id` — `[Unreachable UI / Backend Only]`
- [ ] `POST /api/cms/schedule-sessions`, `DELETE /api/cms/schedule-sessions/:id` — `[Unreachable UI / Backend Only]`
- [ ] `POST /api/cms/secretariat` — `[Schema Drift]` `[Unreachable UI / Backend Only]` Column mismatch with `001_lismun_core_schema.sql`
- [ ] `DELETE /api/cms/secretariat/:id` — `[Unreachable UI / Backend Only]`
- [ ] `POST /api/cms/documents`, `DELETE /api/cms/documents/:id` — `[Unreachable UI / Backend Only]`
- [ ] `GET /api/cms/notifications` — `[Unreachable UI / Backend Only]`
- [ ] `PATCH /api/cms/notifications/:id/read` — `[Security Risk]` Missing `user_id` ownership check

## 9. Database Migrations (7) & Tables (62)
### Migrations
- [x] `001_lismun_core_schema.sql` (59 tables, 6 indexes, `ALTER TABLE applications`)
- [x] `002_test_mode_launch_tickets.sql` (1 table, 2 indexes)
- [x] `003_test_mode_sessions.sql` (1 table, 3 indexes, `ALTER TABLE test_mode_launch_tickets`)
- [x] `004_account_setup_codes.sql` (1 table, 2 indexes — unused at runtime)
- [x] `005_account_setup_tracking.sql` (`ALTER TABLE users ADD COLUMN setup_completed_at`)
- [x] `006_allow_multiple_section_heads.sql` (`DROP INDEX IF EXISTS idx_profiles_unique_active_section_head`)
- [x] `007_volunteer_medical_rls.sql` (RLS enabled + 2 policies on `public.application_medical`)

### All 62 Tables (status: `[Unverified/DB Required]` at runtime; schema verified in SQL files)
- **System / Auth (6)**: `schema_migrations`, `departments`, `users`, `profiles`, `sessions`, `password_setup_tokens`
- **Applications / Intake (6)**: `applications` (`[Schema Drift]`), `application_medical` (RLS), `staffing_decisions`, `application_decision_overrides`, `application_files`, `inquiries`
- **Invites / Onboarding (6)**: `hr_signup_invites`, `hr_signup_invite_tokens`, `eb_invites`, `eb_signup_links`, `eb_signup_allowlist`, `account_setup_codes` (unused)
- **Department Ops (8)**: `department_records`, `department_positions`, `department_tasks`, `department_task_logs`, `team_groups`, `team_group_members`, `shifts`, `shift_assignments`
- **EB Ops (9)**: `eb_stations`, `eb_shifts`, `eb_shift_assignments`, `eb_shift_swaps`, `eb_tasks`, `eb_task_comments`, `eb_announcements`, `eb_announcement_acks`, `eb_incidents`
- **QR & Attendance (5)**: `qr_passes`, `qr_scans`, `qr_correction_logs`, `qr_attendance_resets`, `qr_checkins` (legacy)
- **Email & OAuth (5)**: `email_templates`, `email_deliveries`, `email_manual_confirmations`, `gmail_oauth_states`, `gmail_oauth_credentials`
- **CMS, Forms & Notifications (12)**: `settings`, `committees`, `schedule_days`, `schedule_sessions`, `secretariat_members` (`[Schema Drift]`), `announcements`, `documents`, `faqs`, `sponsors`, `custom_forms`, `custom_form_submissions`, `notifications`
- **Security, Test Mode & Rate Limit (5)**: `security_violation_logs`, `test_mode_audit_logs`, `rate_limit_events` (unused), `test_mode_launch_tickets`, `test_mode_sessions`

## 10. All 48 Permission Keys (`ALL_PERMISSION_KEYS`)
- **Overview & Reports (4)**: `overview.view`, `analytics.view`, `analytics.export`, `reports.generate`
- **Applications & Review (9)**: `applications.view`, `applications.recommend`, `applications.review`, `applications.override`, `applications.spoof`, `applications.delete`, `applications.view_confidential`, `applications.chairs`, `applications.delegates`
- **Operations, Departments & Shifts (11)**: `departments.view`, `departments.manage_registration`, `departments.manage_records`, `roles.view`, `roles.manage`, `groups.manage`, `shifts.view`, `shifts.manage`, `eb.manage`, `eb.swaps_approve`, `eb.incidents_manage`
- **QR Pass & Attendance (6)**: `qr.my_pass`, `qr.view_department`, `qr.scan`, `qr.registry_view`, `qr.manual_correct`, `qr.reset_all`
- **Content & CMS (8)**: `cms.website_editor`, `cms.committees`, `cms.schedule`, `cms.secretariat`, `cms.announcements`, `cms.documents`, `cms.faq`, `cms.sponsors`
- **Communications & Forms (5)**: `emails.dashboard`, `emails.send_bulk`, `emails.templates`, `inquiries.manage`, `forms.manage`
- **Accounts, Governance & Testing (5 — all `SUPER_ADMIN_ONLY_KEYS` except `accounts.view`, plus `roles.manage`)**: `accounts.view`, `accounts.manage_admins`, `accounts.manage_heads`, `permissions.manage`, `testing.impersonate_head`

> Exact `SUPER_ADMIN_ONLY_KEYS` set (5): `accounts.manage_admins`, `accounts.manage_heads`, `roles.manage`, `permissions.manage`, `testing.impersonate_head`.

## 11. External Target Status
- [ ] **New MUN Website codebase** — `[Unverified/DB Required]` Not present in this workspace. Must be inspected separately before implementing Phases 1–8.
