-- =============================================================================
-- LISMUN — Consolidated PostgreSQL Database Schema & Seed Reference
-- =============================================================================
-- Source of Truth:
--   Extracted verbatim from:
--     1. src/server/db/migrations/001_lismun_core_schema.sql
--     2. src/server/db/migrations/002_test_mode_launch_tickets.sql
--     3. src/server/db/migrations/003_test_mode_sessions.sql
--     4. src/server/db/migrations/004_account_setup_codes.sql
--     5. src/server/db/migrations/005_account_setup_tracking.sql
--     6. src/server/db/migrations/006_allow_multiple_section_heads.sql
--     7. src/server/db/migrations/007_volunteer_medical_rls.sql
--     8. src/server/db/migrate.ts (seed defaults)
--
-- Summary:
--   - Migrations: 7 SQL files (executed in lexicographical order)
--   - Tables:     62 tables (59 in 001 + 1 in 002 + 1 in 003 + 1 in 004)
--   - Indexes:    13 explicit indexes (plus PK and UNIQUE constraints)
--   - RLS:        Enabled on public.application_medical with 2 policies (007)
--   - Dialect:    PostgreSQL (Neon-compatible; requires pgcrypto extension)
--   - Secrets:    NONE (no credentials, tokens, or passwords included)
--
-- CRITICAL — VERIFIED SCHEMA DRIFT (MUST FIX WHEN RECREATING IN NEW WEBSITE):
--   1. applications.emergency_contact_relationship
--      - Referenced in src/server/routes/public.ts (L511, L515, L780),
--        src/shared/types.ts, src/shared/intake.ts, PublicApplicationPage.tsx,
--        AdminPortal.tsx, and HeadPortal.tsx.
--      - MISSING from all 7 migration files (001–007).
--      - An additive migration (commented out at the bottom of this file) is
--        required on fresh databases or POST /api/public/applications/team and
--        POST /api/public/applications/chair will fail with undefined_column.
--
--   2. secretariat_members column mismatch
--      - DDL (001_lismun_core_schema.sql:719) defines:
--          (id, full_name, role_title, division, bio, sort_order, published)
--      - Runtime INSERT (src/server/routes/cms.ts:426) writes:
--          (full_name, title, department, bio, photo_url, sort_order, published)
--      - Align either the table DDL or cms.ts before enabling Secretariat CMS.
--
--   3. account_setup_codes table (004) is currently unused at runtime
--      - Migration 004 creates account_setup_codes for 10-minute OTP codes,
--        but POST /api/emails/account-setup/complete does NOT issue or verify
--        codes (CRITICAL SECURITY VULNERABILITY — see reference doc).
-- =============================================================================


-- =============================================================================
-- MIGRATION 001: src/server/db/migrations/001_lismun_core_schema.sql
-- =============================================================================

-- LIS MUN Synthesized Conference Management Infrastructure Schema
-- Neon PostgreSQL authoritative DDL unifying WEST MUN & WILLOW MUN

CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE IF NOT EXISTS schema_migrations (
  version TEXT PRIMARY KEY,
  applied_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 1. Departments
CREATE TABLE IF NOT EXISTS departments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  is_sectioned BOOLEAN NOT NULL DEFAULT false,
  has_public_intake BOOLEAN NOT NULL DEFAULT false,
  registration_open BOOLEAN NOT NULL DEFAULT true,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 2. Users & Server-Verified Sessions
CREATE TABLE IF NOT EXISTS users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email TEXT UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  full_name TEXT NOT NULL,
  banned_until TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS profiles (
  user_id UUID PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  email TEXT UNIQUE NOT NULL,
  full_name TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('super_admin', 'admin', 'department_head', 'executive_board', 'staff')),
  department_id UUID REFERENCES departments(id) ON DELETE SET NULL,
  department_slug TEXT,
  title TEXT NOT NULL DEFAULT '',
  division TEXT CHECK (division IN ('male', 'female') OR division IS NULL),
  gender TEXT CHECK (gender IN ('male', 'female') OR gender IS NULL),
  phone TEXT,
  is_active BOOLEAN NOT NULL DEFAULT true,
  eb_rank TEXT CHECK (eb_rank IN ('head', 'co_head', 'member', 'designer', 'marketing') OR eb_rank IS NULL),
  eb_permissions JSONB NOT NULL DEFAULT '{}'::jsonb,
  permissions JSONB NOT NULL DEFAULT '{}'::jsonb,
  reporting_head_id UUID REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Multiple active Department Heads per department and gender section are allowed.

CREATE TABLE IF NOT EXISTS sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token_hash TEXT UNIQUE NOT NULL,
  portal TEXT NOT NULL DEFAULT 'portal',
  expires_at TIMESTAMPTZ NOT NULL,
  revoked_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS password_setup_tokens (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token_hash TEXT UNIQUE NOT NULL,
  purpose TEXT NOT NULL CHECK (purpose IN ('head_setup', 'password_reset')),
  expires_at TIMESTAMPTZ NOT NULL,
  used_at TIMESTAMPTZ,
  created_by UUID REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 3. Public Applications & Confidential Medical Isolation
CREATE TABLE IF NOT EXISTS applications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  application_code TEXT UNIQUE NOT NULL,
  application_type TEXT NOT NULL CHECK (application_type IN ('media', 'press', 'volunteers', 'security', 'delegate', 'chair')),
  department_id UUID REFERENCES departments(id) ON DELETE SET NULL,
  department_slug TEXT NOT NULL,
  applicant_name TEXT NOT NULL,
  email TEXT NOT NULL,
  phone TEXT,
  emergency_phone TEXT,
  gender TEXT CHECK (gender IN ('male', 'female') OR gender IS NULL),
  institution TEXT,
  grade_or_year TEXT,
  birth_date DATE,
  age INT,
  position TEXT,
  delegation_type TEXT CHECK (delegation_type IN ('single_delegate', 'school_delegation') OR delegation_type IS NULL),
  delegation_size INT,
  tier TEXT CHECK (tier IN ('early_bird', 'regular') OR tier IS NULL),
  fee_amount NUMERIC(10, 2),
  payment_status TEXT CHECK (payment_status IN ('unpaid', 'paid', 'waived') OR payment_status IS NULL) DEFAULT 'unpaid',
  experience TEXT,
  statement TEXT,
  answers JSONB NOT NULL DEFAULT '{}'::jsonb,
  attachments JSONB NOT NULL DEFAULT '[]'::jsonb,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'received', 'under_review', 'accepted', 'waitlisted', 'rejected', 'withdrawn')),
  head_recommendation TEXT CHECK (head_recommendation IN ('recommend_accept', 'recommend_reject') OR head_recommendation IS NULL),
  head_notes TEXT,
  recommended_by UUID REFERENCES users(id) ON DELETE SET NULL,
  recommended_by_name TEXT,
  recommended_at TIMESTAMPTZ,
  decision_by UUID REFERENCES users(id) ON DELETE SET NULL,
  decision_by_name TEXT,
  decision_at TIMESTAMPTZ,
  admin_decision_notes TEXT,
  review_notes TEXT,
  privacy_policy_accepted BOOLEAN NOT NULL DEFAULT false,
  terms_accepted BOOLEAN NOT NULL DEFAULT false,
  legal_consent_version TEXT NOT NULL DEFAULT '2026-11-22',
  consent_accepted_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE applications ADD COLUMN IF NOT EXISTS birth_date DATE;

CREATE UNIQUE INDEX IF NOT EXISTS idx_applications_unique_pending_track_email
  ON applications (lower(application_type), lower(email))
  WHERE status IN ('pending', 'received', 'under_review');

CREATE TABLE IF NOT EXISTS application_medical (
  application_id UUID PRIMARY KEY REFERENCES applications(id) ON DELETE CASCADE,
  medical_has_conditions BOOLEAN NOT NULL DEFAULT false,
  medical_details TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS staffing_decisions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  registration_id UUID NOT NULL REFERENCES applications(id) ON DELETE CASCADE,
  department TEXT NOT NULL,
  section TEXT CHECK (section IN ('male', 'female') OR section IS NULL),
  role_title TEXT,
  head_decision TEXT,
  head_notes TEXT,
  head_user_id UUID REFERENCES users(id) ON DELETE SET NULL,
  head_submitted_at TIMESTAMPTZ,
  admin_decision TEXT,
  admin_notes TEXT,
  admin_reviewed_by UUID REFERENCES users(id) ON DELETE SET NULL,
  admin_reviewed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS application_decision_overrides (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  application_id UUID NOT NULL REFERENCES applications(id) ON DELETE CASCADE,
  previous_status TEXT NOT NULL,
  new_status TEXT NOT NULL,
  reason TEXT NOT NULL,
  actor_user_id UUID REFERENCES users(id) ON DELETE SET NULL,
  actor_name TEXT NOT NULL,
  is_spoof BOOLEAN NOT NULL DEFAULT false,
  previous_decision_by UUID REFERENCES users(id) ON DELETE SET NULL,
  previous_decision_by_name TEXT,
  spoofed_decision_by UUID REFERENCES users(id) ON DELETE SET NULL,
  spoofed_decision_by_name TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS application_files (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  storage_key TEXT UNIQUE NOT NULL,
  bucket TEXT NOT NULL DEFAULT 'application-files',
  application_type TEXT NOT NULL,
  file_name TEXT NOT NULL,
  mime_type TEXT NOT NULL,
  size_bytes INT NOT NULL,
  content BYTEA NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS inquiries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  full_name TEXT NOT NULL,
  email TEXT NOT NULL,
  subject TEXT NOT NULL DEFAULT 'General Inquiry',
  message TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'new' CHECK (status IN ('new', 'read', 'resolved', 'archived')),
  admin_notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 4. Invites & Account Onboarding
CREATE TABLE IF NOT EXISTS hr_signup_invites (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  application_id UUID UNIQUE NOT NULL REFERENCES applications(id) ON DELETE CASCADE,
  email TEXT NOT NULL,
  department_slug TEXT NOT NULL,
  section TEXT CHECK (section IN ('male', 'female') OR section IS NULL),
  token_hash TEXT UNIQUE NOT NULL,
  token_value TEXT,
  issued_by UUID REFERENCES users(id) ON DELETE SET NULL,
  expires_at TIMESTAMPTZ NOT NULL DEFAULT '9999-12-31T23:59:59.999Z',
  claim_id UUID,
  claim_started_at TIMESTAMPTZ,
  claimed_at TIMESTAMPTZ,
  claimed_user_id UUID REFERENCES users(id) ON DELETE SET NULL,
  revoked_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS hr_signup_invite_tokens (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  invite_id UUID NOT NULL REFERENCES hr_signup_invites(id) ON DELETE CASCADE,
  token_hash TEXT UNIQUE NOT NULL,
  token_value TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS eb_invites (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email TEXT NOT NULL,
  department TEXT NOT NULL,
  section TEXT CHECK (section IN ('male', 'female') OR section IS NULL),
  eb_role TEXT NOT NULL,
  token_hash TEXT UNIQUE NOT NULL,
  expires_at TIMESTAMPTZ NOT NULL,
  created_by UUID REFERENCES users(id) ON DELETE SET NULL,
  claimed_at TIMESTAMPTZ,
  claim_id UUID,
  redeemed_at TIMESTAMPTZ,
  revoked_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS eb_signup_links (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  token_hash TEXT UNIQUE NOT NULL,
  active BOOLEAN NOT NULL DEFAULT true,
  created_by UUID REFERENCES users(id) ON DELETE SET NULL,
  expires_at TIMESTAMPTZ NOT NULL DEFAULT '9999-12-31T23:59:59.999Z',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS eb_signup_allowlist (
  member_key TEXT PRIMARY KEY,
  email TEXT UNIQUE NOT NULL,
  email_aliases TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  full_name TEXT NOT NULL,
  department_id UUID REFERENCES departments(id) ON DELETE SET NULL,
  eb_rank TEXT NOT NULL DEFAULT 'member',
  eb_permissions JSONB NOT NULL DEFAULT '{}'::jsonb,
  permissions JSONB NOT NULL DEFAULT '{}'::jsonb,
  gender TEXT CHECK (gender IN ('male', 'female') OR gender IS NULL),
  invite_token_hash TEXT,
  claim_started_at TIMESTAMPTZ,
  claimed_at TIMESTAMPTZ,
  claimed_user_id UUID REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 5. Department Workspaces, Org Chart, Custom Groups & Modern Shifts
CREATE TABLE IF NOT EXISTS department_records (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  department TEXT NOT NULL,
  section TEXT CHECK (section IN ('male', 'female') OR section IS NULL),
  category TEXT NOT NULL DEFAULT 'task',
  title TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'open',
  priority TEXT NOT NULL DEFAULT 'medium',
  data JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_by UUID REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS department_positions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  department TEXT NOT NULL,
  section TEXT CHECK (section IN ('male', 'female') OR section IS NULL),
  title TEXT NOT NULL,
  parent_position_id UUID REFERENCES department_positions(id) ON DELETE SET NULL,
  member_user_id UUID REFERENCES users(id) ON DELETE SET NULL,
  member_application_id UUID REFERENCES applications(id) ON DELETE SET NULL,
  member_name TEXT,
  member_email TEXT,
  notes TEXT,
  created_by UUID REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS department_tasks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  department TEXT NOT NULL,
  section TEXT CHECK (section IN ('male', 'female') OR section IS NULL),
  position_id UUID REFERENCES department_positions(id) ON DELETE SET NULL,
  assignee_user_id UUID REFERENCES users(id) ON DELETE SET NULL,
  assignee_application_id UUID REFERENCES applications(id) ON DELETE SET NULL,
  assignee_name TEXT,
  assignee_email TEXT,
  supervisor_user_id UUID REFERENCES users(id) ON DELETE SET NULL,
  supervisor_name TEXT,
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  priority TEXT NOT NULL DEFAULT 'medium' CHECK (priority IN ('low', 'medium', 'high', 'critical')),
  status TEXT NOT NULL DEFAULT 'not_started' CHECK (status IN ('not_started', 'in_progress', 'completed')),
  location TEXT,
  deadline TIMESTAMPTZ,
  created_by UUID REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS department_task_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  task_id UUID NOT NULL REFERENCES department_tasks(id) ON DELETE CASCADE,
  actor_user_id UUID REFERENCES users(id) ON DELETE SET NULL,
  actor_name TEXT NOT NULL,
  action TEXT NOT NULL,
  details JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS team_groups (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  department TEXT NOT NULL,
  section TEXT CHECK (section IN ('male', 'female') OR section IS NULL),
  name TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  created_by UUID REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS team_group_members (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  group_id UUID NOT NULL REFERENCES team_groups(id) ON DELETE CASCADE,
  member_user_id UUID REFERENCES users(id) ON DELETE SET NULL,
  member_application_id UUID REFERENCES applications(id) ON DELETE SET NULL,
  member_name TEXT NOT NULL,
  member_email TEXT NOT NULL,
  role_label TEXT NOT NULL DEFAULT 'member',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (group_id, member_email)
);

CREATE TABLE IF NOT EXISTS shifts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  department TEXT NOT NULL,
  section TEXT CHECK (section IN ('male', 'female') OR section IS NULL),
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  location TEXT NOT NULL DEFAULT '',
  starts_at TIMESTAMPTZ NOT NULL,
  ends_at TIMESTAMPTZ NOT NULL,
  capacity INT NOT NULL DEFAULT 10,
  status TEXT NOT NULL DEFAULT 'published' CHECK (status IN ('draft', 'open', 'published', 'completed', 'closed')),
  created_by UUID REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS shift_assignments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  shift_id UUID NOT NULL REFERENCES shifts(id) ON DELETE CASCADE,
  user_id UUID REFERENCES users(id) ON DELETE SET NULL,
  application_id UUID REFERENCES applications(id) ON DELETE SET NULL,
  role_type TEXT NOT NULL DEFAULT 'member',
  responsibility TEXT,
  station TEXT,
  notes TEXT,
  is_supervisor BOOLEAN NOT NULL DEFAULT false,
  assignee_name TEXT NOT NULL,
  assignee_email TEXT NOT NULL,
  attendance_status TEXT NOT NULL DEFAULT 'assigned' CHECK (attendance_status IN ('assigned', 'confirmed', 'completed', 'no_show', 'cancelled')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 6. Executive Board (EB) Operations (strictly separate from shifts/tasks)
CREATE TABLE IF NOT EXISTS eb_stations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  department TEXT NOT NULL,
  name TEXT NOT NULL,
  location TEXT NOT NULL DEFAULT '',
  sop_manual TEXT NOT NULL DEFAULT '',
  required_equipment TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  emergency_contact_name TEXT,
  emergency_contact_phone TEXT,
  opening_checklist JSONB NOT NULL DEFAULT '[]'::jsonb,
  closing_checklist JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS eb_shifts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  department TEXT NOT NULL,
  section TEXT CHECK (section IN ('male', 'female') OR section IS NULL),
  station_id UUID REFERENCES eb_stations(id) ON DELETE SET NULL,
  title TEXT NOT NULL,
  location TEXT NOT NULL DEFAULT '',
  starts_at TIMESTAMPTZ NOT NULL,
  ends_at TIMESTAMPTZ NOT NULL,
  is_published BOOLEAN NOT NULL DEFAULT true,
  break_schedule TEXT,
  checklist JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_by UUID REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS eb_shift_assignments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  eb_shift_id UUID NOT NULL REFERENCES eb_shifts(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  assignee_name TEXT NOT NULL,
  role_label TEXT NOT NULL DEFAULT 'co_head',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (eb_shift_id, user_id)
);

CREATE TABLE IF NOT EXISTS eb_shift_swaps (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  eb_shift_id UUID NOT NULL REFERENCES eb_shifts(id) ON DELETE CASCADE,
  requester_user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  requester_name TEXT NOT NULL,
  target_user_id UUID REFERENCES users(id) ON DELETE SET NULL,
  target_name TEXT,
  reason TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
  reviewed_by UUID REFERENCES users(id) ON DELETE SET NULL,
  reviewed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS eb_tasks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  department TEXT NOT NULL,
  section TEXT CHECK (section IN ('male', 'female') OR section IS NULL),
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'not_started' CHECK (status IN ('not_started', 'in_progress', 'blocked', 'completed')),
  priority TEXT NOT NULL DEFAULT 'medium' CHECK (priority IN ('low', 'medium', 'high', 'critical')),
  assigned_to_user_id UUID REFERENCES users(id) ON DELETE SET NULL,
  assigned_to_name TEXT,
  due_at TIMESTAMPTZ,
  checklist JSONB NOT NULL DEFAULT '[]'::jsonb,
  completion_note TEXT,
  blocker_reason TEXT,
  created_by UUID REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS eb_task_comments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  task_id UUID NOT NULL REFERENCES eb_tasks(id) ON DELETE CASCADE,
  author_user_id UUID REFERENCES users(id) ON DELETE SET NULL,
  author_name TEXT NOT NULL,
  body TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS eb_announcements (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  department TEXT NOT NULL DEFAULT 'all',
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  severity TEXT NOT NULL DEFAULT 'normal' CHECK (severity IN ('normal', 'important', 'critical')),
  created_by UUID REFERENCES users(id) ON DELETE SET NULL,
  created_by_name TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS eb_announcement_acks (
  announcement_id UUID NOT NULL REFERENCES eb_announcements(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  acknowledged_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (announcement_id, user_id)
);

CREATE TABLE IF NOT EXISTS eb_incidents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  department TEXT NOT NULL,
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  severity TEXT NOT NULL DEFAULT 'medium' CHECK (severity IN ('low', 'medium', 'high', 'critical')),
  location TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'in_progress', 'resolved')),
  reported_by UUID REFERENCES users(id) ON DELETE SET NULL,
  reported_by_name TEXT NOT NULL,
  resolved_by UUID REFERENCES users(id) ON DELETE SET NULL,
  resolved_at TIMESTAMPTZ,
  resolution_note TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 7. QR Passes, Atomic Check-In/Check-Out, Corrections & Resets
CREATE TABLE IF NOT EXISTS qr_passes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  holder_type TEXT NOT NULL CHECK (holder_type IN ('staff', 'eb_member', 'applicant')),
  user_id UUID REFERENCES users(id) ON DELETE CASCADE,
  application_id UUID REFERENCES applications(id) ON DELETE CASCADE,
  full_name TEXT NOT NULL,
  email TEXT NOT NULL,
  role_label TEXT NOT NULL DEFAULT 'staff',
  department_slug TEXT NOT NULL,
  section TEXT CHECK (section IN ('male', 'female') OR section IS NULL),
  phone TEXT,
  reporting_head_id UUID REFERENCES users(id) ON DELETE SET NULL,
  pass_code TEXT UNIQUE NOT NULL,
  token_hash TEXT UNIQUE NOT NULL,
  token_value TEXT NOT NULL,
  active BOOLEAN NOT NULL DEFAULT true,
  inside BOOLEAN NOT NULL DEFAULT false,
  checked_in_at TIMESTAMPTZ,
  checked_in_by UUID REFERENCES users(id) ON DELETE SET NULL,
  checked_in_gate TEXT,
  checked_out_at TIMESTAMPTZ,
  checked_out_by UUID REFERENCES users(id) ON DELETE SET NULL,
  checked_out_gate TEXT,
  scan_count INT NOT NULL DEFAULT 0,
  checkout_count INT NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_qr_passes_unique_user ON qr_passes (user_id) WHERE user_id IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS idx_qr_passes_unique_application ON qr_passes (application_id) WHERE application_id IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS idx_qr_passes_phone_digits_unique
  ON qr_passes (regexp_replace(phone, '\D', '', 'g'))
  WHERE phone IS NOT NULL AND length(regexp_replace(phone, '\D', '', 'g')) >= 7;

CREATE TABLE IF NOT EXISTS qr_scans (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  pass_id UUID REFERENCES qr_passes(id) ON DELETE SET NULL,
  pass_code TEXT,
  pass_holder_name TEXT,
  department_slug TEXT,
  section TEXT,
  scanned_by UUID REFERENCES users(id) ON DELETE SET NULL,
  scanned_by_name TEXT,
  direction TEXT NOT NULL CHECK (direction IN ('checkin', 'checkout')),
  scan_outcome TEXT NOT NULL CHECK (
    scan_outcome IN (
      'valid_checkin',
      'valid_checkout',
      'already_checked_in',
      'not_checked_in',
      'checkout_warning',
      'duplicate_recent',
      'invalid_token',
      'revoked_pass',
      'denied'
    )
  ),
  gate TEXT,
  reason TEXT,
  scanned_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS qr_correction_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  pass_id UUID NOT NULL REFERENCES qr_passes(id) ON DELETE CASCADE,
  actor_user_id UUID REFERENCES users(id) ON DELETE SET NULL,
  actor_name TEXT NOT NULL,
  action TEXT NOT NULL,
  previous_state JSONB NOT NULL DEFAULT '{}'::jsonb,
  new_state JSONB NOT NULL DEFAULT '{}'::jsonb,
  reason TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS qr_attendance_resets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_user_id UUID REFERENCES users(id) ON DELETE SET NULL,
  actor_name TEXT NOT NULL,
  passes_reset INT NOT NULL DEFAULT 0,
  scans_cleared INT NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS qr_checkins (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  ticket_id TEXT NOT NULL,
  attendee_type TEXT NOT NULL,
  attendee_id UUID,
  attendee_name TEXT NOT NULL,
  attendee_email TEXT NOT NULL,
  committee_or_team TEXT,
  institution TEXT,
  station TEXT,
  scanned_by_email TEXT,
  scanned_by_name TEXT,
  status TEXT NOT NULL DEFAULT 'checked_in',
  notes TEXT,
  scanned_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 8. Email Templates, Deliveries, Manual Confirmations & Gmail OAuth2
CREATE TABLE IF NOT EXISTS email_templates (
  template_key TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  subject TEXT NOT NULL,
  body_text TEXT NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS email_deliveries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  application_id UUID REFERENCES applications(id) ON DELETE CASCADE,
  applicant_type TEXT NOT NULL DEFAULT 'team',
  source_applicant_id UUID,
  recipient_email TEXT NOT NULL,
  recipient_name TEXT NOT NULL,
  department_slug TEXT,
  template_key TEXT NOT NULL,
  subject TEXT NOT NULL,
  body_text TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('queued', 'sent', 'failed')),
  delivery_method TEXT NOT NULL DEFAULT 'resend' CHECK (delivery_method IN ('resend', 'gmail_oauth', 'manual_gmail')),
  provider_message_id TEXT,
  error_message TEXT,
  attempt_count INT NOT NULL DEFAULT 1,
  sent_by UUID REFERENCES users(id) ON DELETE SET NULL,
  sent_by_name TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  sent_at TIMESTAMPTZ
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_email_deliveries_dedupe_bulk
  ON email_deliveries (applicant_type, source_applicant_id, template_key)
  WHERE source_applicant_id IS NOT NULL
    AND status IN ('queued', 'sent');

CREATE TABLE IF NOT EXISTS email_manual_confirmations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  application_id UUID NOT NULL REFERENCES applications(id) ON DELETE CASCADE,
  decision_status TEXT NOT NULL,
  server_delivery_id UUID REFERENCES email_deliveries(id) ON DELETE SET NULL,
  recipient_name TEXT NOT NULL,
  recipient_email TEXT NOT NULL,
  department_slug TEXT,
  subject TEXT NOT NULL,
  body_text TEXT NOT NULL,
  attempt_count INT NOT NULL DEFAULT 1,
  sent_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  confirmed_by UUID REFERENCES users(id) ON DELETE SET NULL,
  confirmed_by_name TEXT NOT NULL,
  confirmed_by_email TEXT NOT NULL,
  UNIQUE (application_id, decision_status)
);

CREATE TABLE IF NOT EXISTS gmail_oauth_states (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  nonce_hash TEXT UNIQUE NOT NULL,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at TIMESTAMPTZ NOT NULL,
  consumed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS gmail_oauth_credentials (
  singleton BOOLEAN PRIMARY KEY DEFAULT true CHECK (singleton = true),
  connected_email TEXT,
  encrypted_refresh_token TEXT NOT NULL,
  connected_by UUID REFERENCES users(id) ON DELETE SET NULL,
  connected_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 9. Website CMS, Registration Windows, Forms, Notifications & Security Audits
CREATE TABLE IF NOT EXISTS settings (
  key TEXT PRIMARY KEY,
  value JSONB NOT NULL,
  updated_by UUID REFERENCES users(id) ON DELETE SET NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS committees (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  chamber TEXT NOT NULL,
  name TEXT NOT NULL,
  abbreviation TEXT NOT NULL,
  difficulty TEXT NOT NULL DEFAULT 'Intermediate',
  description TEXT NOT NULL DEFAULT '',
  topics JSONB NOT NULL DEFAULT '[]'::jsonb,
  chair_name TEXT NOT NULL DEFAULT 'TBA',
  vice_chair_name TEXT NOT NULL DEFAULT 'TBA',
  capacity INT NOT NULL DEFAULT 30,
  published BOOLEAN NOT NULL DEFAULT true,
  sort_order INT NOT NULL DEFAULT 0,
  updated_by UUID REFERENCES users(id) ON DELETE SET NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS schedule_days (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL,
  date_label TEXT NOT NULL,
  sort_order INT NOT NULL DEFAULT 0,
  published BOOLEAN NOT NULL DEFAULT true
);

CREATE TABLE IF NOT EXISTS schedule_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  day_id UUID NOT NULL REFERENCES schedule_days(id) ON DELETE CASCADE,
  time_range TEXT NOT NULL,
  title TEXT NOT NULL,
  location TEXT NOT NULL DEFAULT '',
  description TEXT NOT NULL DEFAULT '',
  sort_order INT NOT NULL DEFAULT 0,
  published BOOLEAN NOT NULL DEFAULT true
);

CREATE TABLE IF NOT EXISTS secretariat_members (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  full_name TEXT NOT NULL,
  role_title TEXT NOT NULL,
  division TEXT NOT NULL DEFAULT '',
  bio TEXT NOT NULL DEFAULT '',
  sort_order INT NOT NULL DEFAULT 0,
  published BOOLEAN NOT NULL DEFAULT true
);

CREATE TABLE IF NOT EXISTS announcements (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  published BOOLEAN NOT NULL DEFAULT true,
  published_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS documents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'Guide',
  file_url TEXT NOT NULL,
  published BOOLEAN NOT NULL DEFAULT true,
  sort_order INT NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS faqs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  question TEXT NOT NULL,
  answer TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'General',
  published BOOLEAN NOT NULL DEFAULT true,
  sort_order INT NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS sponsors (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  tier TEXT NOT NULL DEFAULT 'Partner',
  website_url TEXT,
  logo_url TEXT,
  published BOOLEAN NOT NULL DEFAULT true,
  sort_order INT NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS custom_forms (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT UNIQUE NOT NULL,
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  department_slug TEXT,
  is_open BOOLEAN NOT NULL DEFAULT true,
  fields JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_by UUID REFERENCES users(id) ON DELETE SET NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS custom_form_submissions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  form_id UUID NOT NULL REFERENCES custom_forms(id) ON DELETE CASCADE,
  answers JSONB NOT NULL DEFAULT '{}'::jsonb,
  submitted_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES users(id) ON DELETE CASCADE,
  category TEXT NOT NULL DEFAULT 'system',
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  is_read BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS security_violation_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES users(id) ON DELETE SET NULL,
  email TEXT,
  expected_portal TEXT NOT NULL,
  actual_role TEXT,
  reason TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS test_mode_audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_user_id UUID REFERENCES users(id) ON DELETE SET NULL,
  actor_email TEXT NOT NULL,
  department_slug TEXT NOT NULL,
  section TEXT,
  action TEXT NOT NULL,
  details JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS rate_limit_events (
  id BIGSERIAL PRIMARY KEY,
  bucket TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_rate_limit_events_bucket_time
  ON rate_limit_events (bucket, created_at DESC);


-- =============================================================================
-- MIGRATION 002: src/server/db/migrations/002_test_mode_launch_tickets.sql
-- =============================================================================

-- Durable one-time tickets for Super Admin Sign In As previews.
CREATE TABLE IF NOT EXISTS test_mode_launch_tickets (
  ticket_id TEXT PRIMARY KEY,
  actor_user_id UUID NOT NULL,
  target_user_id UUID,
  department_slug TEXT NOT NULL,
  section TEXT CHECK (section IN ('male', 'female') OR section IS NULL),
  expires_at TIMESTAMPTZ NOT NULL,
  consumed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_test_mode_launch_tickets_expiry
  ON test_mode_launch_tickets (expires_at);

CREATE INDEX IF NOT EXISTS idx_test_mode_launch_tickets_actor_created
  ON test_mode_launch_tickets (actor_user_id, created_at DESC);


-- =============================================================================
-- MIGRATION 003: src/server/db/migrations/003_test_mode_sessions.sql
-- =============================================================================

-- Durable Sign In As preview sessions & launch ticket hashes so tokens survive serverless cold starts.
ALTER TABLE test_mode_launch_tickets
  ADD COLUMN IF NOT EXISTS ticket_hash TEXT;

CREATE UNIQUE INDEX IF NOT EXISTS idx_test_mode_launch_tickets_hash
  ON test_mode_launch_tickets (ticket_hash)
  WHERE ticket_hash IS NOT NULL;

CREATE TABLE IF NOT EXISTS test_mode_sessions (
  session_id TEXT PRIMARY KEY,
  token_hash TEXT UNIQUE NOT NULL,
  actor_user_id UUID NOT NULL,
  actor_email TEXT NOT NULL,
  target_user_id UUID,
  department_slug TEXT NOT NULL,
  section TEXT CHECK (section IN ('male', 'female') OR section IS NULL),
  expires_at TIMESTAMPTZ NOT NULL,
  revoked_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_test_mode_sessions_actor_created
  ON test_mode_sessions (actor_user_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_test_mode_sessions_expires
  ON test_mode_sessions (expires_at);


-- =============================================================================
-- MIGRATION 004: src/server/db/migrations/004_account_setup_codes.sql
-- =============================================================================

CREATE TABLE IF NOT EXISTS account_setup_codes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  code_hash text NOT NULL,
  expires_at timestamptz NOT NULL,
  attempts integer NOT NULL DEFAULT 0,
  used_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_account_setup_codes_user_created
  ON account_setup_codes (user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_account_setup_codes_expiry
  ON account_setup_codes (expires_at);


-- =============================================================================
-- MIGRATION 005: src/server/db/migrations/005_account_setup_tracking.sql
-- =============================================================================

ALTER TABLE users ADD COLUMN IF NOT EXISTS setup_completed_at timestamptz;


-- =============================================================================
-- MIGRATION 006: src/server/db/migrations/006_allow_multiple_section_heads.sql
-- =============================================================================

-- Multiple active Department Heads may share the same department and gender section.
-- Remove the legacy constraint safely on databases where it was already created.
DROP INDEX IF EXISTS public.idx_profiles_unique_active_section_head;


-- =============================================================================
-- MIGRATION 007: src/server/db/migrations/007_volunteer_medical_rls.sql
-- =============================================================================

-- 007_volunteer_medical_rls.sql
-- Safe, additive Row Level Security (RLS) hardening for confidential medical records.
-- Does not alter, rename, or delete any existing tables, columns, or application rows.
--
-- Notes:
--   * Volunteer Q14 answers are stored exclusively in public.application_medical
--     (never inside public.applications.answers).
--   * Only authorized Secretariat Admins (app.actor_role IN ('super_admin', 'admin'))
--     may SELECT Volunteer rows from public.application_medical.
--   * Non-volunteer rows (e.g., Media / Security) keep scoped Head read access only
--     when the caller explicitly sets app.allow_scoped_medical = 'true'.
--   * Inserts require app.allow_medical_insert = 'true' inside the submission transaction.

ALTER TABLE public.application_medical ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS application_medical_admin_read ON public.application_medical;
CREATE POLICY application_medical_admin_read
  ON public.application_medical
  FOR SELECT
  USING (
    COALESCE(current_setting('app.actor_role', true), '') IN ('super_admin', 'admin')
    OR (
      COALESCE(current_setting('app.allow_scoped_medical', true), '') = 'true'
      AND EXISTS (
        SELECT 1
        FROM public.applications a
        WHERE a.id = application_medical.application_id
          AND lower(a.application_type) <> 'volunteers'
      )
    )
  );

DROP POLICY IF EXISTS application_medical_insert_policy ON public.application_medical;
CREATE POLICY application_medical_insert_policy
  ON public.application_medical
  FOR INSERT
  WITH CHECK (
    COALESCE(current_setting('app.allow_medical_insert', true), '') = 'true'
  );


-- =============================================================================
-- SEED DEFAULTS (from src/server/db/migrate.ts & src/shared/permissions.ts)
-- =============================================================================
-- NOTE: In LISMUN, migrate.ts runs these inserts programmatically after the
--       SQL migrations finish. They are reproduced below for reference.

-- Migration version records
INSERT INTO schema_migrations (version) VALUES
  ('001_lismun_core_schema'),
  ('002_test_mode_launch_tickets'),
  ('003_test_mode_sessions'),
  ('004_account_setup_codes'),
  ('005_account_setup_tracking'),
  ('006_allow_multiple_section_heads'),
  ('007_volunteer_medical_rls')
ON CONFLICT (version) DO NOTHING;

-- 11 Core Departments (CORE_DEPARTMENTS)
INSERT INTO departments (slug, name, description, is_sectioned, has_public_intake, registration_open) VALUES
  ('media_press', 'Media & Press', 'Photography, cinematography, editorial journalism, and conference dispatches.', true, true, true),
  ('security', 'Security & Protocol', 'Venue access control, QR verification, delegate safety, and crisis protocol.', true, true, true),
  ('volunteers', 'Volunteers & Runners', 'Floor operations, committee runners, hospitality, and registration desks.', true, true, true),
  ('hr', 'Human Resources', 'Accepted staff onboarding, bulk applicant communications, and public inquiries.', false, false, true),
  ('pr', 'Public Relations', 'Institutional sponsorships, partner outreach, and external relations.', false, false, true),
  ('dcc', 'Delegate & Committee Coordination', 'Committee rosters, delegate registration windows, and chair coordination.', false, false, true),
  ('design', 'Design Studio', 'Visual identity, print collateral, placards, and exhibition assets.', false, false, true),
  ('marketing', 'Marketing & Campaigns', 'Conference outreach campaigns, release calendar, and publication milestones.', false, false, true),
  ('logistics', 'Logistics & Venue', 'Chamber allocations, AV equipment manifests, and campus flow logistics.', false, false, true),
  ('it', 'Information Technology', 'Technical support, chamber AV hardware, and conference infrastructure tickets.', false, false, true),
  ('ceremonies', 'Ceremonies', 'Opening & closing ceremony run-of-show, keynote speakers, and stage protocol.', false, false, true)
ON CONFLICT (slug) DO UPDATE SET
  name = EXCLUDED.name,
  description = EXCLUDED.description,
  is_sectioned = EXCLUDED.is_sectioned,
  has_public_intake = EXCLUDED.has_public_intake;

-- 4 Default Email Templates (replace brand copy & signup URL when integrating into a new website!)
INSERT INTO email_templates (template_key, name, subject, body_text) VALUES
  (
    'acceptance',
    'Staff Account Registration',
    'LISMUN — Staff Account Registration',
    E'Dear {name},\n\nCongratulations — your application to Leadership International School Model United Nations (LISMUN) for the {department} department has been accepted.\n\nPlease complete your staff account registration at the link below using the same email address you used when submitting your application:\nhttps://lismun.vercel.app/team-signup\n\nWarm regards,\nLISMUN Secretariat'
  ),
  (
    'rejection',
    'Application Decision Update',
    'LIS MUN — Application Status Update ({department})',
    E'Dear {name},\n\nThank you sincerely for applying to Leadership International School MUN ({department}). After careful review by our Secretariat and Directorate, we are unable to offer you a placement in this round.\n\nWe appreciate your interest and encourage you to stay engaged with future LIS MUN initiatives.\n\nWarm regards,\nLIS MUN Secretariat'
  ),
  (
    'waitlist',
    'Application Waitlisted',
    'LIS MUN — Application Waitlisted ({department})',
    E'Dear {name},\n\nThank you for applying to Leadership International School MUN ({department}). Your application has been placed on our priority waitlist, and our team will notify you immediately if a seat opens.\n\nWarm regards,\nLIS MUN Secretariat'
  ),
  (
    'delegate_acceptance',
    'Delegate Matrix Acceptance',
    'LIS MUN — Delegate Registration Confirmed',
    E'Dear {name},\n\nYour registration for Leadership International School MUN has been confirmed for {institution}. Further committee dossier details and payment instructions will follow shortly.\n\nWarm regards,\nLIS MUN Delegate & Committee Coordination'
  )
ON CONFLICT (template_key) DO NOTHING;

-- 16 Default Settings Keys (replace dates, fees & branding text when integrating into a new website!)
INSERT INTO settings (key, value) VALUES
  ('registration_open', 'true'::jsonb),
  ('chair_registration_open', 'true'::jsonb),
  ('team_security_open', 'true'::jsonb),
  ('team_media_open', 'true'::jsonb),
  ('team_press_open', 'true'::jsonb),
  ('team_volunteers_open', 'true'::jsonb),
  ('early_bird_opens', '"2026-09-01T00:00:00Z"'::jsonb),
  ('early_bird_closes', '"2027-01-15T23:59:59Z"'::jsonb),
  ('regular_opens', '"2027-01-16T00:00:00Z"'::jsonb),
  ('regular_closes', '"2027-04-30T23:59:59Z"'::jsonb),
  ('fee_early_bird', '150'::jsonb),
  ('fee_regular', '200'::jsonb),
  ('cms_hero_subtitle', '"Leadership International School Model United Nations"'::jsonb),
  ('cms_hero_tagline', '"An assembly of voices, nations, and ideas shaping the future through diplomacy."'::jsonb),
  ('cms_conference_dates', '"Session I · Dates Forthcoming"'::jsonb),
  ('cms_venue_name', '"Leadership International School Campus"'::jsonb)
ON CONFLICT (key) DO NOTHING;


-- =============================================================================
-- RECOMMENDED ADDITIVE FIXES (COMMENTED OUT — NOT IN ORIGINAL LISMUN MIGRATIONS)
-- =============================================================================
-- Apply in the New MUN Website to resolve verified LISMUN schema drift:
--
-- -- Fix 1: Missing column required by public.ts INSERTs (L511, L515, L780)
-- ALTER TABLE applications
--   ADD COLUMN IF NOT EXISTS emergency_contact_relationship TEXT;
--
-- -- Fix 2: Align secretariat_members with src/server/routes/cms.ts (L426)
-- --         (or rewrite cms.ts to use role_title / division)
-- ALTER TABLE secretariat_members
--   ADD COLUMN IF NOT EXISTS title TEXT,
--   ADD COLUMN IF NOT EXISTS department TEXT,
--   ADD COLUMN IF NOT EXISTS photo_url TEXT;
