import crypto from 'node:crypto';
import type pg from 'pg';
import {
  classifyAttachmentFromFilename,
  normalizeAttachmentNameStem,
} from '../../shared/experienceRanking.ts';
import type {
  ApplicationAttachmentRef,
  ApplicationTrack,
  CertificateDepartmentRelevance,
  CertificateReviewRecord,
  CertificateType,
} from '../../shared/types.ts';

export function computeFileSha256(content: Buffer): string {
  return crypto.createHash('sha256').update(content).digest('hex');
}

function normalizeMimeType(mimeType: string | null | undefined, fileName: string): string {
  const raw = String(mimeType ?? '').trim().toLowerCase();
  if (raw === 'image/jpg') return 'image/jpeg';
  if (raw === 'image/jpeg' || raw === 'image/png' || raw === 'application/pdf') return raw;
  const ext = fileName.split('.').pop()?.toLowerCase() ?? '';
  if (ext === 'jpg' || ext === 'jpeg') return 'image/jpeg';
  if (ext === 'png') return 'image/png';
  if (ext === 'pdf') return 'application/pdf';
  return raw || 'application/octet-stream';
}

/**
 * Verifies real binary magic bytes so empty, truncated, or renamed junk files
 * are flagged immediately without calling any external API.
 */
export function hasValidFileSignature(content: Buffer, mimeType: string): boolean {
  if (!content || content.length < 8) return false;
  if (mimeType === 'application/pdf') {
    // PDF header usually starts at byte 0 with "%PDF-" (allow small leading whitespace)
    const head = content.subarray(0, 16).toString('latin1');
    return head.includes('%PDF-');
  }
  if (mimeType === 'image/png') {
    return (
      content[0] === 0x89 &&
      content[1] === 0x50 &&
      content[2] === 0x4e &&
      content[3] === 0x47 &&
      content[4] === 0x0d &&
      content[5] === 0x0a &&
      content[6] === 0x1a &&
      content[7] === 0x0a
    );
  }
  if (mimeType === 'image/jpeg') {
    return content[0] === 0xff && content[1] === 0xd8 && content[2] === 0xff;
  }
  return false;
}

function sanitizeStringArray(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return Array.from(
    new Set(
      value
        .map((item) => String(item ?? '').trim())
        .filter(Boolean)
        .slice(0, 12)
    )
  );
}

export function normalizeReviewRow(row: Record<string, unknown>): CertificateReviewRecord {
  return {
    id: String(row.id),
    application_id: String(row.application_id),
    storage_key: String(row.storage_key),
    file_name: String(row.file_name),
    content_sha256: row.content_sha256 ? String(row.content_sha256) : null,
    review_status: String(row.review_status || 'unverified') as CertificateReviewRecord['review_status'],
    analysis_status: String(row.analysis_status || 'pending') as CertificateReviewRecord['analysis_status'],
    certificate_type: row.certificate_type ? (String(row.certificate_type) as CertificateType) : null,
    event_or_org: row.event_or_org ? String(row.event_or_org) : null,
    achievement_or_position: row.achievement_or_position ? String(row.achievement_or_position) : null,
    event_date: row.event_date ? String(row.event_date) : null,
    department_relevance: row.department_relevance
      ? (String(row.department_relevance) as CertificateDepartmentRelevance)
      : null,
    relevance_reason: row.relevance_reason ? String(row.relevance_reason) : null,
    authenticity_indicators: sanitizeStringArray(row.authenticity_indicators),
    flags: sanitizeStringArray(row.flags),
    extracted_summary: row.extracted_summary ? String(row.extracted_summary) : null,
    is_duplicate: Boolean(row.is_duplicate),
    duplicate_of_storage_key: row.duplicate_of_storage_key
      ? String(row.duplicate_of_storage_key)
      : null,
    reviewer_notes: row.reviewer_notes ? String(row.reviewer_notes) : null,
    reviewed_by: row.reviewed_by ? String(row.reviewed_by) : null,
    reviewed_by_name: row.reviewed_by_name ? String(row.reviewed_by_name) : null,
    reviewed_at: row.reviewed_at ? new Date(String(row.reviewed_at)).toISOString() : null,
    analyzed_at: row.analyzed_at ? new Date(String(row.analyzed_at)).toISOString() : null,
    analysis_error: row.analysis_error ? String(row.analysis_error) : null,
    created_at: row.created_at ? new Date(String(row.created_at)).toISOString() : new Date().toISOString(),
    updated_at: row.updated_at ? new Date(String(row.updated_at)).toISOString() : new Date().toISOString(),
  };
}

/**
 * Pure local deterministic file inspection (no AI, no external APIs, zero cost):
 * - Computes SHA-256 content hash for exact duplicate detection (same app & cross-app flag)
 * - Verifies PDF/PNG/JPEG binary signatures so empty/corrupted files are flagged
 * - Classifies certificate type & department relevance from filename clues
 * - Preserves any existing human reviewer decision (verified/rejected/needs_review)
 */
export async function inspectStoredCertificateFiles(params: {
  pool: pg.Pool | pg.PoolClient;
  applicationId: string;
  applicationType: ApplicationTrack;
  attachments: ApplicationAttachmentRef[];
}): Promise<CertificateReviewRecord[]> {
  const { pool, applicationId, applicationType, attachments } = params;
  if (!attachments || attachments.length === 0) return [];

  const seenHashes = new Map<string, string>();
  const seenStems = new Map<string, string>();

  for (const att of attachments) {
    const fileRes = await pool.query<{
      file_name: string;
      mime_type: string;
      content: Buffer;
    }>(
      `SELECT file_name, mime_type, content FROM application_files WHERE storage_key = $1 LIMIT 1`,
      [att.storage_key]
    );

    const fileRow = fileRes.rows[0];
    const effectiveName = fileRow?.file_name || att.file_name;
    const normalizedMime = normalizeMimeType(fileRow?.mime_type || att.mime_type, effectiveName);

    if (!fileRow || !fileRow.content || fileRow.content.length === 0) {
      await pool.query(
        `INSERT INTO application_certificate_reviews (
          application_id, storage_key, file_name, review_status, analysis_status,
          certificate_type, department_relevance, relevance_reason, flags,
          extracted_summary, analyzed_at, updated_at
        ) VALUES ($1,$2,$3,'unverified','unreadable','unreadable','none',$4,$5::jsonb,$6,now(),now())
        ON CONFLICT (application_id, storage_key) DO UPDATE SET
          file_name = EXCLUDED.file_name,
          analysis_status = 'unreadable',
          certificate_type = 'unreadable',
          department_relevance = 'none',
          flags = EXCLUDED.flags,
          extracted_summary = EXCLUDED.extracted_summary,
          analyzed_at = now(),
          updated_at = now()`,
        [
          applicationId,
          att.storage_key,
          effectiveName,
          'File missing or empty in storage.',
          JSON.stringify(['unreadable', 'missing_file']),
          'Uploaded file could not be read from storage and does not earn certificate points.',
        ]
      );
      continue;
    }

    const sha256 = computeFileSha256(fileRow.content);
    const validSignature = hasValidFileSignature(fileRow.content, normalizedMime);
    const nameStem = normalizeAttachmentNameStem(effectiveName);

    const crossDupRes = await pool.query<{ exists_other: boolean }>(
      `SELECT EXISTS (
         SELECT 1 FROM application_certificate_reviews
         WHERE content_sha256 = $1 AND application_id <> $2
       ) AS exists_other`,
      [sha256, applicationId]
    );
    const sharedAcrossApps = Boolean(crossDupRes.rows[0]?.exists_other);

    const sameHashDupOf = seenHashes.get(sha256) ?? null;
    const sameStemDupOf = nameStem && nameStem.length >= 5 ? (seenStems.get(nameStem) ?? null) : null;
    const dupOf = sameHashDupOf || sameStemDupOf;
    const isDuplicate = Boolean(dupOf && dupOf !== att.storage_key);

    if (!seenHashes.has(sha256)) seenHashes.set(sha256, att.storage_key);
    if (nameStem && nameStem.length >= 5 && !seenStems.has(nameStem)) {
      seenStems.set(nameStem, att.storage_key);
    }

    const classified = classifyAttachmentFromFilename(effectiveName, applicationType);
    const flags: string[] = [];
    if (!validSignature) flags.push('unreadable', 'invalid_file_header');
    if (isDuplicate) flags.push('duplicate_content');
    if (sharedAcrossApps) flags.push('shared_file_detected', 'questionable');

    const indicators: string[] = [];
    if (validSignature) {
      indicators.push(
        normalizedMime === 'application/pdf'
          ? 'Valid PDF header'
          : normalizedMime === 'image/png'
            ? 'Valid PNG image'
            : 'Valid JPEG image'
      );
    }
    if (fileRow.content.length >= 10_240) {
      indicators.push(`${Math.round(fileRow.content.length / 1024)} KB file`);
    }

    const analysisStatus = validSignature ? 'analyzed' : 'unreadable';
    const certType: CertificateType = validSignature ? classified.type : 'unreadable';
    const relevance: CertificateDepartmentRelevance = validSignature ? classified.relevance : 'none';
    const summary = !validSignature
      ? 'File header does not match a valid PDF, PNG, or JPEG document.'
      : isDuplicate
        ? 'Duplicate of an earlier uploaded file on this application; excluded from double-counting.'
        : `${classified.typeLabel} — ${classified.relevanceReason}`;

    await pool.query(
      `INSERT INTO application_certificate_reviews (
        application_id, storage_key, file_name, content_sha256, review_status,
        analysis_status, certificate_type, achievement_or_position, department_relevance,
        relevance_reason, authenticity_indicators, flags, extracted_summary,
        is_duplicate, duplicate_of_storage_key, analyzed_at, analysis_error, updated_at
      ) VALUES ($1,$2,$3,$4,'unverified',$5,$6,$7,$8,$9,$10::jsonb,$11::jsonb,$12,$13,$14,now(),NULL,now())
      ON CONFLICT (application_id, storage_key) DO UPDATE SET
        file_name = EXCLUDED.file_name,
        content_sha256 = EXCLUDED.content_sha256,
        analysis_status = EXCLUDED.analysis_status,
        certificate_type = EXCLUDED.certificate_type,
        achievement_or_position = COALESCE(application_certificate_reviews.achievement_or_position, EXCLUDED.achievement_or_position),
        department_relevance = EXCLUDED.department_relevance,
        relevance_reason = EXCLUDED.relevance_reason,
        authenticity_indicators = EXCLUDED.authenticity_indicators,
        flags = EXCLUDED.flags,
        extracted_summary = EXCLUDED.extracted_summary,
        is_duplicate = EXCLUDED.is_duplicate,
        duplicate_of_storage_key = EXCLUDED.duplicate_of_storage_key,
        analyzed_at = now(),
        analysis_error = NULL,
        updated_at = now()`,
      [
        applicationId,
        att.storage_key,
        effectiveName,
        sha256,
        analysisStatus,
        certType,
        classified.detectedTitle,
        relevance,
        classified.relevanceReason,
        JSON.stringify(indicators),
        JSON.stringify(flags),
        summary,
        isDuplicate,
        isDuplicate ? dupOf : null,
      ]
    );
  }

  const finalRes = await pool.query<Record<string, unknown>>(
    `SELECT * FROM application_certificate_reviews WHERE application_id = $1 ORDER BY created_at ASC`,
    [applicationId]
  );
  return finalRes.rows.map(normalizeReviewRow);
}
