-- 008_merge_media_press_department.sql
-- Safe, idempotent data normalization merging Media and Press under the unified
-- 'media_press' department while preserving original application_type ('media' / 'press')
-- and applicant gender records. No tables, columns, or rows are dropped.

INSERT INTO departments (slug, name, description, is_sectioned, has_public_intake, registration_open)
VALUES (
  'media_press',
  'Media & Press',
  'Photography, cinematography, editorial journalism, and conference dispatches.',
  true,
  true,
  true
)
ON CONFLICT (slug) DO NOTHING;

-- Normalize legacy Media/Press application department references to 'media_press'
-- without altering application_type or gender.
UPDATE applications
SET department_slug = 'media_press',
    department_id = (SELECT id FROM departments WHERE slug = 'media_press' LIMIT 1),
    updated_at = now()
WHERE lower(application_type) IN ('media', 'press')
   OR lower(COALESCE(department_slug, '')) IN ('media', 'press', 'press_media', 'press_and_media', 'media_and_press');

-- Normalize legacy Media/Press Head, Co-Head, EB, and Staff profiles to 'media_press'
-- so Press Heads, Media Heads, and Media & Press Heads share the merged department queue.
UPDATE profiles
SET department_slug = 'media_press',
    department_id = (SELECT id FROM departments WHERE slug = 'media_press' LIMIT 1),
    updated_at = now()
WHERE lower(COALESCE(department_slug, '')) IN ('media', 'press', 'press_media', 'press_and_media', 'media_and_press');

-- Normalize historical staffing decisions department labels to 'media_press'.
UPDATE staffing_decisions
SET department = 'media_press',
    updated_at = now()
WHERE lower(COALESCE(department, '')) IN ('media', 'press', 'press_media', 'press_and_media', 'media_and_press');
