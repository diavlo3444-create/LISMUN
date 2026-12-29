import assert from 'node:assert/strict';
import test from 'node:test';
import {
  evaluateApplicantExperience,
  rankApplicationsByExperience,
} from './experienceRanking';
import type {
  ApplicationAttachmentRef,
  CertificateReviewRecord,
  ConferenceApplication,
} from './types';

function makeAttachment(id: string, fileName: string): ApplicationAttachmentRef {
  return {
    id,
    file_name: fileName,
    mime_type: 'application/pdf',
    size_bytes: 54321,
    storage_key: `security/2026-12/${id}-${fileName}`,
    uploaded_at: '2026-12-01T10:00:00.000Z',
  };
}

function makeReview(
  appId: string,
  att: ApplicationAttachmentRef,
  overrides: Partial<CertificateReviewRecord> = {}
): CertificateReviewRecord {
  return {
    id: overrides.id || `rev-${att.id}`,
    application_id: appId,
    storage_key: att.storage_key,
    file_name: att.file_name,
    content_sha256: overrides.content_sha256 ?? `sha-${att.id}`,
    review_status: overrides.review_status ?? 'unverified',
    analysis_status: overrides.analysis_status ?? 'analyzed',
    certificate_type: overrides.certificate_type ?? 'mun_participation',
    event_or_org: overrides.event_or_org ?? 'LISMUN 2025',
    achievement_or_position: overrides.achievement_or_position ?? 'Delegate',
    event_date: overrides.event_date ?? '2025-11',
    department_relevance: overrides.department_relevance ?? 'high',
    relevance_reason: overrides.relevance_reason ?? 'Directly relevant MUN experience.',
    authenticity_indicators: overrides.authenticity_indicators ?? ['Official seal', 'Signature'],
    flags: overrides.flags ?? [],
    extracted_summary: overrides.extracted_summary ?? 'Certificate of participation.',
    is_duplicate: overrides.is_duplicate ?? false,
    duplicate_of_storage_key: overrides.duplicate_of_storage_key ?? null,
    reviewer_notes: overrides.reviewer_notes ?? null,
    reviewed_by: overrides.reviewed_by ?? null,
    reviewed_by_name: overrides.reviewed_by_name ?? null,
    reviewed_at: overrides.reviewed_at ?? null,
    analyzed_at: overrides.analyzed_at ?? '2026-12-02T10:00:00.000Z',
    analysis_error: overrides.analysis_error ?? null,
    created_at: overrides.created_at ?? '2026-12-02T10:00:00.000Z',
    updated_at: overrides.updated_at ?? '2026-12-02T10:00:00.000Z',
  };
}

function makeApp(overrides: Partial<ConferenceApplication> = {}): ConferenceApplication {
  return {
    id: overrides.id || 'app-1',
    application_code: overrides.application_code || 'LISMUN-2026-001',
    application_type: overrides.application_type || 'security',
    department_id: overrides.department_id ?? null,
    department_slug: overrides.department_slug || overrides.application_type || 'security',
    applicant_name: overrides.applicant_name || 'Test Applicant',
    email: overrides.email || 'test@example.com',
    phone: overrides.phone ?? '+201000000000',
    emergency_phone: overrides.emergency_phone ?? '+201000000001',
    emergency_contact_relationship: overrides.emergency_contact_relationship ?? 'Parent',
    gender: overrides.gender ?? 'female',
    institution: overrides.institution ?? 'LIS',
    grade_or_year: overrides.grade_or_year ?? 'Grade 11',
    birth_date: overrides.birth_date ?? '2009-01-01',
    age: overrides.age ?? 17,
    position: overrides.position ?? 'Member',
    delegation_type: overrides.delegation_type ?? null,
    delegation_size: overrides.delegation_size ?? null,
    tier: overrides.tier ?? null,
    fee_amount: overrides.fee_amount ?? null,
    payment_status: overrides.payment_status ?? null,
    experience: overrides.experience ?? null,
    statement: overrides.statement ?? null,
    answers: overrides.answers ?? {},
    attachments: overrides.attachments ?? [],
    certificate_reviews: overrides.certificate_reviews ?? [],
    status: overrides.status ?? 'pending',
    head_recommendation: overrides.head_recommendation ?? null,
    head_notes: overrides.head_notes ?? null,
    recommended_by: overrides.recommended_by ?? null,
    recommended_by_name: overrides.recommended_by_name ?? null,
    recommended_at: overrides.recommended_at ?? null,
    decision_by: overrides.decision_by ?? null,
    decision_by_name: overrides.decision_by_name ?? null,
    decision_at: overrides.decision_at ?? null,
    admin_decision_notes: overrides.admin_decision_notes ?? null,
    review_notes: overrides.review_notes ?? null,
    privacy_policy_accepted: true,
    terms_accepted: true,
    legal_consent_version: 'v1',
    consent_accepted_at: '2026-01-01T00:00:00.000Z',
    medical_has_conditions: overrides.medical_has_conditions,
    medical_details: overrides.medical_details,
    created_at: overrides.created_at ?? '2026-02-01T10:00:00.000Z',
    updated_at: overrides.updated_at ?? '2026-02-01T10:00:00.000Z',
  };
}

test('verified relevant MUN and leadership certificates strictly outrank strong self-reported-only applications', () => {
  const selfReportedOnly = makeApp({
    id: 'self-only',
    application_code: 'LM-SELF',
    applicant_name: 'Self Reported',
    experience:
      'Secretary General, 6 MUNs, Best Delegate, Head of Security, crowd control, First Aid certified for 3 years, student council president.',
  });

  const c1 = makeAttachment('c1', 'best-delegate.pdf');
  const c2 = makeAttachment('c2', 'head-of-security.pdf');
  const c3 = makeAttachment('c3', 'first-aid-workshop.pdf');

  const verifiedProven = makeApp({
    id: 'verified-proven',
    application_code: 'LM-VER',
    applicant_name: 'Verified Proven',
    experience: '2 MUNs and security team.',
    attachments: [c1, c2, c3],
    certificate_reviews: [
      makeReview('verified-proven', c1, {
        review_status: 'verified',
        certificate_type: 'best_delegate',
        event_or_org: 'Cairo MUN 2025',
        achievement_or_position: 'Best Delegate',
        event_date: '2025-10',
        department_relevance: 'high',
      }),
      makeReview('verified-proven', c2, {
        review_status: 'verified',
        certificate_type: 'chairing_leadership',
        event_or_org: 'LIS MUN 2025',
        achievement_or_position: 'Head of Security',
        event_date: '2025-12',
        department_relevance: 'high',
      }),
      makeReview('verified-proven', c3, {
        review_status: 'verified',
        certificate_type: 'training_workshop',
        event_or_org: 'Red Crescent',
        achievement_or_position: 'First Aid & CPR Certificate',
        event_date: '2025-08',
        department_relevance: 'high',
      }),
    ],
  });

  const ranked = rankApplicationsByExperience([selfReportedOnly, verifiedProven]);
  assert.equal(ranked[0].application.id, 'verified-proven');
  assert.equal(ranked[1].application.id, 'self-only');
  assert.equal(ranked[0].verifiedCertCount, 3);
  assert.equal(ranked[1].verifiedCertCount, 0);
  assert.ok(ranked[0].totalScore >= 65, `Expected verified applicant >= 65, got ${ranked[0].totalScore}`);
  assert.ok(ranked[1].totalScore <= 37, `Expected self-reported-only <= 37, got ${ranked[1].totalScore}`);
  assert.ok(ranked[0].breakdown.verifiedCertificates.score >= 30);
  assert.ok(ranked[0].verifiedLeadershipPositions.length > 0);
});

test('unverified, needs_review, and rejected certificates do not earn verified evidence points', () => {
  const u1 = makeAttachment('u1', 'unverified-best-del.pdf');
  const n1 = makeAttachment('n1', 'needs-review.pdf');
  const r1 = makeAttachment('r1', 'rejected-fake.pdf');

  const app = makeApp({
    id: 'pending-certs',
    experience: 'None',
    attachments: [u1, n1, r1],
    certificate_reviews: [
      makeReview('pending-certs', u1, {
        review_status: 'unverified',
        certificate_type: 'best_delegate',
        department_relevance: 'high',
      }),
      makeReview('pending-certs', n1, {
        review_status: 'needs_review',
        certificate_type: 'chairing_leadership',
        department_relevance: 'high',
      }),
      makeReview('pending-certs', r1, {
        review_status: 'rejected',
        certificate_type: 'best_delegate',
        department_relevance: 'high',
      }),
    ],
  });

  const result = evaluateApplicantExperience(app);
  assert.equal(result.verifiedCertCount, 0);
  assert.equal(result.unverifiedCertCount, 1);
  assert.equal(result.needsReviewCertCount, 1);
  assert.equal(result.rejectedCertCount, 1);
  assert.equal(result.breakdown.verifiedCertificates.score, 0);
  assert.equal(result.breakdown.otherVerifiedDocs.score, 0);
  assert.equal(result.totalScore, 0);
});

test('duplicate certificates (same SHA-256 or identical metadata fingerprint) are never double-counted', () => {
  const a1 = makeAttachment('a1', 'cert-original.pdf');
  const a2 = makeAttachment('a2', 'cert-copy-sha.pdf');
  const a3 = makeAttachment('a3', 'cert-rescan-same-event.jpg');

  const app = makeApp({
    id: 'dup-app',
    experience: 'Attended 1 MUN.',
    attachments: [a1, a2, a3],
    certificate_reviews: [
      makeReview('dup-app', a1, {
        content_sha256: 'same-hash-123',
        review_status: 'verified',
        certificate_type: 'best_delegate',
        event_or_org: 'Egypt MUN 2025',
        achievement_or_position: 'Best Delegate',
        event_date: '2025-05',
        department_relevance: 'high',
      }),
      makeReview('dup-app', a2, {
        content_sha256: 'same-hash-123',
        review_status: 'verified',
        certificate_type: 'best_delegate',
        event_or_org: 'Egypt MUN 2025',
        achievement_or_position: 'Best Delegate',
        event_date: '2025-05',
        department_relevance: 'high',
      }),
      makeReview('dup-app', a3, {
        content_sha256: 'different-scan-hash',
        review_status: 'verified',
        certificate_type: 'best_delegate',
        event_or_org: 'Egypt MUN 2025',
        achievement_or_position: 'Best Delegate',
        event_date: '2025-05',
        department_relevance: 'high',
      }),
    ],
  });

  const singleApp = makeApp({
    id: 'single-app',
    experience: 'Attended 1 MUN.',
    attachments: [a1],
    certificate_reviews: [
      makeReview('single-app', a1, {
        content_sha256: 'same-hash-123',
        review_status: 'verified',
        certificate_type: 'best_delegate',
        event_or_org: 'Egypt MUN 2025',
        achievement_or_position: 'Best Delegate',
        event_date: '2025-05',
        department_relevance: 'high',
      }),
    ],
  });

  const dupResult = evaluateApplicantExperience(app);
  const singleResult = evaluateApplicantExperience(singleApp);

  assert.equal(dupResult.verifiedCertCount, 1);
  assert.equal(dupResult.duplicateCertCount, 2);
  assert.equal(dupResult.breakdown.verifiedCertificates.score, singleResult.breakdown.verifiedCertificates.score);
  assert.equal(dupResult.totalScore, singleResult.totalScore);
});

test('high department relevance outweighs irrelevant or unreadable verified uploads', () => {
  const relAtt = makeAttachment('rel', 'journalism-award.pdf');
  const irrelAtt = makeAttachment('irrel', 'swim-medal.pdf');
  const unreadAtt = makeAttachment('unr', 'blurry.jpg');

  const relevantPress = makeApp({
    id: 'rel-press',
    application_type: 'press',
    department_slug: 'media_press',
    attachments: [relAtt],
    certificate_reviews: [
      makeReview('rel-press', relAtt, {
        review_status: 'verified',
        certificate_type: 'training_workshop',
        event_or_org: 'Press Syndicate',
        achievement_or_position: 'Journalism & Editorial Award',
        department_relevance: 'high',
      }),
    ],
  });

  const irrelevantPress = makeApp({
    id: 'irrel-press',
    application_type: 'press',
    department_slug: 'media_press',
    attachments: [irrelAtt, unreadAtt],
    certificate_reviews: [
      makeReview('irrel-press', irrelAtt, {
        review_status: 'verified',
        certificate_type: 'other',
        event_or_org: 'Sports Club',
        achievement_or_position: 'Swimming Participation',
        department_relevance: 'none',
      }),
      makeReview('irrel-press', unreadAtt, {
        review_status: 'verified',
        analysis_status: 'unreadable',
        certificate_type: 'unreadable',
        flags: ['unreadable'],
        department_relevance: 'none',
      }),
    ],
  });

  const r1 = evaluateApplicantExperience(relevantPress);
  const r2 = evaluateApplicantExperience(irrelevantPress);
  assert.ok(r1.breakdown.verifiedCertificates.score > r2.breakdown.verifiedCertificates.score);
  assert.ok(r1.totalScore > r2.totalScore);
});

test('ranking recalculates immediately when a certificate status transitions to verified', () => {
  const cert = makeAttachment('c-flip', 'chair-cert.pdf');
  const selfApp = makeApp({
    id: 'self',
    experience: 'Attended 2 MUNs as delegate and volunteered at school events.',
  });

  const certAppBefore = makeApp({
    id: 'cert-user',
    experience: 'Chairing experience.',
    attachments: [cert],
    certificate_reviews: [
      makeReview('cert-user', cert, {
        review_status: 'unverified',
        certificate_type: 'chairing_leadership',
        achievement_or_position: 'Head Chair',
        department_relevance: 'high',
      }),
    ],
  });

  const before = rankApplicationsByExperience([selfApp, certAppBefore]);
  assert.equal(before[0].application.id, 'self');

  const certAppAfter: ConferenceApplication = {
    ...certAppBefore,
    certificate_reviews: [
      makeReview('cert-user', cert, {
        review_status: 'verified',
        certificate_type: 'chairing_leadership',
        achievement_or_position: 'Head Chair',
        department_relevance: 'high',
      }),
    ],
  };

  const after = rankApplicationsByExperience([selfApp, certAppAfter]);
  assert.equal(after[0].application.id, 'cert-user');
  assert.equal(after[0].verifiedCertCount, 1);
});

test('marks empty, N/A, none, and verbose fluff with no uploads as Insufficient Information and ranks last', () => {
  const fluff = makeApp({
    id: 'fluff',
    experience: new Array(30)
      .fill('I am passionate, hardworking, enthusiastic, motivated, and excited to join.')
      .join(' '),
  });
  const empty = makeApp({ id: 'empty', experience: 'N/A' });
  const real = makeApp({
    id: 'real',
    experience: 'Served on student council and helped at school events.',
  });

  const ranked = rankApplicationsByExperience([fluff, empty, real]);
  assert.equal(ranked[0].application.id, 'real');
  assert.equal(ranked[1].insufficientInfo, true);
  assert.equal(ranked[1].experienceSummary, 'Insufficient Information');
  assert.equal(ranked[2].insufficientInfo, true);
});

test('excludes rejected applications without mutating input array', () => {
  const topCert = makeAttachment('top', 'best-del.pdf');
  const input = [
    makeApp({
      id: 'rejected-top',
      status: 'rejected',
      attachments: [topCert],
      certificate_reviews: [
        makeReview('rejected-top', topCert, {
          review_status: 'verified',
          certificate_type: 'best_delegate',
          department_relevance: 'high',
        }),
      ],
    }),
    makeApp({ id: 'active', status: 'pending', experience: '2 MUNs as delegate.' }),
  ];

  const ranked = rankApplicationsByExperience(input);
  assert.equal(input.length, 2);
  assert.equal(ranked.length, 1);
  assert.equal(ranked[0].application.id, 'active');
  assert.equal(ranked[0].rank, 1);
});

test('strictly isolates confidential medical fields and hypothetical answers from scoring', () => {
  const app = makeApp({
    application_type: 'volunteers',
    department_slug: 'volunteers',
    experience: 'None',
    medical_has_conditions: true,
    medical_details: 'Secretary General, Best Delegate, Head of Security, 10 MUNs',
    answers: {
      volunteer_medical_info: 'President of student council, 5 MUNs, Chair',
      security_high_pressure: 'I would stay calm, notify the head of security, and manage crowd control.',
    },
  });

  const result = evaluateApplicantExperience(app);
  assert.equal(result.insufficientInfo, true);
  assert.equal(result.totalScore, 0);
  assert.equal(result.experienceSummary, 'Insufficient Information');
  assert.equal(result.sourceFields.some((f) => /medical|allerg/i.test(f.label)), false);
});
