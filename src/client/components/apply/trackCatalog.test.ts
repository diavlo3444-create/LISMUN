import test from 'node:test';
import assert from 'node:assert/strict';
import {
  TEAM_EXPERIENCES,
  countCompletedQuestions,
  getProfileChecksSummary,
  getTrackQuestions,
  isTrackOpen,
  parseStoredDraft,
  sanitizeDraftForStorage,
  validateStep1Profile,
  validateStep2Questions,
  validateStep3Supporting,
  type Step1ProfileValues,
} from './trackCatalog.ts';
import type { DepartmentRecord } from '../../../shared/types.ts';

function makeDepartments(overrides: Partial<Record<string, boolean>> = {}): DepartmentRecord[] {
  return [
    {
      id: 'd-mp',
      slug: 'media_press',
      name: 'Media & Press',
      description: 'Media and Press',
      is_sectioned: true,
      has_public_intake: true,
      registration_open: overrides.media_press ?? true,
      updated_at: '2026-01-01T00:00:00Z',
    },
    {
      id: 'd-vol',
      slug: 'volunteers',
      name: 'Volunteers',
      description: 'Volunteers',
      is_sectioned: true,
      has_public_intake: true,
      registration_open: overrides.volunteers ?? true,
      updated_at: '2026-01-01T00:00:00Z',
    },
    {
      id: 'd-sec',
      slug: 'security',
      name: 'Security',
      description: 'Security',
      is_sectioned: true,
      has_public_intake: true,
      registration_open: overrides.security ?? true,
      updated_at: '2026-01-01T00:00:00Z',
    },
  ];
}

function validProfile(): Step1ProfileValues {
  return {
    applicantName: 'Layla Al-Mansoor',
    email: 'layla@example.com',
    gender: 'female',
    birthDate: '2008-05-14',
    gradeOrYear: '11th Grade',
    institution: 'Leadership International School',
    countryCode: 'SA',
    phoneLocal: '501234567',
    emergencyCountryCode: 'SA',
    emergencyPhoneLocal: '509876543',
    emergencyRelationship: 'Parent / Guardian',
    experience: 'Served as delegate in LISMUN 2025.',
  };
}

function fortyWords(prefix: string): string {
  return `${prefix} ` + Array.from({ length: 42 }, (_, i) => `word${i}`).join(' ');
}

test('TEAM_EXPERIENCES keeps all 4 organizing tracks distinct with exact question counts', () => {
  assert.deepEqual(
    TEAM_EXPERIENCES.map((t) => t.id),
    ['media', 'volunteers', 'press', 'security']
  );
  assert.equal(getTrackQuestions('media').length, 8);
  assert.equal(getTrackQuestions('volunteers').length, 4);
  assert.equal(getTrackQuestions('press').length, 4);
  assert.equal(getTrackQuestions('security').length, 3);

  for (const team of TEAM_EXPERIENCES) {
    assert.ok(team.responsibilities.length >= 2);
    assert.ok(team.requirements.length >= 2);
    assert.equal(team.questionCount, getTrackQuestions(team.id).length);
  }
});

test('isTrackOpen keeps Media and Press switches independent while respecting department registration_open', () => {
  const openDepts = makeDepartments({ media_press: true, volunteers: false });
  assert.equal(isTrackOpen('media', openDepts, { team_media_open: true, team_press_open: false }), true);
  assert.equal(isTrackOpen('press', openDepts, { team_media_open: true, team_press_open: false }), false);
  assert.equal(isTrackOpen('volunteers', openDepts, { team_volunteers_open: true }), false);

  const closedMp = makeDepartments({ media_press: false });
  assert.equal(isTrackOpen('media', closedMp, { team_media_open: true }), false);
  assert.equal(isTrackOpen('press', closedMp, { team_press_open: true }), false);
});

test('Step 1 validation distinguishes Security birth-date optionality from strict age checks', () => {
  const base = validProfile();
  assert.deepEqual(validateStep1Profile('media', base), {});
  assert.deepEqual(validateStep1Profile('security', { ...base, birthDate: '' }), {});

  const missingBirthNonSecurity = validateStep1Profile('press', { ...base, birthDate: '' });
  assert.ok(missingBirthNonSecurity.birth_date);

  const profileCounts = getProfileChecksSummary('security', { ...base, birthDate: '' });
  assert.equal(profileCounts.done, profileCounts.total);
});

test('Step 2 validation isolates per-track rules and enforces Media schedule explanation when No selected', () => {
  const mediaValid = {
    media_why_you: fortyWords('Visual storytelling'),
    media_equipment: 'Sony A7IV with 24-70mm lens',
    media_upload_device: 'Yes',
    media_why_team: fortyWords('Conference motivation'),
    media_attend_conference: 'Yes',
    media_attend_orientation: 'No',
    media_medical_concerns: 'N/A',
    media_anything_else: 'N/A',
  };

  // Saying No to orientation with "N/A" in Q18 must fail Q18 validation
  const errsBad = validateStep2Questions('media', mediaValid);
  assert.ok(errsBad.media_anything_else);

  const errsOk = validateStep2Questions('media', {
    ...mediaValid,
    media_anything_else: 'I have an exam during the first hour of orientation and will arrive right after.',
  });
  assert.deepEqual(errsOk, {});

  const pressCount = countCompletedQuestions('press', {
    press_why_join: fortyWords('Reporting'),
    press_editorial_experience: 'Dispatches and interviews',
  });
  assert.deepEqual(pressCount, { done: 2, total: 4 });
});

test('Step 3 supporting validation permits empty portfolio and validates http/https URLs', () => {
  assert.deepEqual(validateStep3Supporting('press', ''), {});
  assert.deepEqual(validateStep3Supporting('media', 'https://vimeo.com/example'), {});
  assert.ok(validateStep3Supporting('press', 'ftp://invalid.example').portfolio_url);
  assert.deepEqual(validateStep3Supporting('security', 'not-shown'), {});
});

test('Draft storage strips confidential medical fields and preserves per-track answer isolation', () => {
  const sanitized = sanitizeDraftForStorage({
    step: 3,
    track: 'media',
    gender: 'female',
    applicantName: 'Layla Al-Mansoor',
    email: 'layla@example.com',
    birthDate: '2008-05-14',
    gradeOrYear: '11th Grade',
    institution: 'Leadership International School',
    countryCode: 'SA',
    phoneLocal: '501234567',
    emergencyCountryCode: 'SA',
    emergencyPhoneLocal: '509876543',
    emergencyRelationship: 'Parent / Guardian',
    experience: 'MUN delegate',
    attachments: [],
    answersByTrack: {
      media: {
        media_equipment: 'Canon EOS R6',
        media_medical_concerns: 'Severe peanut allergy',
      },
      press: {
        press_why_join: 'Interested in live newsroom dispatches.',
      },
      volunteers: {
        volunteer_qualifications: 'Organized and calm.',
        volunteer_medical_info: 'Carries EpiPen for nut allergy',
      },
      security: {
        security_allergies_details: 'Asthma inhaler',
      },
    },
    portfolioUrl: 'https://example.com/reel',
  });

  // Medical fields must never be written into localStorage draft JSON
  assert.equal(sanitized.answersByTrack.media.media_medical_concerns, undefined);
  assert.equal(sanitized.answersByTrack.volunteers.volunteer_medical_info, undefined);
  assert.equal(sanitized.answersByTrack.volunteers.volunteer_qualifications, 'Organized and calm.');
  assert.equal(sanitized.answersByTrack.security.security_allergies_details, undefined);
  assert.equal(sanitized.answersByTrack.media.media_equipment, 'Canon EOS R6');
  assert.equal(
    sanitized.answersByTrack.press.press_why_join,
    'Interested in live newsroom dispatches.'
  );

  const restored = parseStoredDraft(JSON.stringify(sanitized));
  assert.ok(restored);
  assert.equal(restored.step, 3);
  assert.equal(restored.track, 'media');
  assert.equal(restored.answersByTrack.media.media_equipment, 'Canon EOS R6');
  assert.equal(
    restored.answersByTrack.press.press_why_join,
    'Interested in live newsroom dispatches.'
  );
  assert.equal(restored.portfolioUrl, 'https://example.com/reel');
});

test('Legacy v2 drafts migrate gracefully into Step 1 or Step 2', () => {
  const legacyV2 = JSON.stringify({
    step: 3,
    track: 'volunteers',
    applicantName: 'Tariq',
    answersByTrack: {
      volunteers: { volunteer_why_lismun: 'Excited to serve delegates' },
    },
  });
  const parsed = parseStoredDraft(legacyV2);
  assert.ok(parsed);
  assert.equal(parsed.track, 'volunteers');
  assert.equal(parsed.step, 2);
  assert.equal(parsed.answersByTrack.volunteers.volunteer_why_lismun, 'Excited to serve delegates');
  assert.equal(parsed.answersByTrack.volunteers.volunteer_qualifications, undefined);
  assert.equal(parsed.answersByTrack.volunteers.volunteer_pressure_handling, undefined);
  assert.equal(parsed.answersByTrack.volunteers.volunteer_active_argument, undefined);
  assert.equal(parsed.answersByTrack.volunteers.volunteer_medical_info, undefined);
});

test('Volunteer Step 2 validation rejects empty and whitespace-only answers across all 4 questions', () => {
  const emptyErrs = validateStep2Questions('volunteers', {});
  assert.ok(emptyErrs.volunteer_qualifications);
  assert.ok(emptyErrs.volunteer_pressure_handling);
  assert.ok(emptyErrs.volunteer_active_argument);
  assert.ok(emptyErrs.volunteer_medical_info);

  const spaceErrs = validateStep2Questions('volunteers', {
    volunteer_qualifications: '   \t\n ',
    volunteer_pressure_handling: '   ',
    volunteer_active_argument: '\n',
    volunteer_medical_info: '  ',
  });
  assert.ok(spaceErrs.volunteer_qualifications);
  assert.ok(spaceErrs.volunteer_pressure_handling);
  assert.ok(spaceErrs.volunteer_active_argument);
  assert.ok(spaceErrs.volunteer_medical_info);

  const valid = validateStep2Questions('volunteers', {
    volunteer_qualifications: 'Dependable, calm, and proactive.',
    volunteer_pressure_handling: 'Stay composed, breathe, and prioritize tasks.',
    volunteer_active_argument: 'De-escalate neutrally and notify my supervisor.',
    volunteer_medical_info: 'None',
  });
  assert.deepEqual(valid, {});
  assert.deepEqual(
    countCompletedQuestions('volunteers', {
      volunteer_qualifications: 'Dependable',
      volunteer_pressure_handling: 'Calm',
      volunteer_active_argument: 'De-escalate',
    }),
    { done: 3, total: 4 }
  );
});
