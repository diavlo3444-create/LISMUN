-- 009_certificate_reviews.sql
-- Stores real document analysis metadata, duplicate detection hashes, and human review statuses
-- for applicant-uploaded certificates and proof of experience.

CREATE TABLE IF NOT EXISTS application_certificate_reviews (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  application_id UUID NOT NULL REFERENCES applications(id) ON DELETE CASCADE,
  storage_key TEXT NOT NULL,
  file_name TEXT NOT NULL,
  content_sha256 TEXT,
  review_status TEXT NOT NULL DEFAULT 'unverified'
    CHECK (review_status IN ('unverified', 'verified', 'rejected', 'needs_review')),
  analysis_status TEXT NOT NULL DEFAULT 'pending'
    CHECK (analysis_status IN ('pending', 'analyzed', 'unreadable', 'failed')),
  certificate_type TEXT,
  event_or_org TEXT,
  achievement_or_position TEXT,
  event_date TEXT,
  department_relevance TEXT
    CHECK (department_relevance IN ('high', 'medium', 'low', 'none') OR department_relevance IS NULL),
  relevance_reason TEXT,
  authenticity_indicators JSONB NOT NULL DEFAULT '[]'::jsonb,
  flags JSONB NOT NULL DEFAULT '[]'::jsonb,
  extracted_summary TEXT,
  is_duplicate BOOLEAN NOT NULL DEFAULT false,
  duplicate_of_storage_key TEXT,
  reviewer_notes TEXT,
  reviewed_by UUID REFERENCES users(id) ON DELETE SET NULL,
  reviewed_by_name TEXT,
  reviewed_at TIMESTAMPTZ,
  analyzed_at TIMESTAMPTZ,
  analysis_error TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (application_id, storage_key)
);

CREATE INDEX IF NOT EXISTS idx_cert_reviews_application_id
  ON application_certificate_reviews (application_id);

CREATE INDEX IF NOT EXISTS idx_cert_reviews_sha256
  ON application_certificate_reviews (content_sha256)
  WHERE content_sha256 IS NOT NULL;
