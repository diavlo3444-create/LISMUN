import assert from 'node:assert/strict';
import test from 'node:test';
import {
  evaluateApplicantExperience,
  rankApplicationsByExperience,
} from './experienceRanking';
import type { ConferenceApplication } from './types';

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

test('does not rank purely by answer length (concise strong beats verbose fluff)', () => {
  const verboseFluff = makeApp({
    id: 'fluff',
    application_code: 'LISMUN-FLUFF',
    applicant_name: 'Verbose Fluff',
    experience: new Array(40)
      .fill(
        'I am deeply passionate, hardworking, enthusiastic, motivated, and excited to contribute my amazing positive energy and learn so much with everyone.'
      )
      .join(' '),
  });

  const conciseStrong = makeApp({
    id: 'strong',
    application_code: 'LISMUN-STRONG',
    applicant_name: 'Concise Strong',
    experience: '2 MUNs as delegate, Head of Security at school event, First Aid certified.',
  });

  const ranked = rankApplicationsByExperience([verboseFluff, conciseStrong]);
  assert.equal(ranked[0].application.id, 'strong');
  assert.equal(ranked[1].application.id, 'fluff');
  assert.equal(ranked[1].insufficientInfo, true);
  assert.equal(ranked[1].experienceSummary, 'Insufficient Information');
  assert.ok(ranked[0].totalScore >= 40, `Expected strong score >= 40, got ${ranked[0].totalScore}`);
});

test('marks empty, N/A, none, and first-time negations as Insufficient Information and ranks last', () => {
  const cases = [
    makeApp({ id: 'empty', application_code: 'A1', experience: '' }),
    makeApp({ id: 'none', application_code: 'A2', experience: 'None' }),
    makeApp({ id: 'na', application_code: 'A3', experience: 'N/A' }),
    makeApp({
      id: 'first',
      application_code: 'A4',
      experience: 'This is my first time applying. I have no MUN experience and no leadership roles.',
    }),
    makeApp({
      id: 'real',
      application_code: 'A5',
      experience: 'Served on student council and helped at school events.',
    }),
  ];

  const ranked = rankApplicationsByExperience(cases);
  assert.equal(ranked[0].application.id, 'real');
  assert.equal(ranked[0].insufficientInfo, false);

  for (const row of ranked.slice(1)) {
    assert.equal(row.insufficientInfo, true, `Expected ${row.application.id} to be insufficientInfo`);
    assert.equal(row.totalScore, 0);
    assert.equal(row.experienceSummary, 'Insufficient Information');
    assert.deepEqual(row.achievements, []);
  }
});

test('excludes rejected applications from active rankings without mutating input array', () => {
  const input = [
    makeApp({
      id: 'rejected-top',
      status: 'rejected',
      experience: 'Secretary General, 5 MUNs, Best Delegate, Head of Security, First Aid certified',
    }),
    makeApp({
      id: 'pending-mid',
      status: 'pending',
      experience: 'Attended 2 MUNs as delegate.',
    }),
    makeApp({
      id: 'accepted-low',
      status: 'accepted',
      experience: 'Volunteered at school charity drive.',
    }),
  ];

  const ranked = rankApplicationsByExperience(input);
  assert.equal(input.length, 3);
  assert.equal(ranked.length, 2);
  assert.equal(ranked.some((r) => r.application.id === 'rejected-top'), false);
  assert.equal(ranked[0].rank, 1);
  assert.equal(ranked[1].rank, 2);
});

test('evaluates department-relevant experience tailored to each application track', () => {
  const pressRelevant = evaluateApplicantExperience(
    makeApp({
      application_type: 'press',
      department_slug: 'media_press',
      experience: 'Reporter and editor for our school newspaper, published 6 articles and interviews.',
      answers: {
        portfolio_url: 'https://example.com/portfolio',
      },
    })
  );

  const pressUnrelated = evaluateApplicantExperience(
    makeApp({
      application_type: 'press',
      department_slug: 'media_press',
      experience: 'Guard patrol duty and crowd control at gate.',
    })
  );

  assert.ok(pressRelevant.breakdown.department.score > pressUnrelated.breakdown.department.score);
  assert.ok(pressRelevant.breakdown.supportingEvidence.score >= 3);

  const mediaRelevant = evaluateApplicantExperience(
    makeApp({
      application_type: 'media',
      department_slug: 'media_press',
      experience: 'Photographer and video editor using Premiere Pro and Lightroom.',
      answers: {
        media_equipment: 'Sony A7 IV with 24-70mm lens and gimbal',
      },
    })
  );
  assert.ok(mediaRelevant.breakdown.department.score >= 18);

  const volRelevant = evaluateApplicantExperience(
    makeApp({
      application_type: 'volunteers',
      department_slug: 'volunteers',
      experience: 'Volunteer runner handling registration desk and hospitality for charity events.',
    })
  );
  assert.ok(volRelevant.breakdown.department.score >= 15);
});

test('strictly isolates confidential medical fields from scoring and summaries', () => {
  const app = makeApp({
    application_type: 'volunteers',
    department_slug: 'volunteers',
    experience: 'N/A',
    medical_has_conditions: true,
    medical_details: 'Secretary General of 10 MUNs, Best Delegate, Head of Security, First Aid certified',
    answers: {
      volunteer_medical_info: 'President of student council, 5 MUNs, Chair, Editor-in-Chief',
      media_medical_concerns: 'Canon DSLR photographer and videographer',
      security_allergies_details: 'CPR certified marshal',
    },
  });

  const result = evaluateApplicantExperience(app);
  assert.equal(result.insufficientInfo, true);
  assert.equal(result.totalScore, 0);
  assert.equal(result.experienceSummary, 'Insufficient Information');
  assert.equal(result.sourceFields.some((f) => /medical|allerg/i.test(f.label)), false);
});

test('excludes hypothetical scenario answers from inflating past experience score', () => {
  const app = makeApp({
    application_type: 'security',
    experience: 'None',
    answers: {
      security_high_pressure: 'I would stay calm, call the security team, inform the chair, and manage crowd control with protocol.',
      security_unsafe_report: 'I would report to the head of security and secretary general immediately.',
    },
  });

  const result = evaluateApplicantExperience(app);
  assert.equal(result.insufficientInfo, true);
  assert.equal(result.totalScore, 0);
});

test('ranking is deterministic and applies stable tie-breaking', () => {
  const a = makeApp({
    id: 'early',
    application_code: 'LISMUN-002',
    experience: 'Attended 2 MUNs as delegate.',
    created_at: '2026-01-10T10:00:00.000Z',
  });
  const b = makeApp({
    id: 'late',
    application_code: 'LISMUN-001',
    experience: 'Attended 2 MUNs as delegate.',
    created_at: '2026-01-20T10:00:00.000Z',
  });
  const c = makeApp({
    id: 'late-with-proof',
    application_code: 'LISMUN-003',
    experience: 'Attended 2 MUNs as delegate.',
    created_at: '2026-01-25T10:00:00.000Z',
    attachments: [
      {
        id: 'att-1',
        file_name: 'mun-certificate.pdf',
        mime_type: 'application/pdf',
        size_bytes: 12345,
        storage_key: 'k1',
        uploaded_at: '2026-01-25T10:00:00.000Z',
      },
    ],
  });

  const run1 = rankApplicationsByExperience([b, a, c]).map((r) => r.application.id);
  const run2 = rankApplicationsByExperience([c, b, a]).map((r) => r.application.id);

  assert.deepEqual(run1, ['late-with-proof', 'early', 'late']);
  assert.deepEqual(run2, run1);
});

test('provides transparent evidence and reasons for positive category scores', () => {
  const result = evaluateApplicantExperience(
    makeApp({
      application_type: 'security',
      experience: '3 MUNs as chair, Vice President of student council, event usher for 2 years, First Aid certified.',
    })
  );

  assert.equal(result.insufficientInfo, false);
  assert.ok(result.totalScore >= 50);
  assert.ok(result.breakdown.mun.matchedEvidence.length > 0);
  assert.ok(result.breakdown.leadership.matchedEvidence.length > 0);
  assert.ok(result.breakdown.department.matchedEvidence.length > 0);
  assert.ok(result.breakdown.supportingEvidence.matchedEvidence.length > 0);
  assert.ok(result.rankingReasons.length >= 4);
  assert.ok(result.achievements.length > 0);
});
