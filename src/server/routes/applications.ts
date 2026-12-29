import { Router } from 'express';
import { getPool, withTransaction } from '../db/pool.ts';
import { signHmacPayload } from '../services/crypto.ts';
import { syncQrPassForApplication } from '../services/qrService.ts';
import {
  attachAuthOptional,
  requireAuth,
  requirePermission,
  requireSuperAdmin,
  type AuthenticatedRequest,
} from '../middleware/auth.ts';
import {
  canHeadAccessApplication,
  canonicalDepartmentForStorage,
  cleanDecisionMakerName,
  hasPermission,
  isDccActor,
  isEbHeadActor,
  isHrActor,
  redactApplicationForHead,
  validateSpoofRequest,
} from '../../shared/permissions.ts';
import {
  analyzeApplicationCertificates,
  computeFileSha256,
  normalizeReviewRow,
} from '../services/certificateAnalysis.ts';
import type {
  ApplicationStatus,
  CertificateReviewRecord,
  CertificateReviewStatus,
  ConferenceApplication,
  HeadRecommendation,
} from '../../shared/types.ts';

import type pg from 'pg';

async function syncApplicantAccountAccess(client: pg.PoolClient, email: string): Promise<void> {
  // A staff account stays enabled only while at least one application for this
  // email is accepted. This also handles applicants with multiple tracks.
  const updated = await client.query<{ user_id: string; is_active: boolean }>(
    `UPDATE profiles p
     SET is_active = EXISTS (
           SELECT 1 FROM applications a
           WHERE lower(a.email) = lower(p.email) AND a.status = 'accepted'
         ),
         updated_at = now()
     WHERE lower(p.email) = lower($1) AND p.role = 'staff'
     RETURNING user_id, is_active`,
    [email]
  );

  const inactiveUserIds = updated.rows.filter((row) => !row.is_active).map((row) => row.user_id);
  if (inactiveUserIds.length > 0) {
    await client.query(
      `UPDATE sessions
       SET revoked_at = now()
       WHERE user_id = ANY($1::uuid[]) AND revoked_at IS NULL`,
      [inactiveUserIds]
    );
  }
}

export const applicationsRouter = Router();

applicationsRouter.use(attachAuthOptional);
applicationsRouter.use(requireAuth);

// GET /api/applications
applicationsRouter.get('/', async (req: AuthenticatedRequest, res, next) => {
  try {
    const actor = req.effectiveActor!;
    const pool = getPool();
    const scopeMode = String(req.query.scope ?? '').trim();

    const isGlobalAdmin = actor.role === 'super_admin' || actor.role === 'admin';
    const isHr = isHrActor(actor, req.departments);
    const canViewHeadMedical =
      !isGlobalAdmin &&
      !isHr &&
      isEbHeadActor(actor) &&
      hasPermission(actor, 'applications.view_confidential', req.departments);
    const includeMedical =
      (isGlobalAdmin && hasPermission(actor, 'applications.view_confidential', req.departments)) ||
      canViewHeadMedical;

    const rowsRes = includeMedical
      ? await withTransaction(async (client) => {
          await client.query(`SELECT set_config('app.actor_role', $1, true)`, [actor.role]);
          await client.query(
            `SELECT set_config('app.allow_scoped_medical', $1, true)`,
            [canViewHeadMedical ? 'true' : 'false']
          );
          return client.query<ConferenceApplication>(
            `SELECT a.*, m.medical_has_conditions, m.medical_details,
                    (
                      EXISTS (SELECT 1 FROM users u WHERE lower(u.email) = lower(a.email))
                      OR EXISTS (
                        SELECT 1 FROM hr_signup_invites hi
                        WHERE hi.application_id = a.id AND hi.claimed_at IS NOT NULL
                      )
                    ) AS has_registered_account,
                    COALESCE(
                      (SELECT hi.claimed_at FROM hr_signup_invites hi WHERE hi.application_id = a.id AND hi.claimed_at IS NOT NULL LIMIT 1),
                      (SELECT u.created_at FROM users u WHERE lower(u.email) = lower(a.email) LIMIT 1)
                    ) AS registered_at
             FROM applications a
             LEFT JOIN application_medical m ON m.application_id = a.id
             ORDER BY a.created_at DESC`
          );
        })
      : await pool.query<ConferenceApplication>(
          `SELECT a.*,
                  (
                    EXISTS (SELECT 1 FROM users u WHERE lower(u.email) = lower(a.email))
                    OR EXISTS (
                      SELECT 1 FROM hr_signup_invites hi
                      WHERE hi.application_id = a.id AND hi.claimed_at IS NOT NULL
                    )
                  ) AS has_registered_account,
                  COALESCE(
                    (SELECT hi.claimed_at FROM hr_signup_invites hi WHERE hi.application_id = a.id AND hi.claimed_at IS NOT NULL LIMIT 1),
                    (SELECT u.created_at FROM users u WHERE lower(u.email) = lower(a.email) LIMIT 1)
                  ) AS registered_at
           FROM applications a
           ORDER BY a.created_at DESC`
        );

    const stripAllMedical = (row: ConferenceApplication): ConferenceApplication => {
      const {
        medical_has_conditions: _medFlag,
        medical_details: _medDetails,
        ...rest
      } = row;
      if (
        !rest.answers ||
        typeof rest.answers !== 'object' ||
        (!('media_medical_concerns' in rest.answers) &&
          !('volunteer_medical_info' in rest.answers))
      ) {
        return rest;
      }
      const {
        media_medical_concerns: _m,
        volunteer_medical_info: _v,
        ...safeAnswers
      } = rest.answers;
      return { ...rest, answers: safeAnswers };
    };

    const attachCertificateReviews = async (
      rows: ConferenceApplication[]
    ): Promise<ConferenceApplication[]> => {
      if (rows.length === 0) return rows;
      const appIds = rows.map((r) => r.id);
      const revRes = await pool.query<Record<string, unknown>>(
        `SELECT * FROM application_certificate_reviews
         WHERE application_id = ANY($1::uuid[])
         ORDER BY created_at ASC`,
        [appIds]
      );
      const byApp = new Map<string, CertificateReviewRecord[]>();
      for (const raw of revRes.rows) {
        const rec = normalizeReviewRow(raw);
        const list = byApp.get(rec.application_id) || [];
        list.push(rec);
        byApp.set(rec.application_id, list);
      }
      return rows.map((row) => ({
        ...row,
        certificate_reviews: byApp.get(row.id) || [],
      }));
    };

    const allRows = rowsRes.rows;

    // 1. Admin / Super Admin (except when impersonating via Test Mode, because effectiveActor becomes department_head!)
    if (isGlobalAdmin) {
      const adminRows = includeMedical ? allRows : allRows.map(stripAllMedical);
      const filtered =
        scopeMode === 'recommended'
          ? adminRows.filter((a) => Boolean(a.head_recommendation))
          : adminRows;
      res.json({ applications: await attachCertificateReviews(filtered) });
      return;
    }

    // 2. HR Head / HR EB -> Accepted roster (cross-dept & cross-gender), strictly zero medical data
    if (isHr) {
      const hrRows = (
        scopeMode === 'hr_roster'
          ? allRows.filter((a) => ['media', 'press', 'security', 'volunteers'].includes(a.application_type))
          : scopeMode === 'hr_accepted'
            ? allRows.filter((a) => a.status === 'accepted')
            : allRows.filter((a) =>
                ['accepted', 'rejected', 'waitlisted'].includes(a.status)
              )
      ).map(stripAllMedical);
      res.json({ applications: await attachCertificateReviews(hrRows) });
      return;
    }

    // 3. DCC Head -> Delegates & Chairs ONLY (zero team registrations)
    if (
      isDccActor(actor, req.departments) &&
      canonicalDepartmentForStorage(actor.department_slug) === 'dcc'
    ) {
      const dccRows = allRows
        .filter((a) => a.application_type === 'delegate' || a.application_type === 'chair')
        .map((a) => (canViewHeadMedical ? a : stripAllMedical(a)));
      res.json({ applications: await attachCertificateReviews(dccRows) });
      return;
    }

    // 4. Operational Department Heads & Co-Heads (media_press / security / volunteers) -> department-scoped visibility.
    // Heads of both genders can view all statuses and applicants in their own department (Media & Press merged); recommendations remain pending-only.
    if (isEbHeadActor(actor)) {
      const visible = allRows
        .filter((a) => canHeadAccessApplication(actor, a).scopeMatch)
        .map((a) => redactApplicationForHead(a, { includeMedical: canViewHeadMedical }));
      res.json({ applications: await attachCertificateReviews(visible) });
      return;
    }

    res.status(403).json({
      error: 'FORBIDDEN',
      message: 'Your role does not permit viewing conference applications.',
    });
  } catch (err) {
    next(err);
  }
});

// POST /api/applications/:id/recommend (Head Stage 1 review, strict probe-safe lock)
applicationsRouter.post('/:id/recommend', async (req: AuthenticatedRequest, res, next) => {
  try {
    const actor = req.effectiveActor!;
    const recommendation = req.body?.head_recommendation as HeadRecommendation;
    const headNotes = String(req.body?.head_notes ?? '').trim();

    if (recommendation !== 'recommend_accept' && recommendation !== 'recommend_reject') {
      res.status(400).json({
        error: 'INVALID_RECOMMENDATION',
        message: 'Recommendation must be recommend_accept or recommend_reject.',
      });
      return;
    }

    const pool = getPool();
    const existing = (
      await pool.query<ConferenceApplication>(
        `SELECT * FROM applications WHERE id = $1 LIMIT 1`,
        [req.params.id]
      )
    ).rows[0];

    if (!existing) {
      res.status(404).json({ error: 'NOT_FOUND', message: 'Application not found.' });
      return;
    }

    // Evaluate scope BEFORE pending status check to prevent status probing!
    const access = canHeadAccessApplication(actor, existing);
    if (!access.scopeMatch) {
      res.status(403).json({
        error: 'FORBIDDEN',
        message: 'Application is outside your department scope.',
      });
      return;
    }
    if (!access.editable) {
      res.status(409).json({
        error: 'DECISION_LOCKED',
        message: 'Application is no longer available for Head review.',
      });
      return;
    }

    const updated = await withTransaction(async (client) => {
      const appRes = await client.query<ConferenceApplication>(
        `UPDATE applications
         SET head_recommendation = $2,
             head_notes = $3,
             recommended_by = $4,
             recommended_by_name = $5,
             recommended_at = now(),
             updated_at = now()
         WHERE id = $1 AND status IN ('pending', 'received')
         RETURNING *`,
        [
          existing.id,
          recommendation,
          headNotes || null,
          actor.user_id,
          actor.full_name,
        ]
      );
      if (!appRes.rows[0]) return null;

      await client.query(
        `INSERT INTO staffing_decisions (
          registration_id, department, section, role_title, head_decision, head_notes, head_user_id, head_submitted_at
        ) VALUES ($1,$2,$3,$4,$5,$6,$7,now())`,
        [
          existing.id,
          existing.department_slug,
          existing.gender,
          existing.position || existing.application_type,
          recommendation,
          headNotes || null,
          actor.user_id,
        ]
      );

      const includeHeadMedical =
        existing.application_type !== 'volunteers' &&
        !isHrActor(actor, req.departments) &&
        hasPermission(actor, 'applications.view_confidential', req.departments);
      return redactApplicationForHead(appRes.rows[0], { includeMedical: includeHeadMedical });
    });

    if (!updated) {
      res.status(409).json({
        error: 'DECISION_LOCKED',
        message: 'Application is no longer available for Head review.',
      });
      return;
    }

    res.json({ ok: true, application: updated });
  } catch (err) {
    next(err);
  }
});

// GET /api/applications/:id/attachment?storage_key=... (Authenticated private attachment stream)
applicationsRouter.get('/:id/attachment', async (req: AuthenticatedRequest, res, next) => {
  try {
    const actor = req.effectiveActor!;
    const storageKey = String(req.query.storage_key ?? '').trim();
    if (!storageKey) {
      res.status(400).json({ error: 'MISSING_KEY', message: 'storage_key is required.' });
      return;
    }

    const pool = getPool();
    const appRow = (
      await pool.query<ConferenceApplication>(
        `SELECT * FROM applications WHERE id = $1 LIMIT 1`,
        [req.params.id]
      )
    ).rows[0];
    if (!appRow) {
      res.status(404).json({ error: 'NOT_FOUND', message: 'Application not found.' });
      return;
    }

    const attachments = Array.isArray(appRow.attachments) ? appRow.attachments : [];
    if (!attachments.some((a) => a.storage_key === storageKey)) {
      res.status(404).json({ error: 'ATTACHMENT_NOT_FOUND', message: 'Attachment not linked.' });
      return;
    }

    const isAdmin = actor.role === 'super_admin' || actor.role === 'admin';
    const isTeamTrack = ['media', 'press', 'security', 'volunteers'].includes(appRow.application_type);
    const isCouncilTrack = appRow.application_type === 'delegate' || appRow.application_type === 'chair';
    const allowed =
      isAdmin ||
      canHeadAccessApplication(actor, appRow).scopeMatch ||
      (isHrActor(actor, req.departments) && isTeamTrack) ||
      (isDccActor(actor, req.departments) && isCouncilTrack);

    if (!allowed) {
      res.status(403).json({ error: 'FORBIDDEN', message: 'Access denied.' });
      return;
    }

    const fileRow = (
      await pool.query<{ file_name: string; mime_type: string; content: Buffer }>(
        `SELECT file_name, mime_type, content FROM application_files WHERE storage_key = $1 LIMIT 1`,
        [storageKey]
      )
    ).rows[0];
    if (!fileRow) {
      res.status(404).json({ error: 'FILE_NOT_FOUND', message: 'Attachment file not found.' });
      return;
    }

    const safeDownloadName = String(fileRow.file_name || 'attachment')
      .replace(/[\r\n"]/g, '_')
      .slice(0, 120);
    res.setHeader('Content-Type', fileRow.mime_type || 'application/octet-stream');
    res.setHeader('Content-Disposition', `inline; filename="${safeDownloadName}"`);
    res.setHeader('Cache-Control', 'private, no-store');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.send(fileRow.content);
  } catch (err) {
    next(err);
  }
});

// POST /api/applications/:id/certificates/analyze (Inspect actual uploaded certificate files in storage)
applicationsRouter.post('/:id/certificates/analyze', async (req: AuthenticatedRequest, res, next) => {
  try {
    const actor = req.effectiveActor!;
    const isAdmin = actor.role === 'super_admin' || actor.role === 'admin';
    const isCoHead = actor.eb_rank === 'co_head';
    const pool = getPool();

    const appRow = (
      await pool.query<ConferenceApplication>(
        `SELECT * FROM applications WHERE id = $1 LIMIT 1`,
        [req.params.id]
      )
    ).rows[0];
    if (!appRow) {
      res.status(404).json({ error: 'NOT_FOUND', message: 'Application not found.' });
      return;
    }

    const isCouncilTrack =
      appRow.application_type === 'delegate' || appRow.application_type === 'chair';
    const headScoped = isEbHeadActor(actor) && canHeadAccessApplication(actor, appRow).scopeMatch;
    const dccScoped = isDccActor(actor, req.departments) && isCouncilTrack;

    if (!isAdmin && (!headScoped && !dccScoped || isCoHead)) {
      res.status(403).json({
        error: 'FORBIDDEN',
        message: isCoHead
          ? 'Co-Heads have read-only access to certificate analysis.'
          : 'You do not have permission to analyze certificates for this application.',
      });
      return;
    }

    const attachments = Array.isArray(appRow.attachments) ? appRow.attachments : [];
    const targetStorageKey = req.body?.storage_key
      ? String(req.body.storage_key).trim()
      : null;

    if (targetStorageKey && !attachments.some((a) => a.storage_key === targetStorageKey)) {
      res.status(404).json({
        error: 'ATTACHMENT_NOT_FOUND',
        message: 'Specified attachment is not linked to this application.',
      });
      return;
    }

    if (attachments.length === 0) {
      res.json({ ok: true, certificate_reviews: [] });
      return;
    }

    const reviews = await analyzeApplicationCertificates({
      pool,
      applicationId: appRow.id,
      applicationType: appRow.application_type,
      applicantName: appRow.applicant_name,
      attachments,
      targetStorageKey,
    });

    res.json({ ok: true, certificate_reviews: reviews });
  } catch (err) {
    const typed = err as Error & { statusCode?: number; code?: string; status?: number };
    const statusCode = typed.statusCode || typed.status;
    if (statusCode === 503 || statusCode === 429 || statusCode === 403 || statusCode === 400) {
      res.status(statusCode).json({
        error: typed.code || 'ANALYSIS_ERROR',
        message:
          statusCode === 429
            ? 'Document analysis quota reached. Please try again shortly or check your API key billing tier in Settings > Secrets.'
            : typed.message || 'Unable to analyze uploaded certificate.',
      });
      return;
    }
    next(err);
  }
});

// PATCH /api/applications/:id/certificates/review (Mark an uploaded certificate Verified / Rejected / Needs Review)
applicationsRouter.patch('/:id/certificates/review', async (req: AuthenticatedRequest, res, next) => {
  try {
    const actor = req.effectiveActor!;
    const isAdmin = actor.role === 'super_admin' || actor.role === 'admin';
    const isCoHead = actor.eb_rank === 'co_head';
    const storageKey = String(req.body?.storage_key ?? '').trim();
    const reviewStatus = String(req.body?.review_status ?? '').trim() as CertificateReviewStatus;
    const reviewerNotes =
      req.body?.reviewer_notes !== undefined
        ? String(req.body.reviewer_notes).trim().slice(0, 1000)
        : undefined;

    if (!storageKey) {
      res.status(400).json({ error: 'MISSING_KEY', message: 'storage_key is required.' });
      return;
    }
    if (!['verified', 'rejected', 'needs_review', 'unverified'].includes(reviewStatus)) {
      res.status(400).json({
        error: 'INVALID_REVIEW_STATUS',
        message: 'review_status must be verified, rejected, needs_review, or unverified.',
      });
      return;
    }

    const pool = getPool();
    const appRow = (
      await pool.query<ConferenceApplication>(
        `SELECT * FROM applications WHERE id = $1 LIMIT 1`,
        [req.params.id]
      )
    ).rows[0];
    if (!appRow) {
      res.status(404).json({ error: 'NOT_FOUND', message: 'Application not found.' });
      return;
    }

    const isCouncilTrack =
      appRow.application_type === 'delegate' || appRow.application_type === 'chair';
    const headScoped = isEbHeadActor(actor) && canHeadAccessApplication(actor, appRow).scopeMatch;
    const dccScoped = isDccActor(actor, req.departments) && isCouncilTrack;

    if (!isAdmin && (!headScoped && !dccScoped || isCoHead)) {
      res.status(403).json({
        error: 'FORBIDDEN',
        message: isCoHead
          ? 'Co-Heads cannot change certificate verification status.'
          : 'You do not have permission to review certificates for this application.',
      });
      return;
    }

    const attachments = Array.isArray(appRow.attachments) ? appRow.attachments : [];
    const targetAttachment = attachments.find((a) => a.storage_key === storageKey);
    if (!targetAttachment) {
      res.status(404).json({
        error: 'ATTACHMENT_NOT_FOUND',
        message: 'Specified attachment is not linked to this application.',
      });
      return;
    }

    // Ensure content SHA-256 and same-app duplicate detection are populated even if AI scan wasn't run yet.
    const fileRes = await pool.query<{ content: Buffer; file_name: string }>(
      `SELECT content, file_name FROM application_files WHERE storage_key = $1 LIMIT 1`,
      [storageKey]
    );
    const sha256 =
      fileRes.rows[0]?.content && fileRes.rows[0].content.length > 0
        ? computeFileSha256(fileRes.rows[0].content)
        : null;
    const fileName = fileRes.rows[0]?.file_name || targetAttachment.file_name;

    let isDuplicate = false;
    let duplicateOfKey: string | null = null;
    if (sha256) {
      const dupRes = await pool.query<{ storage_key: string }>(
        `SELECT storage_key FROM application_certificate_reviews
         WHERE application_id = $1 AND content_sha256 = $2 AND storage_key <> $3
         ORDER BY created_at ASC
         LIMIT 1`,
        [appRow.id, sha256, storageKey]
      );
      if (dupRes.rows[0]) {
        isDuplicate = true;
        duplicateOfKey = dupRes.rows[0].storage_key;
      }
    }

    const reviewerName = cleanDecisionMakerName(actor.full_name) || actor.email;
    const isReset = reviewStatus === 'unverified';

    const upRes = await pool.query<Record<string, unknown>>(
      `INSERT INTO application_certificate_reviews (
        application_id, storage_key, file_name, content_sha256, review_status,
        is_duplicate, duplicate_of_storage_key, flags,
        reviewer_notes, reviewed_by, reviewed_by_name, reviewed_at, updated_at
      ) VALUES (
        $1, $2, $3, $4, $5,
        $6, $7, $8::jsonb,
        $9, $10, $11, CASE WHEN $12::boolean THEN NULL ELSE now() END, now()
      )
      ON CONFLICT (application_id, storage_key) DO UPDATE SET
        file_name = EXCLUDED.file_name,
        content_sha256 = COALESCE(application_certificate_reviews.content_sha256, EXCLUDED.content_sha256),
        review_status = EXCLUDED.review_status,
        is_duplicate = CASE WHEN EXCLUDED.is_duplicate THEN true ELSE application_certificate_reviews.is_duplicate END,
        duplicate_of_storage_key = COALESCE(application_certificate_reviews.duplicate_of_storage_key, EXCLUDED.duplicate_of_storage_key),
        reviewer_notes = CASE WHEN $13::boolean THEN EXCLUDED.reviewer_notes ELSE application_certificate_reviews.reviewer_notes END,
        reviewed_by = CASE WHEN $12::boolean THEN NULL ELSE EXCLUDED.reviewed_by END,
        reviewed_by_name = CASE WHEN $12::boolean THEN NULL ELSE EXCLUDED.reviewed_by_name END,
        reviewed_at = CASE WHEN $12::boolean THEN NULL ELSE now() END,
        updated_at = now()
      RETURNING *`,
      [
        appRow.id,
        storageKey,
        fileName,
        sha256,
        reviewStatus,
        isDuplicate,
        duplicateOfKey,
        JSON.stringify(isDuplicate ? ['duplicate_content'] : []),
        reviewerNotes ?? null,
        isReset ? null : actor.user_id,
        isReset ? null : reviewerName,
        isReset,
        reviewerNotes !== undefined,
      ]
    );

    const allRes = await pool.query<Record<string, unknown>>(
      `SELECT * FROM application_certificate_reviews WHERE application_id = $1 ORDER BY created_at ASC`,
      [appRow.id]
    );

    res.json({
      ok: true,
      certificate_review: normalizeReviewRow(upRes.rows[0]),
      certificate_reviews: allRes.rows.map(normalizeReviewRow),
    });
  } catch (err) {
    next(err);
  }
});

// POST /api/applications/:id/sign-attachment (Probe-safe signed download URL)
applicationsRouter.post('/:id/sign-attachment', async (req: AuthenticatedRequest, res, next) => {
  try {
    const actor = req.effectiveActor!;
    const storageKey = String(req.body?.storage_key ?? '').trim();
    if (!storageKey) {
      res.status(400).json({ error: 'MISSING_KEY', message: 'storage_key is required.' });
      return;
    }

    const appRow = (
      await getPool().query<ConferenceApplication>(
        `SELECT * FROM applications WHERE id = $1 LIMIT 1`,
        [req.params.id]
      )
    ).rows[0];
    if (!appRow) {
      res.status(404).json({ error: 'NOT_FOUND', message: 'Application not found.' });
      return;
    }

    const attachments = Array.isArray(appRow.attachments) ? appRow.attachments : [];
    if (!attachments.some((a) => a.storage_key === storageKey)) {
      res.status(404).json({ error: 'ATTACHMENT_NOT_FOUND', message: 'Attachment not linked.' });
      return;
    }

    const isAdmin = actor.role === 'super_admin' || actor.role === 'admin';
    if (!isAdmin) {
      const check = canHeadAccessApplication(actor, appRow);
      const hrAllowed =
        isHrActor(actor, req.departments) &&
        ['media', 'press', 'security', 'volunteers'].includes(appRow.application_type);
      const dccAllowed =
        isDccActor(actor, req.departments) &&
        (appRow.application_type === 'delegate' || appRow.application_type === 'chair');
      if (!check.scopeMatch && !hrAllowed && !dccAllowed) {
        res.status(403).json({ error: 'FORBIDDEN', message: 'Access denied.' });
        return;
      }
    }

    const downloadToken = signHmacPayload(
      {
        kind: 'signed_attachment_download',
        storageKey,
        applicationId: appRow.id,
        userId: actor.user_id,
      },
      300
    );

    res.json({
      signedUrl: `/api/public/files/download?token=${encodeURIComponent(downloadToken)}`,
      expiresInSeconds: 300,
    });
  } catch (err) {
    next(err);
  }
});

// PATCH /api/applications/:id/decision (Admin Stage 2 decision lock + optimistic concurrency)
applicationsRouter.patch('/:id/decision', async (req: AuthenticatedRequest, res, next) => {
  try {
    const actor = req.effectiveActor!;
    const nextStatus = String(req.body?.status ?? '') as ApplicationStatus;
    const reviewNotes =
      req.body?.review_notes !== undefined ? String(req.body.review_notes) : null;
    const expectedStatus = req.body?.expected_status
      ? String(req.body.expected_status)
      : undefined;

    if (!['accepted', 'rejected', 'waitlisted', 'under_review', 'pending'].includes(nextStatus)) {
      res.status(400).json({ error: 'INVALID_STATUS', message: 'Unsupported target status.' });
      return;
    }

    const isAdminOrSuper = actor.role === 'super_admin' || actor.role === 'admin';
    const isDcc = isDccActor(actor, req.departments);

    const existing = (
      await getPool().query<ConferenceApplication>(
        `SELECT * FROM applications WHERE id = $1 LIMIT 1`,
        [req.params.id]
      )
    ).rows[0];
    if (!existing) {
      res.status(404).json({ error: 'NOT_FOUND', message: 'Application not found.' });
      return;
    }

    if (!isAdminOrSuper) {
      if (!(isDcc && existing.application_type === 'delegate')) {
        res.status(403).json({
          error: 'FORBIDDEN',
          message: 'Only Admins can finalize staff or chair decisions.',
        });
        return;
      }
    }

    if (expectedStatus && existing.status !== expectedStatus) {
      res.status(409).json({
        error: 'CONCURRENT_UPDATE',
        message: 'Application was already updated by another reviewer. Refresh to view changes.',
      });
      return;
    }

    // Two-Stage Decision Lock: non-Super-Admin cannot overwrite another reviewer's finalized decision
    if (
      actor.role !== 'super_admin' &&
      (existing.status === 'accepted' || existing.status === 'rejected') &&
      existing.decision_by &&
      existing.decision_by !== actor.user_id
    ) {
      res.status(403).json({
        error: 'DECISION_OWNED_BY_ANOTHER_ADMIN',
        message: `Locked: already finalized by ${cleanDecisionMakerName(existing.decision_by_name) || 'another Admin'}. Super Admin override required.`,
      });
      return;
    }

    const updated = await withTransaction(async (client) => {
      const isClearToPending = nextStatus === 'pending';
      const decisionBy = isClearToPending ? null : actor.user_id;
      const decisionByName = isClearToPending ? null : cleanDecisionMakerName(actor.full_name);

      const appRes = await client.query<ConferenceApplication>(
        `UPDATE applications
         SET status = $2,
             decision_by = $3,
             decision_by_name = $4,
             decision_at = CASE WHEN $5::boolean THEN NULL ELSE now() END,
             admin_decision_notes = COALESCE($6, admin_decision_notes),
             review_notes = COALESCE($6, review_notes),
             updated_at = now()
         WHERE id = $1 AND status = $7
         RETURNING *`,
        [
          existing.id,
          nextStatus,
          decisionBy,
          decisionByName,
          isClearToPending,
          reviewNotes,
          existing.status,
        ]
      );
      if (!appRes.rows[0]) return null;

      await client.query(
        `UPDATE staffing_decisions
         SET admin_decision = $2, admin_notes = COALESCE($3, admin_notes), admin_reviewed_by = $4, admin_reviewed_at = now(), updated_at = now()
         WHERE registration_id = $1`,
        [existing.id, nextStatus, reviewNotes, actor.user_id]
      );

      await syncQrPassForApplication(client, {
        applicationId: existing.id,
        fullName: existing.applicant_name,
        email: existing.email,
        roleLabel: existing.position || existing.application_type,
        departmentSlug: existing.department_slug,
        section: existing.gender,
        active: nextStatus === 'accepted',
      });
      await syncApplicantAccountAccess(client, existing.email);

      await client.query(
        `INSERT INTO notifications (user_id, category, title, body)
         VALUES (NULL, 'application', $1, $2)`,
        [
          `Application ${nextStatus}: ${existing.applicant_name}`,
          `${existing.application_code} (${existing.application_type}) marked ${nextStatus} by ${decisionByName ?? actor.full_name}.`,
        ]
      );

      return appRes.rows[0];
    });

    if (!updated) {
      res.status(409).json({
        error: 'CONCURRENT_UPDATE',
        message: 'Concurrent update detected. Please refresh.',
      });
      return;
    }

    res.json({ ok: true, application: updated });
  } catch (err) {
    next(err);
  }
});

// POST /api/applications/:id/override (Super Admin Override with mandatory reason >= 8 chars)
applicationsRouter.post(
  '/:id/override',
  requireSuperAdmin,
  async (req: AuthenticatedRequest, res, next) => {
    try {
      const actor = req.authUser!;
      const nextStatus = String(req.body?.status ?? '') as ApplicationStatus;
      const reason = String(req.body?.reason ?? '').trim();

      if (!['accepted', 'rejected', 'waitlisted', 'pending'].includes(nextStatus)) {
        res.status(400).json({ error: 'INVALID_STATUS', message: 'Invalid target status.' });
        return;
      }
      if (reason.length < 8) {
        res.status(400).json({
          error: 'REASON_TOO_SHORT',
          message: 'Override rationale must be at least 8 characters.',
        });
        return;
      }

      const result = await withTransaction(async (client) => {
        const cur = (
          await client.query<ConferenceApplication>(
            `SELECT * FROM applications WHERE id = $1 FOR UPDATE`,
            [req.params.id]
          )
        ).rows[0];
        if (!cur) return null;

        const cleanName = cleanDecisionMakerName(actor.full_name);
        const appRes = await client.query<ConferenceApplication>(
          `UPDATE applications
           SET status = $2,
               decision_by = CASE WHEN $2 = 'pending' THEN NULL ELSE $3::uuid END,
               decision_by_name = CASE WHEN $2 = 'pending' THEN NULL ELSE $4 END,
               decision_at = CASE WHEN $2 = 'pending' THEN NULL ELSE now() END,
               admin_decision_notes = COALESCE($5, admin_decision_notes),
               updated_at = now()
           WHERE id = $1
           RETURNING *`,
          [cur.id, nextStatus, actor.user_id, cleanName, reason]
        );

        await client.query(
          `INSERT INTO application_decision_overrides (
            application_id, previous_status, new_status, reason, actor_user_id, actor_name,
            is_spoof, previous_decision_by, previous_decision_by_name
          ) VALUES ($1,$2,$3,$4,$5,$6,false,$7,$8)`,
          [
            cur.id,
            cur.status,
            nextStatus,
            reason,
            actor.user_id,
            cleanName,
            cur.decision_by,
            cur.decision_by_name,
          ]
        );

        await syncQrPassForApplication(client, {
          applicationId: cur.id,
          fullName: cur.applicant_name,
          email: cur.email,
          roleLabel: cur.position || cur.application_type,
          departmentSlug: cur.department_slug,
          section: cur.gender,
          active: nextStatus === 'accepted',
        });
        await syncApplicantAccountAccess(client, cur.email);

        return appRes.rows[0];
      });

      if (!result) {
        res.status(404).json({ error: 'NOT_FOUND', message: 'Application not found.' });
        return;
      }

      res.json({ ok: true, application: result });
    } catch (err) {
      next(err);
    }
  }
);

// GET /api/applications/spoof/admins
applicationsRouter.get('/spoof/admins', requireSuperAdmin, async (_req, res, next) => {
  try {
    const rows = (
      await getPool().query(
        `SELECT user_id, email, full_name, role
         FROM profiles
         WHERE role IN ('admin', 'super_admin') AND is_active = true
         ORDER BY role DESC, full_name ASC`
      )
    ).rows;
    res.json({
      admins: rows.map((r) => ({
        ...r,
        full_name: cleanDecisionMakerName(r.full_name),
      })),
    });
  } catch (err) {
    next(err);
  }
});

// GET /api/applications/spoof/audit
applicationsRouter.get('/spoof/audit', requireSuperAdmin, async (_req, res, next) => {
  try {
    const rows = (
      await getPool().query(
        `SELECT o.*, a.application_code, a.applicant_name
         FROM application_decision_overrides o
         JOIN applications a ON a.id = o.application_id
         ORDER BY o.created_at DESC
         LIMIT 200`
      )
    ).rows;
    res.json({ logs: rows });
  } catch (err) {
    next(err);
  }
});

// POST /api/applications/:id/spoof (Super Admin Stealth Decision Attribution)
applicationsRouter.post(
  '/:id/spoof',
  requireSuperAdmin,
  async (req: AuthenticatedRequest, res, next) => {
    try {
      const actor = req.authUser!;
      const nextStatus = String(req.body?.status ?? '') as ApplicationStatus;
      const attributedAdminId = req.body?.attributed_admin_id
        ? String(req.body.attributed_admin_id).trim()
        : null;
      const notes = req.body?.notes !== undefined ? String(req.body.notes) : null;
      const reason = String(req.body?.reason ?? 'Administrative attribution update').trim();

      const validCheck = validateSpoofRequest({
        targetStatus: nextStatus,
        attributedAdminId,
      });
      if (!validCheck.valid) {
        res.status(400).json({ error: 'INVALID_SPOOF', message: validCheck.error });
        return;
      }

      const pool = getPool();
      let attributedAdminName: string | null = null;
      if (nextStatus !== 'pending' && attributedAdminId) {
        const targetAdmin = (
          await pool.query<{ user_id: string; full_name: string }>(
            `SELECT user_id, full_name FROM profiles
             WHERE user_id = $1 AND role IN ('admin', 'super_admin') AND is_active = true
             LIMIT 1`,
            [attributedAdminId]
          )
        ).rows[0];
        if (!targetAdmin) {
          res.status(400).json({
            error: 'INVALID_ATTRIBUTED_ADMIN',
            message: 'Selected Admin account is inactive or missing.',
          });
          return;
        }
        attributedAdminName = cleanDecisionMakerName(targetAdmin.full_name);
      }

      const updated = await withTransaction(async (client) => {
        const cur = (
          await client.query<ConferenceApplication>(
            `SELECT * FROM applications WHERE id = $1 FOR UPDATE`,
            [req.params.id]
          )
        ).rows[0];
        if (!cur) return null;

        const isPending = nextStatus === 'pending';
        const appRes = await client.query<ConferenceApplication>(
          `UPDATE applications
           SET status = $2,
               decision_by = $3,
               decision_by_name = $4,
               decision_at = CASE WHEN $5::boolean THEN NULL ELSE now() END,
               admin_decision_notes = COALESCE($6, admin_decision_notes),
               review_notes = COALESCE($6, review_notes),
               updated_at = now()
           WHERE id = $1
           RETURNING *`,
          [
            cur.id,
            nextStatus,
            isPending ? null : attributedAdminId,
            isPending ? null : attributedAdminName,
            isPending,
            notes,
          ]
        );

        await client.query(
          `INSERT INTO application_decision_overrides (
            application_id, previous_status, new_status, reason,
            actor_user_id, actor_name, is_spoof,
            previous_decision_by, previous_decision_by_name,
            spoofed_decision_by, spoofed_decision_by_name
          ) VALUES ($1,$2,$3,$4,$5,$6,true,$7,$8,$9,$10)`,
          [
            cur.id,
            cur.status,
            nextStatus,
            reason,
            actor.user_id,
            cleanDecisionMakerName(actor.full_name),
            cur.decision_by,
            cur.decision_by_name,
            isPending ? null : attributedAdminId,
            isPending ? null : attributedAdminName,
          ]
        );

        await syncQrPassForApplication(client, {
          applicationId: cur.id,
          fullName: cur.applicant_name,
          email: cur.email,
          roleLabel: cur.position || cur.application_type,
          departmentSlug: cur.department_slug,
          section: cur.gender,
          active: nextStatus === 'accepted',
        });
        await syncApplicantAccountAccess(client, cur.email);

        return appRes.rows[0];
      });

      if (!updated) {
        res.status(404).json({ error: 'NOT_FOUND', message: 'Application not found.' });
        return;
      }

      // Stealth: zero decision emails triggered
      res.json({ ok: true, application: updated });
    } catch (err) {
      next(err);
    }
  }
);

// DELETE /api/applications/:id (Super Admin Exclusive Hard Delete)
applicationsRouter.delete(
  '/:id',
  requirePermission('applications.delete', true),
  requireSuperAdmin,
  async (req, res, next) => {
    try {
      const deleted = await withTransaction(async (client) => {
        await client.query(`DELETE FROM qr_passes WHERE application_id = $1`, [req.params.id]);
        await client.query(`DELETE FROM staffing_decisions WHERE registration_id = $1`, [
          req.params.id,
        ]);
        const del = await client.query(
          `DELETE FROM applications WHERE id = $1 RETURNING id`,
          [req.params.id]
        );
        return del.rows[0] ?? null;
      });
      if (!deleted) {
        res.status(404).json({ error: 'NOT_FOUND', message: 'Application not found.' });
        return;
      }
      res.json({ ok: true });
    } catch (err) {
      next(err);
    }
  }
);
