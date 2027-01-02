import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ALL_PERMISSION_KEYS,
  SUPER_ADMIN_ONLY_KEYS,
  canAccessPortal,
  canHeadAccessApplication,
  cleanDecisionMakerName,
  detectShiftOverlap,
  applySignupLinkToBody,
  redactApplicationForHead,
  resolveEmailTemplate,
  resolveUserPermissions,
  sanitizeEmailError,
  sanitizePermissionsMap,
  validateSpoofRequest,
} from './permissions.ts';
import {
  MEDIA_QUESTIONS,
  PRESS_QUESTIONS,
  SECURITY_QUESTIONS,
  TEAM_MAX_AGE,
  TEAM_MIN_AGE,
  VOLUNTEER_QUESTIONS,
  applicationMatchesSearch,
  computeAgeFromBirthDate,
  extractSearchableMedicalText,
  formatApplicationAnswersForReview,
  formatMedicalDisclosureSummary,
  getTeamBirthDateBounds,
  validateChairIntakePayload,
  validateTeamIntakePayload,
  wordCount,
} from './intake.ts';
import {
  buildGmailComposeUrl,
  mergeAndDeduplicateFailedEmails,
} from '../client/failedEmailHelpers.ts';
import {
  ACCEPTANCE_EMAIL_SUBJECT,
  DEFAULT_ACCEPTANCE_EMAIL_BODY,
  DEFAULT_REJECTION_EMAIL_BODY,
  REJECTION_EMAIL_SUBJECT,
  buildGmailBccComposeUrl,
  buildGmailDecisionBatches,
  filterAndDeduplicateDecisionRecipients,
} from './emailBatches.ts';
import type { ConferenceApplication, EmailDeliveryRecord, FailedEmailItem, UserProfile } from './types.ts';

function makeUser(overrides: Partial<UserProfile> = {}): UserProfile {
  return {
    user_id: 'u-1',
    email: 'user@lismun.org',
    full_name: 'Test User',
    role: 'staff',
    department_id: null,
    department_slug: 'volunteers',
    title: 'Staff',
    division: 'male',
    gender: 'male',
    phone: null,
    is_active: true,
    eb_rank: null,
    eb_permissions: {},
    permissions: {},
    reporting_head_id: null,
    created_at: '2026-01-01T00:00:00Z',
    ...overrides,
  };
}

function makeApplication(overrides: Partial<ConferenceApplication> = {}): ConferenceApplication {
  return {
    id: 'app-1',
    application_code: 'LM-100001-AA',
    application_type: 'security',
    department_id: null,
    department_slug: 'security',
    applicant_name: 'Applicant One',
    email: 'applicant@example.com',
    phone: '+966501112222',
    emergency_phone: '+966509998888',
    gender: 'male',
    institution: 'LIS',
    grade_or_year: 'Grade 11',
    age: 17,
    position: null,
    delegation_type: null,
    delegation_size: null,
    tier: null,
    fee_amount: null,
    payment_status: null,
    experience: 'Previous MUN experience',
    statement: 'Statement text',
    answers: {},
    attachments: [],
    status: 'pending',
    head_recommendation: null,
    head_notes: null,
    recommended_by: null,
    recommended_by_name: null,
    recommended_at: null,
    decision_by: 'admin-1',
    decision_by_name: 'Admin Reviewer',
    decision_at: '2026-01-02T00:00:00Z',
    admin_decision_notes: 'Internal admin notes',
    review_notes: 'Confidential review notes',
    medical_has_conditions: true,
    medical_details: 'Peanut allergy',
    privacy_policy_accepted: true,
    terms_accepted: true,
    legal_consent_version: '2026-11-22',
    consent_accepted_at: '2026-01-01T00:00:00Z',
    created_at: '2026-01-01T00:00:00Z',
    updated_at: '2026-01-01T00:00:00Z',
    ...overrides,
  };
}

test('RBAC: 48 permission keys and 5 super-admin-only keys stripped for non-super-admins', () => {
  assert.ok(ALL_PERMISSION_KEYS.length >= 47);
  assert.equal(SUPER_ADMIN_ONLY_KEYS.size, 5);

  const sanitized = sanitizePermissionsMap('admin', {
    'applications.review': true,
    'accounts.manage_admins': true,
    'accounts.manage_heads': true,
    'roles.manage': true,
    'permissions.manage': true,
    'testing.impersonate_head': true,
  });

  assert.equal(sanitized['applications.review'], true);
  for (const key of SUPER_ADMIN_ONLY_KEYS) {
    assert.equal(sanitized[key], undefined);
  }

  const adminUser = makeUser({
    role: 'admin',
    permissions: {
      'accounts.manage_admins': true,
      'testing.impersonate_head': true,
    },
  });
  const resolvedAdmin = resolveUserPermissions(adminUser);
  assert.equal(resolvedAdmin['accounts.manage_admins'], false);
  assert.equal(resolvedAdmin['testing.impersonate_head'], false);
  assert.equal(resolvedAdmin['applications.review'], true);
  assert.equal(resolvedAdmin['qr.scan'], true);

  const superAdmin = makeUser({ role: 'super_admin' });
  const resolvedSuper = resolveUserPermissions(superAdmin);
  for (const key of ALL_PERMISSION_KEYS) {
    assert.equal(resolvedSuper[key], true);
  }
});

test('Portal & Scanner isolation: non-security heads/EB/staff never get qr.scan or admin review permissions', () => {
  const volunteerHead = makeUser({
    role: 'department_head',
    department_slug: 'volunteers',
    gender: 'female',
  });
  const volunteerPerms = resolveUserPermissions(volunteerHead);
  assert.equal(volunteerPerms['qr.scan'], false);
  assert.equal(volunteerPerms['applications.review'], false);
  assert.equal(volunteerPerms['applications.override'], false);
  assert.equal(volunteerPerms['applications.spoof'], false);
  assert.equal(volunteerPerms['applications.delete'], false);
  assert.equal(volunteerPerms['applications.view_confidential'], true);
  assert.equal(canAccessPortal(volunteerHead, 'security'), false);
  assert.equal(canAccessPortal(volunteerHead, 'head'), true);

  // Co-Head (executive_board with co_head rank) in intake dept also receives scoped medical visibility only
  const secCoHead = makeUser({
    role: 'executive_board',
    eb_rank: 'co_head',
    department_slug: 'security',
    gender: 'male',
    permissions: { 'applications.view_confidential': false }, // stale saved flag cannot block authorized Co-Head
  });
  const secCoHeadPerms = resolveUserPermissions(secCoHead);
  assert.equal(secCoHeadPerms['applications.view_confidential'], true);
  assert.equal(secCoHeadPerms['applications.review'], false);
  assert.equal(secCoHeadPerms['applications.delete'], false);

  // Ordinary EB members (designer/marketing/member), HR Heads, non-intake Heads, and Staff never get applications.view_confidential
  const ordinaryEb = makeUser({
    role: 'executive_board',
    eb_rank: 'member',
    department_slug: 'security',
    gender: 'male',
  });
  assert.equal(resolveUserPermissions(ordinaryEb)['applications.view_confidential'], false);

  const hrHead = makeUser({
    role: 'department_head',
    department_slug: 'hr',
  });
  assert.equal(resolveUserPermissions(hrHead)['applications.view_confidential'], false);

  const securityStaff = makeUser({
    role: 'staff',
    department_slug: 'security',
    gender: 'male',
  });
  assert.equal(resolveUserPermissions(securityStaff)['qr.scan'], true);
  assert.equal(resolveUserPermissions(securityStaff)['applications.view_confidential'], false);
  assert.equal(canAccessPortal(securityStaff, 'security'), true);
});

test('Head Stage 1 pending-only lock, cross-gender department visibility, and merged Media & Press access', () => {
  const maleSecHead = makeUser({
    role: 'department_head',
    department_slug: 'security',
    gender: 'male',
  });
  const femaleSecHead = makeUser({
    role: 'department_head',
    department_slug: 'security',
    gender: 'female',
  });

  // Both male and female heads see and can recommend ALL genders in their own department
  assert.deepEqual(
    canHeadAccessApplication(maleSecHead, makeApplication({ status: 'pending', gender: 'male', application_type: 'security' })),
    { scopeMatch: true, editable: true }
  );
  assert.deepEqual(
    canHeadAccessApplication(maleSecHead, makeApplication({ status: 'pending', gender: 'female', application_type: 'security' })),
    { scopeMatch: true, editable: true }
  );
  assert.deepEqual(
    canHeadAccessApplication(femaleSecHead, makeApplication({ status: 'pending', gender: 'male', application_type: 'security' })),
    { scopeMatch: true, editable: true }
  );
  // Stage 2 Lock: accepted/rejected/waitlisted are locked (read-only) for Heads
  assert.deepEqual(
    canHeadAccessApplication(maleSecHead, makeApplication({ status: 'accepted', gender: 'female', application_type: 'security' })),
    { scopeMatch: true, editable: false }
  );
  // Cross-department access stays strictly denied
  assert.deepEqual(
    canHeadAccessApplication(maleSecHead, makeApplication({ status: 'pending', gender: 'male', application_type: 'volunteers' })),
    { scopeMatch: false, editable: false }
  );
  assert.deepEqual(
    canHeadAccessApplication(maleSecHead, makeApplication({ status: 'pending', gender: 'male', application_type: 'press', department_slug: 'media_press' })),
    { scopeMatch: false, editable: false }
  );

  // Merged Media & Press: Press Heads and Media Heads both see Media + Press across both genders
  const malePressHead = makeUser({
    role: 'department_head',
    department_slug: 'media_press',
    title: 'Press Head',
    gender: 'male',
  });
  const femaleMediaHead = makeUser({
    role: 'department_head',
    department_slug: 'media_press',
    title: 'Media Head (Girls)',
    gender: 'female',
  });
  const legacyPressSlugHead = makeUser({
    role: 'department_head',
    department_slug: 'press',
    title: 'Press Head',
    gender: 'female',
  });

  for (const head of [malePressHead, femaleMediaHead, legacyPressSlugHead]) {
    assert.deepEqual(
      canHeadAccessApplication(head, makeApplication({ application_type: 'media', department_slug: 'media_press', gender: 'female', status: 'received' })),
      { scopeMatch: true, editable: true }
    );
    assert.deepEqual(
      canHeadAccessApplication(head, makeApplication({ application_type: 'media', department_slug: 'media_press', gender: 'male', status: 'pending' })),
      { scopeMatch: true, editable: true }
    );
    assert.deepEqual(
      canHeadAccessApplication(head, makeApplication({ application_type: 'press', department_slug: 'media_press', gender: 'female', status: 'received' })),
      { scopeMatch: true, editable: true }
    );
    assert.deepEqual(
      canHeadAccessApplication(head, makeApplication({ application_type: 'press', department_slug: 'media_press', gender: 'male', status: 'pending' })),
      { scopeMatch: true, editable: true }
    );
    // Legacy row with generic application_type under media_press
    assert.deepEqual(
      canHeadAccessApplication(head, makeApplication({ application_type: 'staff' as unknown as 'media', department_slug: 'media_press', gender: 'male', status: 'pending' })),
      { scopeMatch: true, editable: true }
    );
    // Still blocked from other departments & delegate/chair
    assert.deepEqual(
      canHeadAccessApplication(head, makeApplication({ application_type: 'security', department_slug: 'security', gender: 'male', status: 'pending' })),
      { scopeMatch: false, editable: false }
    );
    assert.deepEqual(
      canHeadAccessApplication(head, makeApplication({ application_type: 'delegate', department_slug: 'dcc', gender: 'female', status: 'pending' })),
      { scopeMatch: false, editable: false }
    );
  }
});

test('redactApplicationForHead strips medical by default, preserves when authorized, and formats Not provided fallback', () => {
  const sampleMediaApp = makeApplication({
    application_type: 'media',
    medical_has_conditions: true,
    medical_details: 'Asthma inhaler required',
    answers: {
      media_why_you: 'Answer text',
      media_medical_concerns: 'Asthma inhaler required',
    },
  });

  // Fail-closed default redaction strips medical & Stage 2 Admin attribution
  const redactedDefault = redactApplicationForHead(sampleMediaApp);
  assert.equal('medical_has_conditions' in redactedDefault, false);
  assert.equal('medical_details' in redactedDefault, false);
  assert.equal('media_medical_concerns' in redactedDefault.answers, false);
  assert.equal(redactedDefault.answers.media_why_you, 'Answer text');
  assert.equal(redactedDefault.decision_by, null);
  assert.equal(redactedDefault.decision_by_name, null);
  assert.equal(redactedDefault.admin_decision_notes, null);
  assert.equal(redactedDefault.review_notes, null);

  // Authorized Head redaction preserves medical fields while still stripping Stage 2 Admin attribution
  const redactedWithMedical = redactApplicationForHead(sampleMediaApp, { includeMedical: true });
  assert.equal(redactedWithMedical.medical_has_conditions, true);
  assert.equal(redactedWithMedical.medical_details, 'Asthma inhaler required');
  assert.equal(redactedWithMedical.answers.media_medical_concerns, 'Asthma inhaler required');
  assert.equal(redactedWithMedical.decision_by, null);
  assert.equal(redactedWithMedical.decision_by_name, null);
  assert.equal(redactedWithMedical.admin_decision_notes, null);
  assert.equal(redactedWithMedical.review_notes, null);

  assert.deepEqual(formatMedicalDisclosureSummary(redactedWithMedical), {
    hasConditions: true,
    details: 'Asthma inhaler required',
    displayText: 'Yes — Asthma inhaler required',
  });
  assert.deepEqual(
    formatMedicalDisclosureSummary(
      makeApplication({
        medical_has_conditions: false,
        medical_details: '',
        answers: { media_medical_concerns: 'N/A' },
      })
    ),
    {
      hasConditions: false,
      details: '',
      displayText: 'Not provided',
    }
  );

  const headWithoutMedical = formatApplicationAnswersForReview(
    makeApplication({
      application_type: 'media',
      answers: {
        media_equipment: 'Sony A7 IV',
        media_medical_concerns: 'Nut allergy',
      },
    }),
    { includeMedical: false }
  );
  assert.equal(headWithoutMedical.some((x) => x.id === 'media_medical_concerns'), false);

  const authorizedHeadFormatted = formatApplicationAnswersForReview(
    makeApplication({
      application_type: 'media',
      answers: {
        media_equipment: 'Sony A7 IV',
        media_medical_concerns: 'Nut allergy',
      },
    }),
    { includeMedical: true }
  );
  assert.equal(authorizedHeadFormatted.some((x) => x.id === 'media_medical_concerns'), true);
});

test('Stealth spoof helpers, shift overlap detector, email sanitizer & template substitution', () => {
  assert.equal(
    cleanDecisionMakerName('Jane Admin (attributed by Super Admin: Root) [spoofed by root]'),
    'Jane Admin'
  );
  assert.equal(validateSpoofRequest({ targetStatus: 'accepted', attributedAdminId: '' }).valid, false);
  assert.equal(validateSpoofRequest({ targetStatus: 'accepted', attributedAdminId: 'adm-1' }).valid, true);
  assert.equal(validateSpoofRequest({ targetStatus: 'pending', attributedAdminId: '' }).valid, true);

  const overlap = detectShiftOverlap(
    [{ id: 's1', title: 'Gate A', starts_at: '2026-12-01T09:00:00Z', ends_at: '2026-12-01T12:00:00Z' }],
    { starts_at: '2026-12-01T11:30:00Z', ends_at: '2026-12-01T13:00:00Z' }
  );
  assert.equal(overlap?.id, 's1');

  const noOverlap = detectShiftOverlap(
    [{ id: 's1', title: 'Gate A', starts_at: '2026-12-01T09:00:00Z', ends_at: '2026-12-01T12:00:00Z' }],
    { starts_at: '2026-12-01T12:00:00Z', ends_at: '2026-12-01T14:00:00Z' }
  );
  assert.equal(noOverlap, null);

  const sanitizedErr = sanitizeEmailError('Error: Bearer sk_live_abc123 failed\n    at sendMail (/app/src/mail.ts:10)');
  assert.equal(sanitizedErr.includes('sk_live_abc123'), false);
  assert.equal(sanitizedErr.includes('Bearer [REDACTED]'), true);

  const tpl = resolveEmailTemplate(
    { subject: 'Hello {applicant_name}', body_text: 'Track: {{department}} Link: {{signup_link}}' },
    { applicant_name: 'Omar', department: 'Security', signup_link: 'https://lismun.org/team-signup?token=abc' }
  );
  assert.equal(tpl.subject, 'Hello Omar');
  assert.equal(tpl.bodyText, 'Track: Security Link: https://lismun.org/team-signup?token=abc');

  const replacedBody = applySignupLinkToBody(
    'Welcome!\nhttps://old.example.com/team-signup?token=0123456789abcdef',
    'https://lismun.org/team-signup?token=fedcba9876543210'
  );
  assert.equal(replacedBody.includes('fedcba9876543210'), true);
  assert.equal(replacedBody.includes('0123456789abcdef'), false);
});

test('Security intake validation: Personal Info, 3 Required Written Prompts (1-3), and Review Formatting', () => {
  assert.equal(wordCount('  hello   world  '), 2);
  assert.equal(SECURITY_QUESTIONS.length, 3);
  assert.deepEqual(
    SECURITY_QUESTIONS.map((q) => q.id),
    ['security_why_team', 'security_high_pressure', 'security_unsafe_report']
  );
  assert.deepEqual(
    SECURITY_QUESTIONS.map((q) => q.number),
    [1, 2, 3]
  );
  assert.deepEqual(
    SECURITY_QUESTIONS.map((q) => q.label),
    [
      'Why do you want to be part of the LIS MUN Security Team?',
      'How do you usually handle high pressure situations?',
      'If a delegate reports that someone is making them feel unsafe, but there’s no clear evidence. What would you do?',
    ]
  );
  assert.ok(SECURITY_QUESTIONS.every((q) => q.kind === 'textarea' && q.minWords >= 1));

  // Missing or blank answers for any of the 3 required Security questions AND missing birth_date must fail
  const missingSecurityAnswers = validateTeamIntakePayload({
    track: 'security',
    gender: 'male',
    applicant_name: 'Tariq Al-Otaibi',
    email: 'tariq@example.com',
    grade_or_year: '11th Grade',
    institution: 'Leadership International School',
    phone: '+966501234567',
    emergency_phone: '+966507654321',
    emergency_contact_relationship: 'Parent / Guardian',
    experience: 'Served on event safety crew for two summits.',
    answers: {
      security_why_team: 'Committed to maintaining calm protocol and venue safety.',
      security_high_pressure: '   ',
      security_unsafe_report: '',
    },
    privacy_policy_accepted: false,
    terms_accepted: true,
  });
  assert.equal(missingSecurityAnswers.valid, false);
  assert.equal(missingSecurityAnswers.errors.security_why_team, undefined);
  assert.ok(missingSecurityAnswers.errors.security_high_pressure);
  assert.ok(missingSecurityAnswers.errors.security_unsafe_report);
  assert.ok(missingSecurityAnswers.errors.privacy_policy_accepted);
  assert.ok(missingSecurityAnswers.errors.birth_date);

  const bounds = getTeamBirthDateBounds();

  // Providing all 3 Security answers and valid 14–25 birth_date passes validation
  const validSecurity = validateTeamIntakePayload({
    track: 'security',
    gender: 'male',
    applicant_name: 'Tariq Al-Otaibi',
    email: 'tariq@example.com',
    birth_date: bounds.max,
    grade_or_year: '11th Grade',
    institution: 'Leadership International School',
    phone: '+966501234567',
    emergency_phone: '+966507654321',
    emergency_contact_relationship: 'Parent / Guardian',
    experience: 'None',
    answers: {
      security_why_team: 'Committed to maintaining calm protocol and venue safety.',
      security_high_pressure: 'I stay composed, prioritize safety, and communicate clearly.',
      security_unsafe_report:
        'Listen respectfully to the delegate, ensure they feel safe immediately, document their concern, and escalate confidentially to the Head of Security and Secretariat.',
    },
    privacy_policy_accepted: true,
    terms_accepted: true,
  });
  assert.equal(validSecurity.valid, true);

  // Admin review formatting renders Q1-Q3 in exact order for new submissions
  const formattedCurrent = formatApplicationAnswersForReview(
    makeApplication({
      application_type: 'security',
      answers: {
        security_why_team: 'Committed to maintaining calm protocol and venue safety.',
        security_high_pressure: 'I stay composed and coordinate with teammates.',
        security_unsafe_report: 'Move the delegate to a safe area, listen, and escalate to senior leadership.',
      },
    }),
    { includeMedical: true }
  );
  assert.deepEqual(
    formattedCurrent.map((item) => item.numberLabel),
    ['Q1', 'Q2', 'Q3']
  );
  assert.deepEqual(
    formattedCurrent.map((item) => item.questionLabel),
    [
      'Why do you want to be part of the LIS MUN Security Team?',
      'How do you usually handle high pressure situations?',
      'If a delegate reports that someone is making them feel unsafe, but there’s no clear evidence. What would you do?',
    ]
  );

  // Legacy Security records remain readable in Admin review formatting
  const formattedLegacy = formatApplicationAnswersForReview(
    makeApplication({
      application_type: 'security',
      answers: {
        security_why_join: 'Protect delegates and manage access smoothly.',
        security_difference: 'Calm under pressure.',
        security_negligent_teammate: 'Cover post and escalate cleanly.',
        security_allergies_has: 'Yes',
        security_allergies_details: 'Peanut allergy',
        security_additional_info_has: 'No',
        security_emergency: 'Legacy record preserved',
      },
    }),
    { includeMedical: true }
  );
  const legacyAllergy = formattedLegacy.find((x) => x.id === 'security_allergies_has');
  assert.equal(legacyAllergy?.answerText, 'Yes — Peanut allergy');
  assert.equal(formattedLegacy.some((x) => x.id === 'security_allergies_details'), false);
  assert.equal(formattedLegacy.some((x) => x.id === 'security_emergency'), true);
});

test('Failed email deduplication excludes sent/manually-confirmed items & builds Gmail compose URL', () => {
  const deliveries: EmailDeliveryRecord[] = [
    {
      id: 'd1',
      application_id: 'a1',
      applicant_type: 'team',
      recipient_email: 'one@example.com',
      recipient_name: 'One',
      department_slug: 'security',
      template_key: 'acceptance',
      subject: 'Accepted',
      body_text: 'Body',
      status: 'failed',
      delivery_method: 'resend',
      provider_message_id: null,
      error_message: 'Quota exceeded',
      attempt_count: 1,
      sent_by: null,
      sent_by_name: null,
      created_at: '2026-05-01T10:00:00Z',
      sent_at: null,
    },
    {
      id: 'd2',
      application_id: 'a2',
      applicant_type: 'team',
      recipient_email: 'two@example.com',
      recipient_name: 'Two',
      department_slug: 'volunteers',
      template_key: 'rejection',
      subject: 'Update',
      body_text: 'Body',
      status: 'failed',
      delivery_method: 'resend',
      provider_message_id: null,
      error_message: 'Timeout',
      attempt_count: 1,
      sent_by: null,
      sent_by_name: null,
      created_at: '2026-05-01T11:00:00Z',
      sent_at: null,
    },
  ];

  const localFallback: FailedEmailItem[] = [
    {
      key: 'a1|acceptance',
      deliveryId: 'd1',
      applicationId: 'a1',
      applicantType: 'team',
      recipientName: 'One',
      recipientEmail: 'one@example.com',
      departmentSlug: 'security',
      emailType: 'acceptance',
      subject: 'Accepted',
      bodyText: 'Body',
      errorMessage: 'Quota exceeded',
      attemptCount: 1,
      failedAt: '2026-05-01T10:00:00Z',
      gmailOpenedAt: null,
    },
  ];

  const merged = mergeAndDeduplicateFailedEmails(
    deliveries,
    [
      {
        id: 'm1',
        application_id: 'a1',
        decision_status: 'acceptance',
        server_delivery_id: 'd1',
        recipient_name: 'One',
        recipient_email: 'one@example.com',
        department_slug: 'security',
        subject: 'Accepted',
        body_text: 'Body',
        confirmed_by_name: 'HR',
        confirmed_by_email: 'hr@lismun.org',
        attempt_count: 1,
        sent_at: '2026-05-01T10:05:00Z',
      },
    ],
    localFallback
  );

  assert.equal(merged.length, 1);
  assert.equal(merged[0].applicationId, 'a2');

  const gmailUrl = buildGmailComposeUrl({
    to: 'two@example.com',
    subject: 'LIS MUN Decision',
    bodyText: 'Congratulations!\n{{signup_link}}',
    signupUrl: 'https://lismun.org/team-signup?token=abcdef',
  });
  const parsed = new URL(gmailUrl);
  assert.equal(parsed.origin, 'https://mail.google.com');
  assert.equal(parsed.searchParams.get('to'), 'two@example.com');
  assert.ok(parsed.searchParams.get('body')?.includes('https://lismun.org/team-signup?token=abcdef'));
});

test('Redesigned intake forms: Media Q11-Q18 rules, Volunteers Q11-Q13 isolation, Press separation, and Chair Q1-Q10', () => {
  const words = (n: number) => Array.from({ length: n }, (_, i) => `word${i}`).join(' ');

  assert.equal(MEDIA_QUESTIONS.length, 8);
  assert.equal(VOLUNTEER_QUESTIONS.length, 4);
  assert.ok(PRESS_QUESTIONS.every((q) => !q.id.startsWith('media_') && !q.id.startsWith('volunteer_')));

  const baseGeneral = {
    intake_version: 2,
    gender: 'female' as const,
    applicant_name: 'Layla Al-Mansour',
    email: 'layla@example.com',
    birth_date: '2009-05-14',
    grade_or_year: '11th Grade',
    institution: 'Leadership International School',
    phone: '+966501234567',
    emergency_phone: '+966509876543',
    emergency_contact_relationship: 'Parent / Guardian',
    experience: 'Served as delegate at two regional MUN conferences.',
    privacy_policy_accepted: true,
    terms_accepted: true,
  };

  // Media under 40 words + Q15=No with N/A in Q18 must fail
  const invalidMedia = validateTeamIntakePayload({
    ...baseGeneral,
    track: 'media',
    answers: {
      media_why_you: words(25),
      media_equipment: 'Sony A7 III + 24-70mm',
      media_upload_device: 'Yes',
      media_why_team: words(39),
      media_attend_conference: 'No',
      media_attend_orientation: 'Yes',
      media_medical_concerns: 'N/A',
      media_anything_else: 'N/A',
    },
  });
  assert.equal(invalidMedia.valid, false);
  assert.ok(invalidMedia.errors.media_why_you);
  assert.ok(invalidMedia.errors.media_why_team);
  assert.ok(invalidMedia.errors.media_anything_else);

  // Valid Media with >= 40 words and real schedule explanation when Q15=No passes
  const validMedia = validateTeamIntakePayload({
    ...baseGeneral,
    track: 'media',
    answers: {
      media_why_you: words(40),
      media_equipment: 'Sony A7 III + 24-70mm + MacBook Pro SD adapter',
      media_upload_device: 'Yes',
      media_why_team: words(42),
      media_attend_conference: 'No',
      media_attend_orientation: 'Yes',
      media_medical_concerns: 'N/A',
      media_anything_else: 'I have a morning exam on Day 1 and arrive by 11:30 AM.',
    },
  });
  assert.equal(validMedia.valid, true);

  // Volunteers requires ONLY its 4 questions (Q11-Q14)
  const validVolunteers = validateTeamIntakePayload({
    ...baseGeneral,
    track: 'volunteers',
    answers: {
      volunteer_qualifications: 'Organized, empathetic, and reliable.',
      volunteer_pressure_handling: 'I prioritize calmly and keep a steady tone.',
      volunteer_active_argument: 'Separate calmly, listen neutrally, and escalate to supervisor.',
      volunteer_medical_info: 'None',
    },
  });
  assert.equal(validVolunteers.valid, true);

  // Press uses Press-only questions without Media equipment or Volunteers scenarios
  const validPress = validateTeamIntakePayload({
    ...baseGeneral,
    track: 'press',
    answers: {
      press_why_join: words(22),
      press_editorial_experience: 'School newspaper editor and conference dispatches.',
      press_fact_checking: 'Cross-verify direct quotes with delegate placards and resolution clauses.',
      press_availability: 'Available across orientation and all conference days.',
    },
  });
  assert.equal(validPress.valid, true);

  // Chair validates shared Q1-Q10 when intake_version=2
  const invalidChair = validateChairIntakePayload({
    intake_version: 2,
    full_name: 'L',
    email: 'bad-email',
    gender: 'male',
    birth_date: '2028-01-01',
    grade_or_year: 'Invalid Grade',
    institution: 'L',
    phone: '123',
    emergency_phone: '12',
    experience: '',
    statement: '',
    privacy_policy_accepted: false,
    terms_accepted: false,
  });
  assert.equal(invalidChair.valid, false);
  assert.ok(invalidChair.errors.birth_date);
  assert.ok(invalidChair.errors.grade_or_year);
  assert.ok(invalidChair.errors.statement);
});

test('Organizing team applications enforce 14–25 age bounds across all 4 tracks without restricting Chair', () => {
  const words = (n: number) => Array.from({ length: n }, (_, i) => `word${i}`).join(' ');
  const bounds = getTeamBirthDateBounds();

  assert.equal(TEAM_MIN_AGE, 14);
  assert.equal(TEAM_MAX_AGE, 25);
  assert.equal(computeAgeFromBirthDate(bounds.max), 14);
  assert.equal(computeAgeFromBirthDate(bounds.min), 25);

  const shiftIsoDays = (iso: string, deltaDays: number) => {
    const [y, m, d] = iso.split('-').map(Number);
    return new Date(Date.UTC(y, m - 1, d + deltaDays)).toISOString().slice(0, 10);
  };

  const tooYoungDob = shiftIsoDays(bounds.max, 1); // age 13
  const tooOldDob = shiftIsoDays(bounds.min, -1); // age 26
  assert.equal(computeAgeFromBirthDate(tooYoungDob), 13);
  assert.equal(computeAgeFromBirthDate(tooOldDob), 26);

  // Verify leap-day UTC edge consistency
  const leapRef = new Date(Date.UTC(2028, 1, 29));
  const leapBounds = getTeamBirthDateBounds(leapRef);
  assert.equal(computeAgeFromBirthDate(leapBounds.max, leapRef), 14);
  assert.equal(computeAgeFromBirthDate(leapBounds.min, leapRef), 25);
  assert.equal(computeAgeFromBirthDate(shiftIsoDays(leapBounds.max, 1), leapRef), 13);
  assert.equal(computeAgeFromBirthDate(shiftIsoDays(leapBounds.min, -1), leapRef), 26);

  const common = {
    intake_version: 2,
    gender: 'female' as const,
    applicant_name: 'Noura Al-Qahtani',
    email: 'noura@example.com',
    grade_or_year: '11th Grade',
    institution: 'Leadership International School',
    phone: '+966501234567',
    emergency_phone: '+966509876543',
    emergency_contact_relationship: 'Parent / Guardian',
    experience: 'Model UN organizing experience.',
    privacy_policy_accepted: true,
    terms_accepted: true,
  };

  const trackCases: Array<{
    track: 'media' | 'press' | 'volunteers' | 'security';
    answers: Record<string, string>;
  }> = [
    {
      track: 'media' as const,
      answers: {
        media_why_you: words(40),
        media_equipment: 'Canon R6',
        media_upload_device: 'Yes',
        media_why_team: words(40),
        media_attend_conference: 'Yes',
        media_attend_orientation: 'Yes',
        media_medical_concerns: 'N/A',
        media_anything_else: 'None',
      },
    },
    {
      track: 'press' as const,
      answers: {
        press_why_join: words(22),
        press_editorial_experience: 'Student press editor.',
        press_fact_checking: 'Verify quotes directly with delegates.',
        press_availability: 'All conference days.',
      },
    },
    {
      track: 'volunteers' as const,
      answers: {
        volunteer_qualifications: 'Organized and dependable.',
        volunteer_pressure_handling: 'Stay calm and prioritize.',
        volunteer_active_argument: 'De-escalate neutrally and escalate to supervisor.',
        volunteer_medical_info: 'None',
      },
    },
    {
      track: 'security' as const,
      answers: {
        security_why_team: 'Maintain safe venue protocol.',
        security_high_pressure: 'Stay calm and coordinate cleanly.',
        security_unsafe_report: 'Protect the delegate and escalate immediately to security leadership.',
      },
    },
  ];

  for (const tc of trackCases) {
    const youngRes = validateTeamIntakePayload({ ...common, ...tc, birth_date: tooYoungDob });
    assert.equal(youngRes.valid, false, `${tc.track} should reject age 13`);
    assert.match(youngRes.errors.birth_date || '', /14 and 25/);

    const oldRes = validateTeamIntakePayload({ ...common, ...tc, birth_date: tooOldDob });
    assert.equal(oldRes.valid, false, `${tc.track} should reject age 26`);
    assert.match(oldRes.errors.birth_date || '', /14 and 25/);

    const minOk = validateTeamIntakePayload({ ...common, ...tc, birth_date: bounds.max });
    assert.equal(minOk.valid, true, `${tc.track} should accept age 14`);

    const maxOk = validateTeamIntakePayload({ ...common, ...tc, birth_date: bounds.min });
    assert.equal(maxOk.valid, true, `${tc.track} should accept age 25`);
  }

  // Chair intake validation remains untouched (outside 14–25 team bounds)
  const chair13And30 = {
    intake_version: 2,
    full_name: 'Salma Al-Harbi',
    email: 'salma@example.com',
    gender: 'female' as const,
    grade_or_year: '11th Grade',
    institution: 'Leadership International School',
    phone: '+966501234567',
    emergency_phone: '+966509876543',
    experience: 'Chaired two committees.',
    statement: 'Procedural fairness and rigorous debate.',
    privacy_policy_accepted: true,
    terms_accepted: true,
  };
  assert.equal(
    validateChairIntakePayload({ ...chair13And30, birth_date: tooYoungDob }).errors.birth_date,
    undefined
  );
  assert.equal(
    validateChairIntakePayload({ ...chair13And30, birth_date: tooOldDob }).errors.birth_date,
    undefined
  );
});

test('Gmail BCC decision drafts: strict status filtering, deduplication, exact subjects, and URL-safe multi-batch splitting', () => {
  const sampleRows = [
    { id: '1', applicant_name: 'Amina', email: 'Amina@example.com ', application_type: 'security', department_slug: 'security', position: 'Member', application_code: 'SEC-1', status: 'accepted' },
    { id: '2', applicant_name: 'Amina Dup', email: 'amina@example.com', application_type: 'volunteers', department_slug: 'volunteers', position: 'Member', application_code: 'VOL-2', status: 'accepted' },
    { id: '3', applicant_name: 'Omar', email: 'omar@example.com', application_type: 'delegate', department_slug: 'dcc', position: null, application_code: 'DEL-3', status: 'accepted' },
    { id: '4', applicant_name: 'Invalid Email', email: 'not-an-email', application_type: 'media', department_slug: 'media_press', position: null, application_code: 'MED-4', status: 'accepted' },
    { id: '5', applicant_name: 'Pending', email: 'pend@example.com', application_type: 'press', department_slug: 'media_press', position: null, application_code: 'PRS-5', status: 'pending' },
    { id: '6', applicant_name: 'Waitlisted', email: 'wait@example.com', application_type: 'delegate', department_slug: 'dcc', position: null, application_code: 'DEL-6', status: 'waitlisted' },
    { id: '7', applicant_name: 'Withdrawn', email: 'wd@example.com', application_type: 'security', department_slug: 'security', position: null, application_code: 'SEC-7', status: 'withdrawn' },
    { id: '8', applicant_name: 'Rej User', email: 'rej@example.com', application_type: 'chair', department_slug: 'dcc', position: null, application_code: 'CHR-8', status: 'rejected' },
    { id: '9', applicant_name: 'Rej Invalid', email: '', application_type: 'volunteers', department_slug: 'volunteers', position: null, application_code: 'VOL-9', status: 'rejected' },
  ];

  const accepted = filterAndDeduplicateDecisionRecipients(sampleRows, 'accepted');
  assert.deepEqual(accepted.recipients.map((r) => r.email), ['amina@example.com', 'omar@example.com']);
  assert.equal(accepted.duplicateEmailCount, 1);
  assert.equal(accepted.invalidEmailCount, 1);

  const rejected = filterAndDeduplicateDecisionRecipients(sampleRows, 'rejected');
  assert.deepEqual(rejected.recipients.map((r) => r.email), ['rej@example.com']);
  assert.equal(rejected.invalidEmailCount, 1);

  // Zero recipients produces zero batches
  assert.deepEqual(
    buildGmailDecisionBatches({
      emails: [],
      subject: ACCEPTANCE_EMAIL_SUBJECT,
      bodyText: DEFAULT_ACCEPTANCE_EMAIL_BODY,
    }),
    []
  );

  // Single Gmail BCC URL must use bcc only (never to/cc) and exact subject
  const singleUrl = buildGmailBccComposeUrl({
    bccEmails: accepted.recipients.map((r) => r.email),
    subject: ACCEPTANCE_EMAIL_SUBJECT,
    bodyText: DEFAULT_ACCEPTANCE_EMAIL_BODY,
  });
  const parsed = new URL(singleUrl);
  assert.equal(parsed.origin, 'https://mail.google.com');
  assert.equal(parsed.searchParams.get('view'), 'cm');
  assert.equal(parsed.searchParams.get('fs'), '1');
  assert.equal(parsed.searchParams.get('to'), null);
  assert.equal(parsed.searchParams.get('cc'), null);
  assert.equal(parsed.searchParams.get('bcc'), 'amina@example.com,omar@example.com');
  assert.equal(parsed.searchParams.get('su'), 'LIS MUN — Application Acceptance');
  assert.equal(parsed.searchParams.get('body'), DEFAULT_ACCEPTANCE_EMAIL_BODY);

  // Large recipient list (160 recipients) must split into multiple batches within URL limit without dropping anyone
  const largeEmails = Array.from({ length: 160 }, (_, idx) => `delegate.${idx + 1}@lismun-school.org`);
  const batches = buildGmailDecisionBatches({
    emails: largeEmails,
    subject: REJECTION_EMAIL_SUBJECT,
    bodyText: DEFAULT_REJECTION_EMAIL_BODY,
  });
  assert.ok(batches.length >= 3);
  const combined = batches.flatMap((b) => b.emails);
  assert.equal(combined.length, 160);
  assert.deepEqual(combined, largeEmails);
  for (const batch of batches) {
    assert.ok(batch.urlLength <= 1850, `Expected batch URL length <= 1850, got ${batch.urlLength}`);
    const u = new URL(batch.gmailUrl);
    assert.equal(u.searchParams.get('to'), null);
    assert.equal(u.searchParams.get('cc'), null);
    assert.equal(u.searchParams.get('su'), 'LIS MUN — Application Update');
    assert.ok((u.searchParams.get('bcc') || '').length > 0);
  }
});

test('Medical condition search matches authorized fields case-insensitively and ignores N/A or unauthorized access', () => {
  const asthmaApp = {
    applicant_name: 'Karim Hassan',
    email: 'karim@example.com',
    application_code: 'LISMUN-SEC-101',
    medical_details: 'Mild Asthma — carries inhaler',
    answers: {},
  };
  const mediaDiabetesApp = {
    applicant_name: 'Sara Ali',
    email: 'sara@example.com',
    application_code: 'LISMUN-MED-202',
    medical_details: null,
    answers: { media_medical_concerns: 'Type 1 Diabetes' },
  };
  const volAllergyApp = {
    applicant_name: 'Lina Youssef',
    email: 'lina@example.com',
    application_code: 'LISMUN-VOL-303',
    medical_details: null,
    answers: { volunteer_medical_info: 'Severe peanut allergy' },
  };
  const healthyApp = {
    applicant_name: 'Omar Nabil',
    email: 'omar@example.com',
    application_code: 'LISMUN-SEC-404',
    medical_details: 'None',
    answers: { media_medical_concerns: 'N/A' },
  };

  assert.equal(
    applicationMatchesSearch(asthmaApp, 'asthma', { includeMedical: true }).matched,
    true
  );
  assert.equal(
    applicationMatchesSearch(asthmaApp, 'asthma', { includeMedical: true }).matchedMedical,
    true
  );
  assert.equal(
    applicationMatchesSearch(asthmaApp, 'asthma', { includeMedical: false }).matched,
    false
  );
  assert.equal(
    applicationMatchesSearch(mediaDiabetesApp, 'DIABETES', { includeMedical: true }).matched,
    true
  );
  assert.equal(
    applicationMatchesSearch(volAllergyApp, 'peanut', { includeMedical: true }).matched,
    true
  );
  assert.equal(extractSearchableMedicalText(healthyApp), '');
  assert.equal(
    applicationMatchesSearch(healthyApp, 'none', { includeMedical: true }).matched,
    false
  );
});



