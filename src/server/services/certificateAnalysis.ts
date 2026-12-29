import crypto from 'node:crypto';
import { GoogleGenAI } from '@google/genai';
import type pg from 'pg';
import type {
  ApplicationAttachmentRef,
  ApplicationTrack,
  CertificateDepartmentRelevance,
  CertificateReviewRecord,
  CertificateType,
} from '../../shared/types.ts';

const MAX_INLINE_ANALYSIS_BYTES = 14 * 1024 * 1024; // 14 MiB safe inline base64 cap
const MODEL_NAME = 'gemini-helium';

const ALLOWED_CERTIFICATE_TYPES = new Set<CertificateType>([
  'mun_participation',
  'best_delegate',
  'outstanding_delegate',
  'honorable_mention',
  'chairing_leadership',
  'conference_participation',
  'training_workshop',
  'extracurricular',
  'supporting_document',
  'other',
  'unreadable',
]);

const ALLOWED_RELEVANCE = new Set<CertificateDepartmentRelevance>([
  'high',
  'medium',
  'low',
  'none',
]);

let sharedClient: GoogleGenAI | null = null;
let cachedKey: string | null = null;

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY?.trim() || '';
  if (!apiKey) {
    const err = new Error(
      'Document analysis service is not configured. Please ensure GEMINI_API_KEY is set in Settings > Secrets.'
    ) as Error & { statusCode?: number; code?: string };
    err.statusCode = 503;
    err.code = 'GEMINI_KEY_MISSING';
    throw err;
  }
  if (!sharedClient || cachedKey !== apiKey) {
    sharedClient = new GoogleGenAI({
      apiKey,
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    });
    cachedKey = apiKey;
  }
  return sharedClient;
}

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

function departmentContextDescription(track: ApplicationTrack): string {
  switch (track) {
    case 'security':
      return 'Security & Protocol (event security, crowd control, safety, ushering, access control, scouting, first aid/CPR/BLS, emergency response, leadership, MUN experience)';
    case 'press':
      return 'Press Corps (journalism, reporting, writing, editing, school publications, newsletters, fact-checking, interviews, MUN experience, leadership)';
    case 'media':
      return 'Media Team (photography, videography, cinematography, editing, broadcast, graphic design, production, media coverage, MUN experience, leadership)';
    case 'volunteers':
      return 'Volunteers & Floor Logistics (volunteering, event staff, runners, hospitality, community service, fundraising, charity, registration desks, leadership, MUN experience)';
    case 'chair':
      return 'Chair / Dais (chairing, vice chair, dais, moderation, Rules of Procedure, Best/Outstanding Delegate awards, MUN leadership, secretariat roles)';
    case 'delegate':
      return 'Delegate (Model UN participation, awards, debate, public speaking, diplomacy, position papers, resolutions)';
    default:
      return String(track);
  }
}

interface ParsedCertificateExtraction {
  readable: boolean;
  certificate_type: CertificateType;
  event_or_org: string | null;
  achievement_or_position: string | null;
  event_date: string | null;
  recipient_name_on_document: string | null;
  department_relevance: CertificateDepartmentRelevance;
  relevance_reason: string;
  authenticity_indicators: string[];
  flags: string[];
  extracted_summary: string;
}

const CERTIFICATE_ANALYSIS_SCHEMA = {
  type: 'object',
  properties: {
    readable: {
      type: 'boolean',
      description: 'True if the document text/details are legible enough to evaluate.',
    },
    certificate_type: {
      type: 'string',
      enum: [
        'mun_participation',
        'best_delegate',
        'outstanding_delegate',
        'honorable_mention',
        'chairing_leadership',
        'conference_participation',
        'training_workshop',
        'extracurricular',
        'supporting_document',
        'other',
        'unreadable',
      ],
    },
    event_or_org: {
      type: 'string',
      description: 'Exact event, conference, school, or issuing organization name visibly printed on the document, or empty string if absent.',
    },
    achievement_or_position: {
      type: 'string',
      description: 'Exact award, certificate title, leadership role, or position visibly printed (e.g. Best Delegate, Head of Security, Vice Chair, Volunteer), or empty string if absent.',
    },
    event_date: {
      type: 'string',
      description: 'Date, month/year, or year visibly printed on the document, or empty string if absent.',
    },
    recipient_name_on_document: {
      type: 'string',
      description: 'Recipient name visibly printed on the document, or empty string if absent.',
    },
    department_relevance: {
      type: 'string',
      enum: ['high', 'medium', 'low', 'none'],
    },
    relevance_reason: {
      type: 'string',
      description: 'One concise factual sentence explaining how this document connects to the applied department.',
    },
    authenticity_indicators: {
      type: 'array',
      items: { type: 'string' },
      description: 'Visible structural indicators only, such as official logo, signature, seal/stamp, serial/QR verification code, or issuing letterhead.',
    },
    flags: {
      type: 'array',
      items: { type: 'string' },
      description: 'Any issues noticed: unreadable, incomplete, missing_date, missing_issuer, name_mismatch, questionable, non_certificate, low_resolution.',
    },
    extracted_summary: {
      type: 'string',
      description: 'Brief factual 1-sentence summary describing only what is visibly shown on this document.',
    },
  },
  required: [
    'readable',
    'certificate_type',
    'event_or_org',
    'achievement_or_position',
    'event_date',
    'recipient_name_on_document',
    'department_relevance',
    'relevance_reason',
    'authenticity_indicators',
    'flags',
    'extracted_summary',
  ],
} as const;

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

function cleanOptionalText(value: unknown): string | null {
  const s = String(value ?? '').trim();
  if (!s || /^(?:n\/?a|none|null|unknown|not\s+found|not\s+specified)$/i.test(s)) {
    return null;
  }
  return s.slice(0, 300);
}

function namesLikelyMismatch(applicantName: string, docName: string | null): boolean {
  if (!docName) return false;
  const normalize = (s: string) =>
    s
      .toLowerCase()
      .replace(/[^a-z\s]+/g, ' ')
      .split(/\s+/)
      .filter((t) => t.length >= 2);
  const aTokens = normalize(applicantName);
  const dTokens = normalize(docName);
  if (aTokens.length === 0 || dTokens.length === 0) return false;
  const dSet = new Set(dTokens);
  const overlap = aTokens.filter((t) => dSet.has(t));
  // Flag if neither first name nor any substantial name token overlaps
  return overlap.length === 0;
}

function normalizeFingerprint(rec: {
  certificate_type?: string | null;
  event_or_org?: string | null;
  achievement_or_position?: string | null;
  event_date?: string | null;
}): string | null {
  const parts = [
    rec.certificate_type || '',
    rec.event_or_org || '',
    rec.achievement_or_position || '',
    rec.event_date || '',
  ].map((p) => p.trim().toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim());
  // Require at least event_or_org AND achievement/type to avoid false duplicates on generic blank docs
  if (!parts[1] || (!parts[2] && !parts[0])) return null;
  return parts.join('|');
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

async function callGeminiForDocument(params: {
  fileName: string;
  mimeType: string;
  content: Buffer;
  applicantName: string;
  applicationType: ApplicationTrack;
}): Promise<ParsedCertificateExtraction> {
  const ai = getGeminiClient();
  const base64 = params.content.toString('base64');
  const mediaBlock =
    params.mimeType === 'application/pdf'
      ? {
          type: 'document' as const,
          mime_type: 'application/pdf' as const,
          data: base64,
        }
      : {
          type: 'image' as const,
          mime_type: params.mimeType as 'image/jpeg' | 'image/png',
          data: base64,
        };

  const deptDesc = departmentContextDescription(params.applicationType);
  const prompt = [
    `Inspect this uploaded document ("${params.fileName}") submitted by applicant "${params.applicantName}" applying for "${deptDesc}".`,
    'Rules:',
    '1. Extract ONLY information visibly printed on the document. Never guess, fabricate, or assume missing events, organizations, roles, or dates.',
    '2. Classify certificate_type strictly based on visible evidence: mun_participation, best_delegate, outstanding_delegate, honorable_mention, chairing_leadership, conference_participation, training_workshop, extracurricular, supporting_document, other, or unreadable.',
    '3. If the image/PDF is blank, blurry, cropped, corrupted, unrelated to certificates/experience (e.g. a selfie/meme/blank page), or illegible, set readable=false and include the appropriate flag (unreadable, non_certificate, incomplete, low_resolution, questionable).',
    '4. Record objective authenticity_indicators visibly present (e.g., official letterhead, seal/stamp, signature, verification ID/QR code, conference branding). Do NOT claim the document is guaranteed authentic or verified.',
    '5. Add flags for missing_date, missing_issuer, incomplete, questionable, non_certificate, low_resolution, unreadable, or name_mismatch if applicable.',
    '6. Set department_relevance (high, medium, low, none) for the applied department with a concise factual relevance_reason.',
  ].join('\n');

  const interaction = await ai.interactions.create({
    model: MODEL_NAME,
    system_instruction:
      'You are an objective document reviewer extracting factual metadata from applicant-uploaded certificates. Return strictly valid JSON matching the schema. Never invent facts or mark documents as verified.',
    input: [mediaBlock, { type: 'text', text: prompt }],
    response_format: {
      type: 'text',
      mime_type: 'application/json',
      schema: CERTIFICATE_ANALYSIS_SCHEMA,
    },
    store: false,
  });

  const rawText = interaction.output_text?.trim() || '';
  if (!rawText) {
    throw new Error('Document analysis returned an empty response.');
  }

  let parsed: Record<string, unknown>;
  try {
    parsed = JSON.parse(rawText) as Record<string, unknown>;
  } catch {
    throw new Error('Document analysis returned malformed JSON.');
  }

  const rawType = String(parsed.certificate_type ?? 'other').trim().toLowerCase() as CertificateType;
  const certType: CertificateType = ALLOWED_CERTIFICATE_TYPES.has(rawType) ? rawType : 'other';
  const rawRel = String(parsed.department_relevance ?? 'none').trim().toLowerCase() as CertificateDepartmentRelevance;
  const deptRel: CertificateDepartmentRelevance = ALLOWED_RELEVANCE.has(rawRel) ? rawRel : 'none';

  const eventOrOrg = cleanOptionalText(parsed.event_or_org);
  const achievementOrPos = cleanOptionalText(parsed.achievement_or_position);
  const eventDate = cleanOptionalText(parsed.event_date);
  const recipientName = cleanOptionalText(parsed.recipient_name_on_document);

  const flags = new Set(sanitizeStringArray(parsed.flags).map((f) => f.toLowerCase()));
  if (!parsed.readable || certType === 'unreadable') {
    flags.add('unreadable');
  }
  if (!eventDate) flags.add('missing_date');
  if (!eventOrOrg) flags.add('missing_issuer');
  if (namesLikelyMismatch(params.applicantName, recipientName)) {
    flags.add('name_mismatch');
  }

  return {
    readable: Boolean(parsed.readable) && certType !== 'unreadable',
    certificate_type: certType,
    event_or_org: eventOrOrg,
    achievement_or_position: achievementOrPos,
    event_date: eventDate,
    recipient_name_on_document: recipientName,
    department_relevance: deptRel,
    relevance_reason: String(parsed.relevance_reason ?? '').trim().slice(0, 400) || 'No relevance note extracted.',
    authenticity_indicators: sanitizeStringArray(parsed.authenticity_indicators),
    flags: Array.from(flags),
    extracted_summary:
      String(parsed.extracted_summary ?? '').trim().slice(0, 400) ||
      'No readable certificate details extracted.',
  };
}

export async function analyzeApplicationCertificates(params: {
  pool: pg.Pool;
  applicationId: string;
  applicationType: ApplicationTrack;
  applicantName: string;
  attachments: ApplicationAttachmentRef[];
  targetStorageKey?: string | null;
}): Promise<CertificateReviewRecord[]> {
  const { pool, applicationId, applicationType, applicantName, attachments, targetStorageKey } = params;

  const existingRes = await pool.query<Record<string, unknown>>(
    `SELECT * FROM application_certificate_reviews WHERE application_id = $1`,
    [applicationId]
  );
  const existingByKey = new Map<string, CertificateReviewRecord>();
  for (const row of existingRes.rows) {
    const norm = normalizeReviewRow(row);
    existingByKey.set(norm.storage_key, norm);
  }

  // Track SHA-256 hashes and normalized content fingerprints already seen within THIS application
  const seenHashes = new Map<string, string>();
  const seenFingerprints = new Map<string, string>();

  const targets = targetStorageKey
    ? attachments.filter((a) => a.storage_key === targetStorageKey)
    : attachments;

  // Seed seen maps with non-target already-reviewed entries in upload order
  for (const att of attachments) {
    const ex = existingByKey.get(att.storage_key);
    if (!ex || (targetStorageKey && att.storage_key === targetStorageKey)) continue;
    if (ex.content_sha256 && !seenHashes.has(ex.content_sha256)) {
      seenHashes.set(ex.content_sha256, att.storage_key);
    }
    const fp = normalizeFingerprint(ex);
    if (fp && !seenFingerprints.has(fp)) {
      seenFingerprints.set(fp, att.storage_key);
    }
  }

  for (const att of targets) {
    const fileRes = await pool.query<{
      file_name: string;
      mime_type: string;
      content: Buffer;
    }>(
      `SELECT file_name, mime_type, content FROM application_files WHERE storage_key = $1 LIMIT 1`,
      [att.storage_key]
    );

    const fileRow = fileRes.rows[0];
    if (!fileRow || !fileRow.content || fileRow.content.length === 0) {
      await pool.query(
        `INSERT INTO application_certificate_reviews (
          application_id, storage_key, file_name, review_status, analysis_status,
          certificate_type, flags, extracted_summary, analysis_error, analyzed_at, updated_at
        ) VALUES ($1,$2,$3,'unverified','unreadable','unreadable',$4::jsonb,$5,$6,now(),now())
        ON CONFLICT (application_id, storage_key) DO UPDATE SET
          file_name = EXCLUDED.file_name,
          analysis_status = 'unreadable',
          certificate_type = 'unreadable',
          flags = EXCLUDED.flags,
          extracted_summary = EXCLUDED.extracted_summary,
          analysis_error = EXCLUDED.analysis_error,
          analyzed_at = now(),
          updated_at = now()`,
        [
          applicationId,
          att.storage_key,
          att.file_name,
          JSON.stringify(['unreadable', 'missing_file']),
          'Uploaded file content could not be read from storage.',
          'File missing or empty in storage.',
        ]
      );
      continue;
    }

    const sha256 = computeFileSha256(fileRow.content);
    const normalizedMime = normalizeMimeType(fileRow.mime_type || att.mime_type, fileRow.file_name || att.file_name);

    // Check cross-application duplicate (neutral integrity flag only — never leak other applicant info)
    const crossDupRes = await pool.query<{ exists_other: boolean }>(
      `SELECT EXISTS (
         SELECT 1 FROM application_certificate_reviews
         WHERE content_sha256 = $1 AND application_id <> $2
       ) AS exists_other`,
      [sha256, applicationId]
    );
    const sharedAcrossApps = Boolean(crossDupRes.rows[0]?.exists_other);

    // Check exact byte duplicate within the SAME application
    const sameAppDupOf = seenHashes.get(sha256) ?? null;
    if (sameAppDupOf && sameAppDupOf !== att.storage_key) {
      const dupFlags = ['duplicate_content'];
      if (sharedAcrossApps) dupFlags.push('shared_file_detected', 'questionable');
      await pool.query(
        `INSERT INTO application_certificate_reviews (
          application_id, storage_key, file_name, content_sha256, review_status,
          analysis_status, certificate_type, department_relevance, relevance_reason,
          flags, extracted_summary, is_duplicate, duplicate_of_storage_key, analyzed_at, updated_at
        ) VALUES ($1,$2,$3,$4,'unverified','analyzed','other','none',$5,$6::jsonb,$7,true,$8,now(),now())
        ON CONFLICT (application_id, storage_key) DO UPDATE SET
          file_name = EXCLUDED.file_name,
          content_sha256 = EXCLUDED.content_sha256,
          analysis_status = 'analyzed',
          flags = EXCLUDED.flags,
          extracted_summary = EXCLUDED.extracted_summary,
          is_duplicate = true,
          duplicate_of_storage_key = EXCLUDED.duplicate_of_storage_key,
          analysis_error = NULL,
          analyzed_at = now(),
          updated_at = now()`,
        [
          applicationId,
          att.storage_key,
          fileRow.file_name || att.file_name,
          sha256,
          'Duplicate file matching another attachment uploaded on this application.',
          JSON.stringify(dupFlags),
          'Exact duplicate of an earlier uploaded file on this application; excluded from double-counting.',
          sameAppDupOf,
        ]
      );
      continue;
    }

    seenHashes.set(sha256, att.storage_key);

    if (
      !['image/jpeg', 'image/png', 'application/pdf'].includes(normalizedMime) ||
      fileRow.content.length > MAX_INLINE_ANALYSIS_BYTES
    ) {
      const flags = [
        fileRow.content.length > MAX_INLINE_ANALYSIS_BYTES ? 'file_too_large_for_auto_scan' : 'unsupported_format',
        'incomplete',
      ];
      if (sharedAcrossApps) flags.push('shared_file_detected', 'questionable');
      await pool.query(
        `INSERT INTO application_certificate_reviews (
          application_id, storage_key, file_name, content_sha256, review_status,
          analysis_status, certificate_type, flags, extracted_summary, is_duplicate, analyzed_at, updated_at
        ) VALUES ($1,$2,$3,$4,'unverified','unreadable','unreadable',$5::jsonb,$6,false,now(),now())
        ON CONFLICT (application_id, storage_key) DO UPDATE SET
          file_name = EXCLUDED.file_name,
          content_sha256 = EXCLUDED.content_sha256,
          analysis_status = 'unreadable',
          certificate_type = 'unreadable',
          flags = EXCLUDED.flags,
          extracted_summary = EXCLUDED.extracted_summary,
          is_duplicate = false,
          duplicate_of_storage_key = NULL,
          analysis_error = NULL,
          analyzed_at = now(),
          updated_at = now()`,
        [
          applicationId,
          att.storage_key,
          fileRow.file_name || att.file_name,
          sha256,
          JSON.stringify(flags),
          fileRow.content.length > MAX_INLINE_ANALYSIS_BYTES
            ? 'File exceeds 14 MB automatic scan limit; open manually to inspect.'
            : 'Unsupported file type for automatic scanning; open manually to inspect.',
        ]
      );
      continue;
    }

    // Call real Gemini multimodal extraction on the stored PDF/image bytes
    const extracted = await callGeminiForDocument({
      fileName: fileRow.file_name || att.file_name,
      mimeType: normalizedMime,
      content: fileRow.content,
      applicantName,
      applicationType,
    });

    const fp = normalizeFingerprint(extracted);
    let isDuplicate = false;
    let dupOf: string | null = null;
    if (fp) {
      const earlierKey = seenFingerprints.get(fp);
      if (earlierKey && earlierKey !== att.storage_key) {
        isDuplicate = true;
        dupOf = earlierKey;
      } else {
        seenFingerprints.set(fp, att.storage_key);
      }
    }

    const finalFlags = new Set(extracted.flags);
    if (isDuplicate) finalFlags.add('duplicate_content');
    if (sharedAcrossApps) {
      finalFlags.add('shared_file_detected');
      finalFlags.add('questionable');
    }

    // IMPORTANT: Never overwrite a human reviewer's existing review_status when re-analyzing!
    await pool.query(
      `INSERT INTO application_certificate_reviews (
        application_id, storage_key, file_name, content_sha256, review_status,
        analysis_status, certificate_type, event_or_org, achievement_or_position,
        event_date, department_relevance, relevance_reason, authenticity_indicators,
        flags, extracted_summary, is_duplicate, duplicate_of_storage_key, analyzed_at, analysis_error, updated_at
      ) VALUES ($1,$2,$3,$4,'unverified',$5,$6,$7,$8,$9,$10,$11,$12::jsonb,$13::jsonb,$14,$15,$16,now(),NULL,now())
      ON CONFLICT (application_id, storage_key) DO UPDATE SET
        file_name = EXCLUDED.file_name,
        content_sha256 = EXCLUDED.content_sha256,
        analysis_status = EXCLUDED.analysis_status,
        certificate_type = EXCLUDED.certificate_type,
        event_or_org = EXCLUDED.event_or_org,
        achievement_or_position = EXCLUDED.achievement_or_position,
        event_date = EXCLUDED.event_date,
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
        fileRow.file_name || att.file_name,
        sha256,
        extracted.readable ? 'analyzed' : 'unreadable',
        extracted.certificate_type,
        extracted.event_or_org,
        extracted.achievement_or_position,
        extracted.event_date,
        extracted.department_relevance,
        extracted.relevance_reason,
        JSON.stringify(extracted.authenticity_indicators),
        JSON.stringify(Array.from(finalFlags)),
        extracted.extracted_summary,
        isDuplicate,
        dupOf,
      ]
    );
  }

  const finalRes = await pool.query<Record<string, unknown>>(
    `SELECT * FROM application_certificate_reviews WHERE application_id = $1 ORDER BY created_at ASC`,
    [applicationId]
  );
  return finalRes.rows.map(normalizeReviewRow);
}
