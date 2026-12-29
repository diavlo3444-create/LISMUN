import assert from 'node:assert/strict';
import test from 'node:test';
import {
  evaluateApplicantExperience,
  rankApplicationsByExperience,
} from './experienceRanking';
import { hasValidFileSignature } from '../server/services/certificateAnalysis';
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
    certificate_type: overrides.certificate_type ?? null,
    event_or_org: overrides.event_or_org ?? null,
    achievement_or_position: overrides.achievement_or_position ?? null,
    event_date: overrides.event_date ?? null,
    department_relevance: overrides.department_relevance ?? null,
    relevance_reason: overrides.relevance_reason ?? null,
    authenticity_indicators: overrides.authenticity_indicators ?? [],
    flags: overrides.flags ?? [],
    extracted_summary: overrides.extracted_summary ?? null,
    is_duplicate: overrides.is_duplicate ?? false,
    duplicate_of_storage_key: overrides.duplicate_of_storage_key ?? null,
    reviewer_notes: overrides.reviewer_notes ?? null,
    reviewed_by: overrides.reviewed_by ?? null,
    reviewed_by_name: overrides.reviewed_by_name ?? null,
    reviewed_at: overrides.reviewed_at ?? null,
    analyzed_at: overrides.analyzed_at ?? null,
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

test('uploaded certificates count immediately on submission without AI or manual verification', () => {
  const textOnly = makeApp({
    id: 'text-only',
    application_code: 'LM-TEXT',
    experience:
      'Secretary General, 6 MUNs, Best Delegate, Head of Security, crowd control, First Aid certified for 3 years.',
  });

  const c1 = makeAttachment('c1', 'best-delegate-cairo-mun.pdf');
  const c2 = makeAttachment('c2', 'head-of-security-lismun.pdf');
  const c3 = makeAttachment('c3', 'first-aid-certificate.pdf');

  // ZERO certificate_reviews rows — straight after applicant hits submit!
  const withUploads = makeApp({
    id: 'with-uploads',
    application_code: 'LM-UPLOADS',
    experience: '2 MUNs and security team.',
    attachments: [c1, c2, c3],
    certificate_reviews: [],
  });

  const ranked = rankApplicationsByExperience([textOnly, withUploads]);
  assert.equal(ranked[0].application.id, 'with-uploads');
  assert.equal(ranked[1].application.id, 'text-only');
  assert.equal(ranked[0].countedCertCount, 3);
  assert.ok(ranked[0].totalScore >= 50, `Expected instant upload score >= 50, got ${ranked[0].totalScore}`);
  assert.ok(ranked[1].totalScore <= 30, `Expected text-only score <= 30, got ${ranked[1].totalScore}`);

  // Experience-only check: 4 unnamed camera images beat 3 renamed award PDFs even when
  // the 3-file applicant fills out Personal Statement, motivation answers, and portfolio URL.
  const fourPhotos = makeApp({
    id: 'four-photos',
    experience: '2 MUNs and security team.',
    attachments: [
      { ...makeAttachment('p1', 'IMG_1001.jpeg'), size_bytes: 201000 },
      { ...makeAttachment('p2', 'IMG_1002.jpeg'), size_bytes: 202000 },
      { ...makeAttachment('p3', 'IMG_1003.jpeg'), size_bytes: 203000 },
      { ...makeAttachment('p4', 'IMG_1004.jpeg'), size_bytes: 204000 },
    ],
  });
  const threeNamedWithEssays = makeApp({
    id: 'three-named-essays',
    experience: '2 MUNs and security team.',
    statement: 'Secretary General, Best Delegate, Head of Security, 10 MUNs, First Aid certified.',
    answers: {
      security_why_team: 'President, 8 MUNs, crowd control, marshal, CPR certified.',
      portfolio_url: 'https://example.com/portfolio',
      press_editorial_experience: 'Editor in chief, published 20 articles.',
    },
    attachments: [
      { ...makeAttachment('n1', 'best-delegate.pdf'), size_bytes: 301000 },
      { ...makeAttachment('n2', 'chair-certificate.pdf'), size_bytes: 302000 },
      { ...makeAttachment('n3', 'head-of-security.pdf'), size_bytes: 303000 },
    ],
  });
  const expOnlyRank = rankApplicationsByExperience([threeNamedWithEssays, fourPhotos]);
  assert.equal(expOnlyRank[0].application.id, 'four-photos');
  assert.equal(expOnlyRank[0].breakdown.uploadedCertificates.score, 56);
  assert.equal(expOnlyRank[1].breakdown.uploadedCertificates.score, 46);
  assert.equal(
    expOnlyRank[0].totalScore - expOnlyRank[1].totalScore,
    10,
    'Personal Statement and form answers must not affect experience ranking'
  );
});

test('rejected, unreadable, and duplicate uploads score 0 while verified gets a small bonus', () => {
  const orig = makeAttachment('o1', 'lismun-chair-certificate.pdf');
  const dupHash = makeAttachment('d1', 'renamed-copy.pdf');
  const dupStem = makeAttachment('d2', 'lismun-chair-certificate (1).pdf');
  const rej = makeAttachment('r1', 'best-delegate-rejected.pdf');
  const bad = makeAttachment('b1', 'broken-file.pdf');

  const app = makeApp({
    id: 'mixed',
    attachments: [orig, dupHash, rej, bad],
    certificate_reviews: [
      makeReview('mixed', orig, {
        content_sha256: 'hash-same',
        review_status: 'verified',
      }),
      makeReview('mixed', dupHash, {
        content_sha256: 'hash-same',
        review_status: 'unverified',
      }),
      makeReview('mixed', rej, {
        content_sha256: 'hash-rej',
        review_status: 'rejected',
      }),
      makeReview('mixed', bad, {
        content_sha256: 'hash-bad',
        analysis_status: 'unreadable',
        certificate_type: 'unreadable',
        flags: ['unreadable', 'invalid_file_header'],
      }),
    ],
  });

  const result = evaluateApplicantExperience(app);
  assert.equal(result.countedCertCount, 1);
  assert.equal(result.verifiedCertCount, 1);
  assert.equal(result.duplicateCertCount, 1);
  assert.equal(result.rejectedCertCount, 1);

  // Also test filename stem dedup when no reviews exist yet
  const stemDupApp = makeApp({
    id: 'stem-dup',
    attachments: [orig, dupStem],
    certificate_reviews: [],
  });
  const stemResult = evaluateApplicantExperience(stemDupApp);
  assert.equal(stemResult.countedCertCount, 1);
  assert.equal(stemResult.duplicateCertCount, 1);

  // Camera/numbered filenames must never collide as duplicates
  const cameraApp = makeApp({
    id: 'camera-uploads',
    attachments: [
      makeAttachment('i1', 'IMG_9260.jpeg'),
      makeAttachment('i2', 'IMG_9022.jpeg'),
      makeAttachment('i3', 'IMG_9019.jpeg'),
      makeAttachment('i4', 'IMG_8965.jpeg'),
      makeAttachment('i5', 'IMG_8964.png'),
    ],
    certificate_reviews: [],
  });
  const cameraResult = evaluateApplicantExperience(cameraApp);
  assert.equal(cameraResult.countedCertCount, 5);
  assert.equal(cameraResult.totalUploadedCertCount, 5);
  assert.equal(cameraResult.duplicateCertCount, 0);
  assert.ok(
    cameraResult.rankingReasons.every((r) => !/duplicate/i.test(r)),
    'rankingReasons should not mention duplicates'
  );
  assert.ok(
    !/duplicate/i.test(cameraResult.experienceSummary),
    'experienceSummary should not mention duplicates'
  );

  // Stale DB is_duplicate=true must be ignored when content_sha256 hashes are distinct,
  // and 4 uploaded generic images must score higher than 3 uploaded generic images.
  const a1 = { ...makeAttachment('a1', 'IMG_9019.jpeg'), size_bytes: 207000 };
  const a2 = { ...makeAttachment('a2', 'IMG_9022.jpeg'), size_bytes: 263000 };
  const a3 = { ...makeAttachment('a3', 'IMG_8964.png'), size_bytes: 1467000 };
  const a4 = { ...makeAttachment('a4', 'IMG_8965.jpeg'), size_bytes: 258000 };
  const fourImgApp = makeApp({
    id: 'four-imgs',
    attachments: [a1, a2, a3, a4],
    certificate_reviews: [
      makeReview('four-imgs', a1, { content_sha256: 'hash-a1', is_duplicate: false }),
      makeReview('four-imgs', a2, { content_sha256: 'hash-a2', is_duplicate: true }),
      makeReview('four-imgs', a3, { content_sha256: 'hash-a3', is_duplicate: false }),
      makeReview('four-imgs', a4, { content_sha256: 'hash-a4', is_duplicate: true }),
    ],
  });
  const threeImgApp = makeApp({
    id: 'three-imgs',
    attachments: [a1, a2, a3],
    certificate_reviews: [
      makeReview('three-imgs', a1, { content_sha256: 'hash-b1', is_duplicate: false }),
      makeReview('three-imgs', a2, { content_sha256: 'hash-b2', is_duplicate: false }),
      makeReview('three-imgs', a3, { content_sha256: 'hash-b3', is_duplicate: false }),
    ],
  });
  const rankedFourVsThree = rankApplicationsByExperience([threeImgApp, fourImgApp]);
  assert.equal(rankedFourVsThree[0].application.id, 'four-imgs');
  assert.equal(rankedFourVsThree[0].countedCertCount, 4);
  assert.ok(rankedFourVsThree[0].totalScore > rankedFourVsThree[1].totalScore);
});

test('local binary header checker accepts real PDF/PNG/JPEG and rejects empty or fake files', () => {
  assert.equal(hasValidFileSignature(Buffer.from('%PDF-1.7\n1 0 obj'), 'application/pdf'), true);
  assert.equal(
    hasValidFileSignature(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00]), 'image/png'),
    true
  );
  assert.equal(
    hasValidFileSignature(Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46]), 'image/jpeg'),
    true
  );
  assert.equal(hasValidFileSignature(Buffer.from('not a real pdf at all'), 'application/pdf'), false);
  assert.equal(hasValidFileSignature(Buffer.alloc(0), 'image/png'), false);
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

test('excludes rejected applications without mutating input array and isolates medical fields', () => {
  const topCert = makeAttachment('top', 'best-delegate.pdf');
  const input = [
    makeApp({
      id: 'rejected-top',
      status: 'rejected',
      attachments: [topCert],
    }),
    makeApp({
      id: 'active-clean',
      status: 'pending',
      experience: 'None',
      medical_has_conditions: true,
      medical_details: 'Secretary General, Best Delegate, Head of Security, 10 MUNs',
      answers: {
        volunteer_medical_info: 'President of student council, 5 MUNs, Chair',
        security_high_pressure: 'I would notify the head of security and manage crowd control.',
      },
    }),
  ];

  const ranked = rankApplicationsByExperience(input);
  assert.equal(input.length, 2);
  assert.equal(ranked.length, 1);
  assert.equal(ranked[0].application.id, 'active-clean');
  assert.equal(ranked[0].insufficientInfo, true);
  assert.equal(ranked[0].totalScore, 0);
});
