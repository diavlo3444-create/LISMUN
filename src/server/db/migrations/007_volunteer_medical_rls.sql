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
