import { Router } from 'express';
import { getPool, isDatabaseConfigured, withTransaction } from '../db/pool.ts';
import {
  generateApplicationCode,
  generateOpaqueToken,
  signHmacPayload,
  verifyHmacPayload,
} from '../services/crypto.ts';
import { inspectStoredCertificateFiles } from '../services/certificateAnalysis.ts';
import {
  attachAuthOptional,
  requireDbMiddleware,
  type AuthenticatedRequest,
} from '../middleware/auth.ts';
import {
  LEGAL_CONSENT_VERSION,
  computeAgeFromBirthDate,
  isNAValue,
  parseAndNormalizePhone,
  parseYesNo,
  validateChairIntakePayload,
  validateTeamIntakePayload,
} from '../../shared/intake.ts';
import {
  canonicalDepartmentForStorage,
  canHeadAccessApplication,
  hasPermission,
  isHrActor,
} from '../../shared/permissions.ts';
import type {
  ApplicationAttachmentRef,
  ConferenceApplication,
} from '../../shared/types.ts';

export const publicRouter = Router();

publicRouter.use(attachAuthOptional);

const ALLOWED_MIME_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'application/pdf',
]);
const MAX_UPLOAD_BYTES = 15 * 1024 * 1024; // 15 MiB practical Postgres BYTEA cap

const EMERGENCY_RELATIONSHIP_DB_VALUES: Record<string, string> = {
  'Parent / Guardian': 'parent_guardian',
  'Sibling': 'sibling',
  'Grandparent': 'grandparent',
  'Aunt / Uncle': 'aunt_uncle',
  'Other Relative': 'other_relative',
  'Other': 'other',
};

function normalizeEmergencyRelationship(value: unknown): string | null {
  const raw = String(value ?? '').trim();
  if (!raw) return null;
  return EMERGENCY_RELATIONSHIP_DB_VALUES[raw] ?? raw;
}

async function enforceFloodLimit(bucket: string, maxPerMinute: number): Promise<boolean> {
  const pool = getPool();
  const res = await pool.query<{ cnt: string }>(
    `SELECT COUNT(*)::text AS cnt
     FROM rate_limit_events
     WHERE bucket = $1 AND created_at > now() - interval '1 minute'`,
    [bucket]
  );
  if (Number(res.rows[0]?.cnt ?? '0') >= maxPerMinute) {
    return false;
  }
  await pool.query(`INSERT INTO rate_limit_events (bucket) VALUES ($1)`, [bucket]);
  return true;
}

// GET /api/public/overview
publicRouter.get('/overview', async (_req, res, next) => {
  try {
    if (!isDatabaseConfigured()) {
      res.json({
        dbConfigured: false,
        departments: [],
        settings: {},
        committees: [],
        scheduleDays: [],
        scheduleSessions: [],
        secretariat: [],
        announcements: [],
        documents: [],
        faqs: [],
        sponsors: [],
        customForms: [],
      });
      return;
    }

    const pool = getPool();
    const [
      deptRes,
      settingsRes,
      committeesRes,
      daysRes,
      sessionsRes,
      secRes,
      annRes,
      docsRes,
      faqRes,
      sponsorsRes,
      formsRes,
    ] = await Promise.all([
      pool.query(
        `SELECT id, slug, name, description, is_sectioned, has_public_intake, registration_open, updated_at
         FROM departments ORDER BY name ASC`
      ),
      pool.query(`SELECT key, value FROM settings`),
      pool.query(`SELECT * FROM committees WHERE published = true ORDER BY sort_order ASC, name ASC`),
      pool.query(`SELECT * FROM schedule_days WHERE published = true ORDER BY sort_order ASC`),
      pool.query(`SELECT * FROM schedule_sessions WHERE published = true ORDER BY sort_order ASC`),
      pool.query(`SELECT * FROM secretariat_members WHERE published = true ORDER BY sort_order ASC`),
      pool.query(
        `SELECT * FROM announcements WHERE published = true AND published_at <= now() ORDER BY published_at DESC`
      ),
      pool.query(`SELECT * FROM documents WHERE published = true ORDER BY sort_order ASC`),
      pool.query(`SELECT * FROM faqs WHERE published = true ORDER BY sort_order ASC`),
      pool.query(`SELECT * FROM sponsors WHERE published = true ORDER BY sort_order ASC`),
      pool.query(`SELECT id, slug, title, description, department_slug, is_open, fields FROM custom_forms WHERE is_open = true ORDER BY updated_at DESC`),
    ]);

    const settings: Record<string, unknown> = {};
    for (const row of settingsRes.rows) {
      settings[row.key] = row.value;
    }

    res.json({
      dbConfigured: true,
      departments: deptRes.rows,
      settings,
      committees: committeesRes.rows,
      scheduleDays: daysRes.rows,
      scheduleSessions: sessionsRes.rows,
      secretariat: secRes.rows,
      announcements: annRes.rows,
      documents: docsRes.rows,
      faqs: faqRes.rows,
      sponsors: sponsorsRes.rows,
      customForms: formsRes.rows,
    });
  } catch (err) {
    next(err);
  }
});

// POST /api/public/files/init-upload (signed upload ticket for open tracks)
publicRouter.post('/files/init-upload', requireDbMiddleware, async (req, res, next) => {
  try {
    const appType = String(req.body?.application_type ?? '').trim().toLowerCase();
    const fileName = String(req.body?.file_name ?? 'upload.bin')
      .replace(/[^a-zA-Z0-9._-]/g, '_')
      .slice(0, 80);
    const mimeType = String(req.body?.mime_type ?? '').trim().toLowerCase();
    const sizeBytes = Number(req.body?.size_bytes ?? 0);

    if (!['press', 'volunteers', 'security', 'chair'].includes(appType)) {
      res.status(400).json({ error: 'INVALID_TRACK', message: 'Invalid application track.' });
      return;
    }
    const normalizedMime = mimeType === 'image/jpg' ? 'image/jpeg' : mimeType;
    if (!ALLOWED_MIME_TYPES.has(normalizedMime)) {
      res.status(400).json({
        error: 'UNSUPPORTED_FILE_TYPE',
        message: 'Only PDF, JPG, JPEG, or PNG certificates are accepted.',
      });
      return;
    }
    if (!Number.isFinite(sizeBytes) || sizeBytes <= 0 || sizeBytes > MAX_UPLOAD_BYTES) {
      res.status(400).json({
        error: 'INVALID_FILE_SIZE',
        message: 'Attachment must be between 1 byte and 15 MiB.',
      });
      return;
    }

    const pool = getPool();
    if (appType === 'chair') {
      const chairSwitch = (
        await pool.query<{ value: unknown }>(
          `SELECT value FROM settings WHERE key = 'chair_registration_open' LIMIT 1`
        )
      ).rows[0];
      if (chairSwitch && (chairSwitch.value === false || chairSwitch.value === 'false')) {
        res.status(403).json({
          error: 'REGISTRATION_CLOSED',
          message: 'Chair applications are currently closed.',
        });
        return;
      }
    } else {
      const deptSlug = canonicalDepartmentForStorage(appType);
      const dept = (
        await pool.query<{ registration_open: boolean }>(
          `SELECT registration_open FROM departments WHERE slug = $1 LIMIT 1`,
          [deptSlug]
        )
      ).rows[0];
      const switchRes = (
        await pool.query<{ value: unknown }>(
          `SELECT value FROM settings WHERE key = $1 LIMIT 1`,
          [`team_${appType}_open`]
        )
      ).rows[0];
      const switchOpen = switchRes ? switchRes.value !== false && switchRes.value !== 'false' : true;
      if (!dept || !dept.registration_open || !switchOpen) {
        res.status(403).json({
          error: 'REGISTRATION_CLOSED',
          message: 'Applications for this department are currently closed.',
        });
        return;
      }
    }

    const storageKey = `${appType}/${new Date().toISOString().slice(0, 7)}/${generateOpaqueToken(8)}-${fileName}`;
    const uploadToken = signHmacPayload(
      {
        kind: 'public_file_upload',
        storageKey,
        appType,
        fileName,
        mimeType: normalizedMime,
        maxBytes: MAX_UPLOAD_BYTES,
      },
      600
    );

    res.json({
      storageKey,
      uploadUrl: `/api/public/files/upload?token=${encodeURIComponent(uploadToken)}`,
    });
  } catch (err) {
    next(err);
  }
});

// PUT /api/public/files/upload (stores binary attachment securely in Neon PostgreSQL)
publicRouter.put('/files/upload', requireDbMiddleware, async (req, res, next) => {
  try {
    const token = String(req.query.token ?? '');
    const claims = verifyHmacPayload<{
      kind: string;
      storageKey: string;
      appType: string;
      fileName: string;
      mimeType: string;
      maxBytes: number;
    }>(token);

    if (!claims || claims.kind !== 'public_file_upload') {
      res.status(403).json({ error: 'INVALID_UPLOAD_TOKEN', message: 'Upload token expired or invalid.' });
      return;
    }

    const chunks: Buffer[] = [];
    let total = 0;
    for await (const chunk of req) {
      const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
      total += buf.length;
      if (total > claims.maxBytes) {
        res.status(413).json({ error: 'FILE_TOO_LARGE', message: 'File exceeds maximum upload limit.' });
        return;
      }
      chunks.push(buf);
    }
    const content = Buffer.concat(chunks);
    if (content.length === 0) {
      res.status(400).json({ error: 'EMPTY_FILE', message: 'Uploaded file is empty.' });
      return;
    }

    await getPool().query(
      `INSERT INTO application_files (storage_key, application_type, file_name, mime_type, size_bytes, content)
       VALUES ($1, $2, $3, $4, $5, $6)
       ON CONFLICT (storage_key) DO NOTHING`,
      [claims.storageKey, claims.appType, claims.fileName, claims.mimeType, content.length, content]
    );

    const attachment: ApplicationAttachmentRef = {
      id: generateOpaqueToken(6),
      file_name: claims.fileName,
      mime_type: claims.mimeType,
      size_bytes: content.length,
      storage_key: claims.storageKey,
      uploaded_at: new Date().toISOString(),
    };

    res.json({ ok: true, attachment });
  } catch (err) {
    next(err);
  }
});

// GET /api/public/files/download?token=... (verified time-limited signed file download — strictly authenticated)
publicRouter.get('/files/download', requireDbMiddleware, async (req: AuthenticatedRequest, res, next) => {
  try {
    if (!req.effectiveActor) {
      res.status(401).json({
        error: 'UNAUTHORIZED',
        message: 'Authentication is required to access applicant files.',
      });
      return;
    }

    const token = String(req.query.token ?? '');
    const claims = verifyHmacPayload<{
      kind: string;
      storageKey: string;
      applicationId?: string;
      userId: string;
    }>(token);
    if (!claims || claims.kind !== 'signed_attachment_download') {
      res.status(403).json({ error: 'INVALID_DOWNLOAD_TOKEN', message: 'Download link expired or invalid.' });
      return;
    }

    const actor = req.effectiveActor;
    const isAdmin = actor.role === 'super_admin' || actor.role === 'admin';
    if (!isAdmin && claims.userId !== actor.user_id) {
      res.status(403).json({ error: 'FORBIDDEN', message: 'Signed attachment token belongs to a different reviewer.' });
      return;
    }
    if (!hasPermission(actor, 'applications.view', req.departments)) {
      res.status(403).json({ error: 'FORBIDDEN', message: 'Permission denied.' });
      return;
    }

    if (claims.applicationId && !isAdmin) {
      const appRow = (
        await getPool().query<ConferenceApplication>(
          `SELECT * FROM applications WHERE id = $1 LIMIT 1`,
          [claims.applicationId]
        )
      ).rows[0];
      if (!appRow) {
        res.status(404).json({ error: 'NOT_FOUND', message: 'Application not found.' });
        return;
      }
      const allowed =
        canHeadAccessApplication(actor, appRow).scopeMatch ||
        (isHrActor(actor, req.departments) &&
          ['media', 'press', 'security', 'volunteers'].includes(appRow.application_type));
      if (!allowed) {
        res.status(403).json({ error: 'FORBIDDEN', message: 'Access denied.' });
        return;
      }
    }

    const row = (
      await getPool().query<{ file_name: string; mime_type: string; content: Buffer }>(
        `SELECT file_name, mime_type, content FROM application_files WHERE storage_key = $1 LIMIT 1`,
        [claims.storageKey]
      )
    ).rows[0];
    if (!row) {
      res.status(404).json({ error: 'NOT_FOUND', message: 'Attachment not found.' });
      return;
    }

    res.setHeader('Content-Type', row.mime_type);
    res.setHeader('Content-Disposition', `inline; filename="${row.file_name}"`);
    res.setHeader('Cache-Control', 'private, no-store');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.send(row.content);
  } catch (err) {
    next(err);
  }
});

// POST /api/public/applications/team (Security / Media / Press / Volunteers)
publicRouter.post('/applications/team', requireDbMiddleware, async (req, res, next) => {
  try {
    if (String(req.body?.track ?? '').trim().toLowerCase() === 'media') {
      res.status(410).json({
        error: 'TRACK_RETIRED',
        message: 'Media applications are no longer accepted.',
      });
      return;
    }

    if (String(req.body?.website ?? '').trim()) {
      // Honeypot triggered: silent fake success
      res.status(201).json({ ok: true, application_code: 'LM-VERIFIED' });
      return;
    }

    const check = validateTeamIntakePayload(req.body ?? {});
    if (!check.valid) {
      res.status(400).json({ error: 'VALIDATION_FAILED', errors: check.errors });
      return;
    }

    const okRate = await enforceFloodLimit('team_intake', 20);
    if (!okRate) {
      res.status(429).json({
        error: 'RATE_LIMITED',
        message: 'Too many submissions this minute. Please wait briefly and try again.',
      });
      return;
    }

    const track = String(req.body.track).toLowerCase();
    const deptSlug = canonicalDepartmentForStorage(track);
    const pool = getPool();

    const deptRow = (
      await pool.query<{ id: string; registration_open: boolean }>(
        `SELECT id, registration_open FROM departments WHERE slug = $1 LIMIT 1`,
        [deptSlug]
      )
    ).rows[0];

    const switchRes = (
      await pool.query<{ value: unknown }>(
        `SELECT value FROM settings WHERE key = $1 LIMIT 1`,
        [`team_${track}_open`]
      )
    ).rows[0];
    const switchOpen = switchRes ? switchRes.value !== false && switchRes.value !== 'false' : true;

    if (!deptRow || !deptRow.registration_open || !switchOpen) {
      res.status(403).json({
        error: 'REGISTRATION_CLOSED',
        message: `Applications for ${track} are currently closed.`,
      });
      return;
    }

    const email = String(req.body.email).trim().toLowerCase();
    const phoneParsed = parseAndNormalizePhone(
      req.body.phone,
      req.body.phone_country || 'SA'
    );
    const emergencyParsed = parseAndNormalizePhone(
      req.body.emergency_phone,
      req.body.emergency_phone_country || 'SA'
    );
    const normalizedPhone = phoneParsed.valid ? phoneParsed.e164 : String(req.body.phone).trim();
    const normalizedEmergencyPhone = emergencyParsed.valid
      ? emergencyParsed.e164
      : String(req.body.emergency_phone).trim();
    const emergencyRelationship = normalizeEmergencyRelationship(req.body.emergency_contact_relationship);

    const code = generateApplicationCode('LM');
    const attachments: ApplicationAttachmentRef[] = Array.isArray(req.body.attachments)
      ? req.body.attachments.slice(0, 12)
      : [];
    const birthDateRaw = String(req.body.birth_date ?? '').trim() || null;
    const computedAge =
      computeAgeFromBirthDate(birthDateRaw) ??
      (Number.isFinite(Number(req.body.age)) ? Number(req.body.age) : null);

    const submittedAnswers =
      req.body.answers && typeof req.body.answers === 'object' ? { ...req.body.answers } : {};
    if (req.body.portfolio_url) {
      submittedAnswers.portfolio_url = String(req.body.portfolio_url).trim();
    }
    if (req.body.intake_version) {
      submittedAnswers.intake_version = req.body.intake_version;
    }

    const rawVolMed =
      track === 'volunteers'
        ? String(submittedAnswers.volunteer_medical_info ?? req.body.medical_details ?? '').trim()
        : '';
    if (track === 'volunteers') {
      submittedAnswers.volunteer_qualifications = String(
        submittedAnswers.volunteer_qualifications ?? ''
      ).trim();
      submittedAnswers.volunteer_pressure_handling = String(
        submittedAnswers.volunteer_pressure_handling ?? ''
      ).trim();
      submittedAnswers.volunteer_active_argument = String(
        submittedAnswers.volunteer_active_argument ?? ''
      ).trim();
      submittedAnswers.volunteer_questions_version = '2';
      // Q14 is sensitive medical data: store ONLY in application_medical, never in applications.answers
      delete submittedAnswers.volunteer_medical_info;
    }

    const rawMediaMed = String(submittedAnswers.media_medical_concerns ?? '').trim();
    const secAllergiesYes =
      track === 'security' && parseYesNo(submittedAnswers.security_allergies_has) === 'Yes';
    const rawSecAllergies = secAllergiesYes
      ? String(submittedAnswers.security_allergies_details ?? '').trim()
      : '';
    const volMedMeansNone =
      !rawVolMed || isNAValue(rawVolMed) || rawVolMed.toLowerCase() === 'no';
    const hasMedConditions =
      track === 'volunteers'
        ? !volMedMeansNone
        : Boolean(req.body.medical_has_conditions) ||
          (track === 'media' && Boolean(rawMediaMed) && !isNAValue(rawMediaMed)) ||
          secAllergiesYes;
    const medDetailsText =
      track === 'volunteers'
        ? rawVolMed
        : String(req.body.medical_details ?? '').trim() ||
          (track === 'media' && Boolean(rawMediaMed) && !isNAValue(rawMediaMed)
            ? rawMediaMed
            : '') ||
          rawSecAllergies;

    const inserted = await withTransaction(async (client) => {
      const dup = await client.query<{ id: string }>(
        `SELECT id FROM applications
         WHERE lower(application_type) = $1
           AND lower(email) = $2
           AND status IN ('pending', 'received', 'under_review')
         LIMIT 1`,
        [track, email]
      );
      if (dup.rows[0]) {
        return { duplicate: true as const };
      }

      const appRes = await client.query(
        `INSERT INTO applications (
          application_code, application_type, department_id, department_slug,
          applicant_name, email, phone, emergency_phone, emergency_contact_relationship, gender, institution,
          grade_or_year, birth_date, age, position, experience, statement, answers, attachments,
          status, privacy_policy_accepted, terms_accepted, legal_consent_version
        ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18::jsonb,$19::jsonb,'pending',true,true,$20)
        RETURNING id, application_code, application_type, department_slug, status, emergency_contact_relationship, created_at`,
        [
          code,
          track,
          deptRow.id,
          deptSlug,
          String(req.body.applicant_name).trim(),
          email,
          normalizedPhone,
          normalizedEmergencyPhone,
          emergencyRelationship,
          req.body.gender,
          String(req.body.institution).trim(),
          String(req.body.grade_or_year ?? '').trim() || null,
          birthDateRaw,
          computedAge,
          req.body.position ? String(req.body.position).trim() : 'Team Member',
          String(req.body.experience ?? '').trim() || null,
          String(req.body.statement ?? '').trim() || null,
          JSON.stringify(submittedAnswers),
          JSON.stringify(attachments),
          LEGAL_CONSENT_VERSION,
        ]
      );

      const appId = appRes.rows[0].id;
      await client.query(`SELECT set_config('app.allow_medical_insert', 'true', true)`);
      await client.query(
        `INSERT INTO application_medical (application_id, medical_has_conditions, medical_details)
         VALUES ($1, $2, $3)`,
        [appId, hasMedConditions, track === 'volunteers' ? medDetailsText : hasMedConditions ? medDetailsText : '']
      );

      return { duplicate: false as const, application: appRes.rows[0] };
    });

    if ('duplicate' in inserted && inserted.duplicate) {
      res.status(409).json({
        error: 'DUPLICATE_PENDING_APPLICATION',
        message: 'A pending application already exists for this email and track.',
      });
      return;
    }

    if (attachments.length > 0) {
      await inspectStoredCertificateFiles({
        pool: getPool(),
        applicationId: inserted.application.id,
        applicationType: track as 'press' | 'volunteers' | 'security',
        attachments,
      }).catch(() => {
        // Non-blocking: ranking still evaluates attachments directly from filename metadata.
      });
    }

    res.status(201).json({
      ok: true,
      application: inserted.application,
      application_code: inserted.application.application_code,
    });
  } catch (err) {
    next(err);
  }
});

// POST /api/public/applications/delegate
publicRouter.post('/applications/delegate', requireDbMiddleware, async (req, res, next) => {
  try {
    if (String(req.body?.website ?? '').trim()) {
      res.status(201).json({ ok: true, application_code: 'LMD-VERIFIED' });
      return;
    }

    const fullName = String(req.body?.full_name ?? '').trim();
    const email = String(req.body?.email ?? '').trim().toLowerCase();
    const institution = String(req.body?.institution ?? '').trim();
    const countryOrCity = String(req.body?.country_or_city ?? '').trim();
    const delegationType =
      req.body?.delegation_type === 'school_delegation'
        ? 'school_delegation'
        : 'single_delegate';
    const delegationSize =
      delegationType === 'school_delegation' ? Number(req.body?.delegation_size ?? 6) : 1;
    const tier = req.body?.tier === 'regular' ? 'regular' : 'early_bird';

    if (fullName.length < 2 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !institution) {
      res.status(400).json({
        error: 'VALIDATION_FAILED',
        message: 'Full name, valid email, and school/institution are required.',
      });
      return;
    }
    if (req.body?.privacy_policy_accepted !== true || req.body?.terms_accepted !== true) {
      res.status(400).json({
        error: 'CONSENT_REQUIRED',
        message: 'Privacy Policy and Terms & Conditions acceptance is required.',
      });
      return;
    }

    const okRate = await enforceFloodLimit('delegate_intake', 20);
    if (!okRate) {
      res.status(429).json({ error: 'RATE_LIMITED', message: 'Rate limit exceeded.' });
      return;
    }

    const pool = getPool();
    const settingsRes = await pool.query<{ key: string; value: unknown }>(
      `SELECT key, value FROM settings WHERE key IN ('registration_open', 'fee_early_bird', 'fee_regular')`
    );
    const settingsMap = Object.fromEntries(settingsRes.rows.map((r) => [r.key, r.value]));
    if (settingsMap.registration_open === false || settingsMap.registration_open === 'false') {
      res.status(403).json({
        error: 'REGISTRATION_CLOSED',
        message: 'Delegate registration is currently closed.',
      });
      return;
    }

    const unitFee =
      tier === 'early_bird'
        ? Number(settingsMap.fee_early_bird ?? 150)
        : Number(settingsMap.fee_regular ?? 200);
    const feeAmount = unitFee * Math.max(1, delegationSize);
    const dccDept = (
      await pool.query<{ id: string }>(`SELECT id FROM departments WHERE slug = 'dcc' LIMIT 1`)
    ).rows[0];

    const dup = await pool.query<{ id: string }>(
      `SELECT id FROM applications
       WHERE application_type = 'delegate' AND lower(email) = $1
         AND COALESCE(tier, 'early_bird') = $2
         AND status IN ('pending', 'received', 'under_review', 'accepted')
       LIMIT 1`,
      [email, tier]
    );
    if (dup.rows[0]) {
      res.status(409).json({
        error: 'DUPLICATE_DELEGATE',
        message: `A delegate application for ${tier.replace('_', ' ')} already exists for this email.`,
      });
      return;
    }

    const code = generateApplicationCode('LMD');
    const inserted = (
      await pool.query(
        `INSERT INTO applications (
          application_code, application_type, department_id, department_slug,
          applicant_name, email, institution, delegation_type, delegation_size,
          tier, fee_amount, payment_status, experience, statement, answers,
          status, privacy_policy_accepted, terms_accepted, legal_consent_version
        ) VALUES ($1,'delegate',$2,'dcc',$3,$4,$5,$6,$7,$8,$9,'unpaid',$10,$11,$12::jsonb,'pending',true,true,$13)
        RETURNING id, application_code, fee_amount, tier, status, created_at`,
        [
          code,
          dccDept?.id ?? null,
          fullName,
          email,
          institution,
          delegationType,
          delegationSize,
          tier,
          feeAmount,
          String(req.body?.experience ?? 'Experienced Delegate'),
          String(req.body?.motivation_note ?? '').trim() || null,
          JSON.stringify({
            country_or_city: countryOrCity,
            preferred_committee_id: req.body?.preferred_committee_id ?? 'tba',
          }),
          LEGAL_CONSENT_VERSION,
        ]
      )
    ).rows[0];

    res.status(201).json({
      ok: true,
      application: inserted,
      dossierCode: inserted.application_code,
    });
  } catch (err) {
    next(err);
  }
});

// POST /api/public/applications/chair
publicRouter.post('/applications/chair', requireDbMiddleware, async (req, res, next) => {
  try {
    if (String(req.body?.website ?? '').trim()) {
      res.status(201).json({ ok: true, application_code: 'LMC-VERIFIED' });
      return;
    }

    const check = validateChairIntakePayload(req.body ?? {});
    if (!check.valid) {
      res.status(400).json({
        error: 'VALIDATION_FAILED',
        message: Object.values(check.errors).join(' '),
        errors: check.errors,
      });
      return;
    }

    const fullName = String(req.body?.full_name ?? '').trim();
    const email = String(req.body?.email ?? '').trim().toLowerCase();
    const gender = req.body?.gender === 'female' ? 'female' : req.body?.gender === 'male' ? 'male' : null;
    const birthDateRaw = String(req.body?.birth_date ?? '').trim() || null;
    const computedAge =
      computeAgeFromBirthDate(birthDateRaw) ??
      (req.body?.age ? Number(req.body.age) : null);
    const gradeOrYear = String(req.body?.grade_or_year ?? '').trim() || null;
    const institution = String(req.body?.institution ?? '').trim();
    const phoneParsed = req.body?.phone
      ? parseAndNormalizePhone(req.body.phone, req.body?.phone_country || 'SA')
      : null;
    const emergencyParsed = req.body?.emergency_phone
      ? parseAndNormalizePhone(
          req.body.emergency_phone,
          req.body?.emergency_phone_country || 'SA'
        )
      : null;
    const phone = phoneParsed?.valid
      ? phoneParsed.e164
      : req.body?.phone
        ? String(req.body.phone).trim()
        : null;
    const emergencyPhone = emergencyParsed?.valid
      ? emergencyParsed.e164
      : req.body?.emergency_phone
        ? String(req.body.emergency_phone).trim()
        : null;
    const emergencyRelationship = normalizeEmergencyRelationship(req.body?.emergency_contact_relationship);
    const experience = String(req.body?.experience ?? '').trim();
    const statement = String(req.body?.statement ?? '').trim();
    const committees = String(req.body?.committee_preferences ?? '').trim();
    const attachments: ApplicationAttachmentRef[] = Array.isArray(req.body?.attachments)
      ? req.body.attachments.slice(0, 12)
      : [];

    const pool = getPool();
    const chairSwitch = (
      await pool.query<{ value: unknown }>(
        `SELECT value FROM settings WHERE key = 'chair_registration_open' LIMIT 1`
      )
    ).rows[0];
    if (chairSwitch && (chairSwitch.value === false || chairSwitch.value === 'false')) {
      res.status(403).json({
        error: 'CHAIR_CLOSED',
        message: 'Chair applications are currently closed.',
      });
      return;
    }

    const dccDept = (
      await pool.query<{ id: string }>(`SELECT id FROM departments WHERE slug = 'dcc' LIMIT 1`)
    ).rows[0];

    const dup = await pool.query<{ id: string }>(
      `SELECT id FROM applications
       WHERE application_type = 'chair' AND lower(email) = $1
         AND status IN ('pending', 'received', 'under_review')
       LIMIT 1`,
      [email]
    );
    if (dup.rows[0]) {
      res.status(409).json({
        error: 'DUPLICATE_CHAIR',
        message: 'A pending chair application already exists for this email.',
      });
      return;
    }

    const inserted = (
      await pool.query(
        `INSERT INTO applications (
          application_code, application_type, department_id, department_slug,
          applicant_name, email, phone, emergency_phone, emergency_contact_relationship, gender, institution,
          grade_or_year, birth_date, age, experience, statement,
          answers, attachments, status, privacy_policy_accepted, terms_accepted, legal_consent_version
        ) VALUES ($1,'chair',$2,'dcc',$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15::jsonb,$16::jsonb,'pending',true,true,$17)
        RETURNING id, application_code, status, created_at`,
        [
          generateApplicationCode('LMC'),
          dccDept?.id ?? null,
          fullName,
          email,
          phone,
          emergencyPhone,
          emergencyRelationship,
          gender,
          institution,
          gradeOrYear,
          birthDateRaw,
          computedAge,
          experience,
          statement,
          JSON.stringify({ committee_preferences: committees, intake_version: req.body?.intake_version ?? 2 }),
          JSON.stringify(attachments),
          LEGAL_CONSENT_VERSION,
        ]
      )
    ).rows[0];

    if (attachments.length > 0) {
      await inspectStoredCertificateFiles({
        pool: getPool(),
        applicationId: inserted.id,
        applicationType: 'chair',
        attachments,
      }).catch(() => {
        // Non-blocking: ranking still evaluates attachments directly from filename metadata.
      });
    }

    res.status(201).json({ ok: true, application: inserted, application_code: inserted.application_code });
  } catch (err) {
    next(err);
  }
});

// POST /api/public/inquiries
publicRouter.post('/inquiries', requireDbMiddleware, async (req, res, next) => {
  try {
    if (String(req.body?.website ?? '').trim()) {
      res.status(201).json({ ok: true });
      return;
    }
    const fullName = String(req.body?.full_name ?? '').trim();
    const email = String(req.body?.email ?? '').trim().toLowerCase();
    const subject = String(req.body?.subject ?? 'General Inquiry').trim();
    const message = String(req.body?.message ?? '').trim();

    if (fullName.length < 2 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || message.length < 5) {
      res.status(400).json({
        error: 'VALIDATION_FAILED',
        message: 'Name, valid email, and inquiry message are required.',
      });
      return;
    }

    const okRate = await enforceFloodLimit('public_inquiries', 10);
    if (!okRate) {
      res.status(429).json({ error: 'RATE_LIMITED', message: 'Too many inquiries per minute.' });
      return;
    }

    const row = (
      await getPool().query(
        `INSERT INTO inquiries (full_name, email, subject, message, status)
         VALUES ($1, $2, $3, $4, 'new')
         RETURNING id, created_at`,
        [fullName, email, subject, message]
      )
    ).rows[0];

    res.status(201).json({ ok: true, inquiry: row });
  } catch (err) {
    next(err);
  }
});

// POST /api/public/forms/:slug/submit (Custom Form Builder public submission)
publicRouter.post('/forms/:slug/submit', requireDbMiddleware, async (req, res, next) => {
  try {
    const pool = getPool();
    const form = (
      await pool.query<{ id: string; is_open: boolean }>(
        `SELECT id, is_open FROM custom_forms WHERE slug = $1 LIMIT 1`,
        [req.params.slug]
      )
    ).rows[0];
    if (!form || !form.is_open) {
      res.status(404).json({ error: 'FORM_NOT_OPEN', message: 'Form not found or closed.' });
      return;
    }
    const sub = (
      await pool.query(
        `INSERT INTO custom_form_submissions (form_id, answers)
         VALUES ($1, $2::jsonb)
         RETURNING id, submitted_at`,
        [form.id, JSON.stringify(req.body?.answers ?? {})]
      )
    ).rows[0];
    res.status(201).json({ ok: true, submission: sub });
  } catch (err) {
    next(err);
  }
});
