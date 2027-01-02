import { parsePhoneNumberFromString, type CountryCode } from 'libphonenumber-js';
import type { ConferenceApplication } from './types.ts';

export const LEGAL_CONSENT_VERSION = '2026-11-26';

export const EMERGENCY_RELATIONSHIP_OPTIONS = [
  'Parent / Guardian',
  'Sibling',
  'Grandparent',
  'Aunt / Uncle',
  'Other Relative',
  'Other',
] as const;

export type EmergencyRelationshipOption = (typeof EMERGENCY_RELATIONSHIP_OPTIONS)[number];

export const GRADE_OPTIONS = [
  '9th Grade',
  '10th Grade',
  '11th Grade',
  '12th Grade',
  'First year university',
] as const;

export type GradeOption = (typeof GRADE_OPTIONS)[number];

export interface CountryDialOption {
  code: string;
  dial: string;
  label: string;
}

export const COUNTRY_DIAL_CODES: readonly CountryDialOption[] = [
  { code: 'SA', dial: '+966', label: 'Saudi Arabia (+966)' },
  { code: 'AE', dial: '+971', label: 'United Arab Emirates (+971)' },
  { code: 'BH', dial: '+973', label: 'Bahrain (+973)' },
  { code: 'KW', dial: '+965', label: 'Kuwait (+965)' },
  { code: 'QA', dial: '+974', label: 'Qatar (+974)' },
  { code: 'OM', dial: '+968', label: 'Oman (+968)' },
  { code: 'EG', dial: '+20', label: 'Egypt (+20)' },
  { code: 'JO', dial: '+962', label: 'Jordan (+962)' },
  { code: 'LB', dial: '+961', label: 'Lebanon (+961)' },
  { code: 'GB', dial: '+44', label: 'United Kingdom (+44)' },
  { code: 'US', dial: '+1', label: 'United States / Canada (+1)' },
  { code: 'PK', dial: '+92', label: 'Pakistan (+92)' },
  { code: 'IN', dial: '+91', label: 'India (+91)' },
  { code: 'TR', dial: '+90', label: 'Turkey (+90)' },
  { code: 'DE', dial: '+49', label: 'Germany (+49)' },
  { code: 'FR', dial: '+33', label: 'France (+33)' },
  { code: 'INTL', dial: '+', label: 'Other International (+)' },
] as const;

export interface IntakeQuestion {
  id: string;
  number?: number;
  label: string;
  minWords: number;
  kind?: 'textarea' | 'yes_no';
  hint?: string;
  allowNA?: boolean;
  confidentialMedical?: boolean;
  placeholder: string;
}

export const SECURITY_QUESTIONS: readonly IntakeQuestion[] = [
  {
    id: 'security_why_team',
    number: 1,
    label: 'Why do you want to be part of the LIS MUN Security Team?',
    minWords: 1,
    kind: 'textarea',
    placeholder: 'Write your answer here...',
  },
  {
    id: 'security_high_pressure',
    number: 2,
    label: 'How do you usually handle high pressure situations?',
    minWords: 1,
    kind: 'textarea',
    placeholder: 'Write your answer here...',
  },
  {
    id: 'security_unsafe_report',
    number: 3,
    label:
      'If a delegate reports that someone is making them feel unsafe, but there’s no clear evidence. What would you do?',
    minWords: 1,
    kind: 'textarea',
    placeholder: 'Write your answer here...',
  },
] as const;

export const MEDIA_QUESTIONS: readonly IntakeQuestion[] = [
  {
    id: 'media_why_you',
    number: 11,
    label: 'Why should we choose you over other applicants?',
    minWords: 40,
    kind: 'textarea',
    hint: 'Minimum 40 words required.',
    placeholder:
      'Highlight your visual craft, reliability under conference pressure, and what sets your work apart...',
  },
  {
    id: 'media_equipment',
    number: 12,
    label: 'What equipment do you use?',
    minWords: 1,
    kind: 'textarea',
    hint: 'Examples: camera, camera model, lenses, gimbal, microphone, etc.',
    placeholder:
      'List your camera body, model, lenses, audio gear, or phone/stabilizer setup...',
  },
  {
    id: 'media_upload_device',
    number: 13,
    label:
      'Do you have access to a device (e.g. laptop, adapter, or card reader) that allows you to upload footage from your camera to the shared drive?',
    minWords: 1,
    kind: 'yes_no',
    placeholder: 'Select Yes or No',
  },
  {
    id: 'media_why_team',
    number: 14,
    label: 'Why do you want to be part of this Media Team?',
    minWords: 40,
    kind: 'textarea',
    hint: 'Minimum 40 words required.',
    placeholder:
      'Share your motivation for documenting LIS MUN committees, debates, and conference atmosphere...',
  },
  {
    id: 'media_attend_conference',
    number: 15,
    label: 'Are you able to attend the entire MUN conference?',
    minWords: 1,
    kind: 'yes_no',
    hint: 'If you select No, please explain your schedule constraints in Question 18 below.',
    placeholder: 'Select Yes or No',
  },
  {
    id: 'media_attend_orientation',
    number: 16,
    label: 'Are you able to attend the orientation/meeting before the MUN?',
    minWords: 1,
    kind: 'yes_no',
    hint: 'If you select No, please explain your schedule constraints in Question 18 below.',
    placeholder: 'Select Yes or No',
  },
  {
    id: 'media_medical_concerns',
    number: 17,
    label: 'Do you have any medical concerns we should be aware of?',
    minWords: 1,
    kind: 'textarea',
    allowNA: true,
    confidentialMedical: true,
    hint: 'Enter N/A if none apply. Visible only to authorized Secretariat Admins.',
    placeholder: 'Describe any allergies or medical considerations, or write N/A...',
  },
  {
    id: 'media_anything_else',
    number: 18,
    label: 'Anything else you would like us to know?',
    minWords: 1,
    kind: 'textarea',
    allowNA: true,
    hint: 'Enter N/A if nothing additional applies, unless you answered No to Question 15 or 16.',
    placeholder:
      'Include availability explanations if you selected No above, portfolio links, or write N/A...',
  },
] as const;

export const VOLUNTEER_QUESTIONS: readonly IntakeQuestion[] = [
  {
    id: 'volunteer_qualifications',
    number: 11,
    label:
      'What qualifications do you believe a good volunteer has, and how do you embody them?',
    minWords: 1,
    kind: 'textarea',
    placeholder: 'Type your answer...',
  },
  {
    id: 'volunteer_pressure_handling',
    number: 12,
    label:
      'MUNs can be pressuring. As volunteers, you must remain calm and contained under pressure. How would you deal with that?',
    minWords: 1,
    kind: 'textarea',
    placeholder: 'Type your answer...',
  },
  {
    id: 'volunteer_active_argument',
    number: 13,
    label:
      'If a chair, delegate, or a fellow volunteer is engaging in an active argument, how would you act?',
    minWords: 1,
    kind: 'textarea',
    placeholder: 'Type your answer...',
  },
  {
    id: 'volunteer_medical_info',
    number: 14,
    label:
      'Do you have any medical excuse(s), medication(s), or allergy(s) we should be aware of?',
    minWords: 1,
    kind: 'textarea',
    allowNA: true,
    confidentialMedical: true,
    placeholder: 'If none, write None',
  },
] as const;

export const PRESS_QUESTIONS: readonly IntakeQuestion[] = [
  {
    id: 'press_equipment',
    number: 12,
    label: 'What equipment do you use?',
    minWords: 1,
    kind: 'textarea',
    hint: 'List any cameras or other photography equipment you use, including models where possible.',
    placeholder:
      'E.g. Nikon D5300 camera, Sony Cyber-shot, lenses, or other equipment...',
  },
  {
    id: 'press_upload_device',
    number: 13,
    label:
      'Do you have access to a device (e.g. laptop, adapter, or card reader) that allows you to upload footage from your camera to the shared drive?',
    minWords: 1,
    kind: 'yes_no',
    placeholder: 'Select Yes or No',
  },
  {
    id: 'press_why_team',
    number: 14,
    label: 'Why do you want to be part of this Press Team?',
    minWords: 40,
    kind: 'textarea',
    hint: 'Minimum 40 words required.',
    placeholder:
      'Share your interest in photography, capturing candid moments, developing your skills, and contributing to the LIS MUN Media Team...',
  },
] as const;

export const QUESTIONS_BY_TRACK: Record<
  'security' | 'media' | 'press' | 'volunteers',
  readonly IntakeQuestion[]
> = {
  security: SECURITY_QUESTIONS,
  media: MEDIA_QUESTIONS,
  press: PRESS_QUESTIONS,
  volunteers: VOLUNTEER_QUESTIONS,
};

// Map legacy & current keys to human-readable labels for Admin/Head review panels
const LEGACY_AND_CURRENT_LABELS: Record<string, string> = {
  security_why_join: 'Why are you interested in joining LIS MUN as Security?',
  security_difference: 'What makes you different from other candidates?',
  security_negligent_teammate:
    'You notice that one of your fellow security members is ignoring their responsibilities. What would you do?',
  security_allergies_has: 'Do you have any allergies?',
  security_additional_info_has:
    'Do you have any inquiries or additional information you would like us to know?',
  security_emergency: 'Emergency Problem-Solving Scenario',
  security_teamwork: 'Teamwork & Chain of Command',
  security_motivation: 'Motivation & Commitment',
  security_bullying: 'Handling Harassment or Bullying',
  security_allergies_details: 'Allergy Details & Accommodations',
  security_additional_info_details: 'Inquiries / Additional Information Details',
  media_storytelling: 'Visual Storytelling Approach',
  media_turnaround: 'Same-Day Rapid Turnaround',
  media_editorial: 'Press & Journalistic Accuracy',
  media_availability: 'Full-Conference Coverage Readiness',
  volunteer_why_lismun: 'Why do you want to join LIS MUN?',
  volunteer_conflict_disrespect:
    'If a delegate comes to you complaining that another delegate disrespected them, what would you do?',
  volunteer_medical_emergency: 'What would you do in the case of a medical emergency?',
  volunteer_skills: 'Special Skills & Strengths',
  volunteer_conflict: 'Teamwork Conflict Resolution',
  volunteer_emergency: 'Emergency Reaction',
  volunteer_professionalism: 'Delegate Professionalism',
  committee_preferences: 'Preferred Committee(s)',
  portfolio_url: 'Portfolio URL',
};

for (const list of [SECURITY_QUESTIONS, MEDIA_QUESTIONS, VOLUNTEER_QUESTIONS, PRESS_QUESTIONS]) {
  for (const q of list) {
    LEGACY_AND_CURRENT_LABELS[q.id] = q.label;
  }
}

export function wordCount(value: string | null | undefined): number {
  const cleaned = String(value ?? '').trim();
  if (!cleaned) return 0;
  return cleaned.split(/\s+/).filter(Boolean).length;
}

export function isValidHttpUrl(value: string | null | undefined): boolean {
  const raw = String(value ?? '').trim();
  if (!raw) return false;
  try {
    const url = new URL(raw);
    return url.protocol === 'http:' || url.protocol === 'https:';
  } catch {
    return false;
  }
}

export function isNAValue(value: string | null | undefined): boolean {
  const normalized = String(value ?? '').trim().toLowerCase();
  return normalized === 'n/a' || normalized === 'na' || normalized === 'none' || normalized === 'nil';
}

export const TEAM_MIN_AGE = 14;
export const TEAM_MAX_AGE = 25;

export function getTeamBirthDateBounds(now: Date = new Date()): { min: string; max: string } {
  const y = now.getUTCFullYear();
  const m = now.getUTCMonth();
  const d = now.getUTCDate();

  // Earliest birth date still aged <= TEAM_MAX_AGE today UTC
  let minAnchor = new Date(Date.UTC(y - (TEAM_MAX_AGE + 1), m, d));
  if (minAnchor.getUTCMonth() !== m) {
    minAnchor = new Date(Date.UTC(y - (TEAM_MAX_AGE + 1), m + 1, 0));
  }
  const minDate = new Date(minAnchor.getTime() + 86_400_000);

  // Latest birth date already aged >= TEAM_MIN_AGE today UTC
  let maxDate = new Date(Date.UTC(y - TEAM_MIN_AGE, m, d));
  if (maxDate.getUTCMonth() !== m) {
    // Handle Feb 29 in non-leap target years
    maxDate = new Date(Date.UTC(y - TEAM_MIN_AGE, m + 1, 0));
  }

  return {
    min: minDate.toISOString().slice(0, 10),
    max: maxDate.toISOString().slice(0, 10),
  };
}

export function computeAgeFromBirthDate(
  birthDate: string | null | undefined,
  nowDate: Date = new Date()
): number | null {
  const raw = String(birthDate ?? '').trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(raw)) return null;
  const [y, m, d] = raw.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  if (
    dt.getUTCFullYear() !== y ||
    dt.getUTCMonth() !== m - 1 ||
    dt.getUTCDate() !== d
  ) {
    return null;
  }
  const now = nowDate;
  const todayUtc = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  if (dt.getTime() > todayUtc) return null;

  let age = now.getUTCFullYear() - y;
  const monthDiff = now.getUTCMonth() + 1 - m;
  if (monthDiff < 0 || (monthDiff === 0 && now.getUTCDate() < d)) {
    age -= 1;
  }
  return age;
}

export function parseYesNo(value: string | null | undefined): 'Yes' | 'No' | '' {
  const norm = String(value ?? '').trim().toLowerCase();
  if (norm === 'yes') return 'Yes';
  if (norm === 'no') return 'No';
  return '';
}

export function parseAndNormalizePhone(
  rawPhone: string | null | undefined,
  defaultCountry = 'SA'
): { valid: boolean; e164: string; country?: string; error?: string } {
  const trimmed = String(rawPhone ?? '').trim();
  if (!trimmed) {
    return {
      valid: false,
      e164: '',
      error: 'Phone number is required.',
    };
  }

  let candidate = trimmed;
  if (!candidate.startsWith('+') && candidate.startsWith('00')) {
    candidate = `+${candidate.slice(2)}`;
  }

  const hasCountryPrefix = candidate.startsWith('+');
  const useCountry =
    !hasCountryPrefix && defaultCountry && defaultCountry !== 'INTL'
      ? (defaultCountry as CountryCode)
      : undefined;

  const parsed = useCountry
    ? parsePhoneNumberFromString(candidate, useCountry)
    : parsePhoneNumberFromString(hasCountryPrefix ? candidate : `+${candidate}`);

  if (!parsed || !parsed.isValid()) {
    return {
      valid: false,
      e164: '',
      error:
        defaultCountry === 'SA'
          ? 'Enter a valid international phone number (e.g. +966 5X XXX XXXX).'
          : 'Enter a valid international phone number with country code.',
    };
  }

  return {
    valid: true,
    e164: parsed.number,
    country: parsed.country,
  };
}

export interface TeamIntakePayload {
  intake_version?: number;
  track: 'security' | 'media' | 'press' | 'volunteers';
  gender: 'male' | 'female';
  applicant_name: string;
  email: string;
  phone: string;
  phone_country?: string;
  emergency_phone: string;
  emergency_phone_country?: string;
  emergency_contact_relationship?: string;
  institution: string;
  grade_or_year: string;
  birth_date?: string;
  age?: number;
  position?: string;
  experience: string;
  statement?: string;
  portfolio_url?: string;
  answers: Record<string, string>;
  medical_has_conditions?: boolean;
  medical_details?: string;
  privacy_policy_accepted: boolean;
  terms_accepted: boolean;
  website?: string; // honeypot
}

export interface ChairIntakePayload {
  intake_version?: number;
  full_name: string;
  email: string;
  gender: 'male' | 'female';
  birth_date?: string;
  age?: number;
  grade_or_year: string;
  institution: string;
  phone: string;
  phone_country?: string;
  emergency_phone: string;
  emergency_phone_country?: string;
  emergency_contact_relationship?: string;
  experience: string;
  committee_preferences?: string;
  statement: string;
  attachments?: unknown[];
  privacy_policy_accepted: boolean;
  terms_accepted: boolean;
  website?: string;
}

export function validateGeneralInfoFields(
  input: {
    applicant_name?: string;
    email?: string;
    gender?: string;
    birth_date?: string;
    age?: number;
    grade_or_year?: string;
    institution?: string;
    phone?: string;
    phone_country?: string;
    emergency_phone?: string;
    emergency_phone_country?: string;
    emergency_contact_relationship?: string;
    experience?: string;
  },
  options: {
    strictV2?: boolean;
    track?: string;
    requireEmergencyRelationship?: boolean;
    minAge?: number;
    maxAge?: number;
  } = {}
): Record<string, string> {
  const errors: Record<string, string> = {};
  const strict = Boolean(options.strictV2);
  const isSecurity = options.track === 'security';
  const isTeamTrack = Boolean(
    options.track && ['security', 'media', 'press', 'volunteers'].includes(options.track)
  );
  const minBirthAge = options.minAge ?? (isTeamTrack ? TEAM_MIN_AGE : 12);
  const maxBirthAge = options.maxAge ?? (isTeamTrack ? TEAM_MAX_AGE : 35);
  const minFallbackAge = options.minAge ?? (isTeamTrack ? TEAM_MIN_AGE : 14);
  const maxFallbackAge = options.maxAge ?? (isTeamTrack ? TEAM_MAX_AGE : 35);

  if (!input.gender || !['male', 'female'].includes(input.gender)) {
    errors.gender = 'Please select Female or Male division.';
  }
  const name = String(input.applicant_name ?? '').trim();
  if (!name || name.length < 2) {
    errors.applicant_name = 'Full name is required.';
  }
  const email = String(input.email ?? '').trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    errors.email = 'A valid email address is required.';
  }

  if (strict || isSecurity || input.birth_date !== undefined) {
    const computedAge = computeAgeFromBirthDate(input.birth_date);
    if (computedAge === null || computedAge < minBirthAge || computedAge > maxBirthAge) {
      errors.birth_date = `Please enter a valid birth date (applicant age must be between ${minBirthAge} and ${maxBirthAge}).`;
    }
  } else {
    const age = Number(input.age);
    if (!Number.isFinite(age) || age < minFallbackAge || age > maxFallbackAge) {
      errors.age = `Applicant age must be between ${minFallbackAge} and ${maxFallbackAge}.`;
    }
  }

  if (isSecurity) {
    const grade = String(input.grade_or_year ?? '').trim();
    if (!grade) {
      errors.grade_or_year = 'Please select or enter your grade level.';
    }
  } else if (strict) {
    const grade = String(input.grade_or_year ?? '').trim();
    if (!GRADE_OPTIONS.includes(grade as GradeOption)) {
      errors.grade_or_year = 'Please select your grade level.';
    }
  }

  const inst = String(input.institution ?? '').trim();
  if (!inst || ((strict || isSecurity) && inst.length < 3)) {
    errors.institution = 'Full school name is required (please avoid abbreviations).';
  }

  const phoneCheck = parseAndNormalizePhone(input.phone, input.phone_country || 'SA');
  if (!phoneCheck.valid) {
    errors.phone = phoneCheck.error || 'Valid phone number with country code is required.';
  }

  const emergencyPhoneCheck = parseAndNormalizePhone(
    input.emergency_phone,
    input.emergency_phone_country || 'SA'
  );
  if (!emergencyPhoneCheck.valid) {
    errors.emergency_phone =
      emergencyPhoneCheck.error || 'Valid emergency contact phone number is required.';
  }

  const relRaw = String(input.emergency_contact_relationship ?? '').trim();
  if (
    options.requireEmergencyRelationship ||
    relRaw.length > 0
  ) {
    if (
      !EMERGENCY_RELATIONSHIP_OPTIONS.includes(
        relRaw as EmergencyRelationshipOption
      )
    ) {
      errors.emergency_contact_relationship =
        'Please select how the emergency contact is related to you.';
    }
  }

  if (strict || isSecurity) {
    const exp = String(input.experience ?? '').trim();
    if (!exp || exp.length < 2) {
      errors.experience = 'Please list your previous experiences (or enter None if first time).';
    }
  }

  return errors;
}

export function validateTeamIntakePayload(
  payload: Partial<TeamIntakePayload>
): { valid: boolean; errors: Record<string, string> } {
  const strictV2 =
    payload.track !== 'security' &&
    (payload.intake_version === 2 ||
      payload.birth_date !== undefined ||
      payload.track === 'media');

  const errors: Record<string, string> = validateGeneralInfoFields(payload, {
    strictV2,
    track: payload.track,
    requireEmergencyRelationship: true,
    minAge: TEAM_MIN_AGE,
    maxAge: TEAM_MAX_AGE,
  });

  if (!payload.track || !['security', 'media', 'press', 'volunteers'].includes(payload.track)) {
    errors.track = 'Select a valid conference team track.';
  }
  if (payload.privacy_policy_accepted !== true) {
    errors.privacy_policy_accepted = 'You must accept the Privacy Policy.';
  }
  if (payload.terms_accepted !== true) {
    errors.terms_accepted = 'You must accept the Terms & Conditions.';
  }

  const answers = payload.answers ?? {};
  if (payload.track === 'security') {
    for (const q of SECURITY_QUESTIONS) {
      const raw = String(answers[q.id] ?? '').trim();
      const wc = wordCount(raw);
      if (wc < q.minWords) {
        errors[q.id] =
          q.minWords > 1
            ? `${q.label} requires at least ${q.minWords} words (currently ${wc}).`
            : `Please provide a response for: ${q.label}`;
      }
    }
  } else if (payload.track === 'volunteers') {
    for (const q of VOLUNTEER_QUESTIONS) {
      const raw = String(answers[q.id] ?? '').trim();
      if (!raw || wordCount(raw) < q.minWords) {
        errors[q.id] = `Please answer Question ${q.number ?? ''}: ${q.label}`;
      }
    }
  } else if (payload.track === 'media') {
    if (payload.portfolio_url && !isValidHttpUrl(payload.portfolio_url)) {
      errors.portfolio_url = 'Portfolio URL must start with http:// or https://.';
    }
    for (const q of MEDIA_QUESTIONS) {
      const raw = String(answers[q.id] ?? '').trim();
      if (q.kind === 'yes_no') {
        if (!parseYesNo(raw)) {
          errors[q.id] = `Please select Yes or No for: ${q.label}`;
        }
        continue;
      }
      const wc = wordCount(raw);
      if (wc < q.minWords) {
        errors[q.id] =
          q.minWords > 1
            ? `${q.label} requires at least ${q.minWords} words (currently ${wc}).`
            : `Please provide a response for: ${q.label}`;
      }
    }
    const attendConf = parseYesNo(answers.media_attend_conference);
    const attendOrient = parseYesNo(answers.media_attend_orientation);
    if (attendConf === 'No' || attendOrient === 'No') {
      const finalAns = String(answers.media_anything_else ?? '').trim();
      if (!finalAns || isNAValue(finalAns) || wordCount(finalAns) < 3) {
        errors.media_anything_else =
          'Because you selected No for conference or orientation attendance, please explain your scheduling details in Question 18.';
      }
    }
  } else if (payload.track === 'press') {
    if (payload.portfolio_url && !isValidHttpUrl(payload.portfolio_url)) {
      errors.portfolio_url = 'Portfolio URL must start with http:// or https://.';
    }
    for (const q of PRESS_QUESTIONS) {
      const wc = wordCount(answers[q.id]);
      if (wc < q.minWords) {
        errors[q.id] =
          q.minWords > 1
            ? `${q.label} requires at least ${q.minWords} words (currently ${wc}).`
            : `Please provide a response for: ${q.label}`;
      }
    }
  }

  return { valid: Object.keys(errors).length === 0, errors };
}

export function validateChairIntakePayload(
  payload: Partial<ChairIntakePayload>
): { valid: boolean; errors: Record<string, string> } {
  const strictV2 = payload.intake_version === 2 || payload.birth_date !== undefined;
  const errors: Record<string, string> = strictV2
    ? validateGeneralInfoFields(
        {
          applicant_name: payload.full_name,
          email: payload.email,
          gender: payload.gender,
          birth_date: payload.birth_date,
          age: payload.age,
          grade_or_year: payload.grade_or_year,
          institution: payload.institution,
          phone: payload.phone,
          emergency_phone: payload.emergency_phone,
          experience: payload.experience,
        },
        { strictV2: true }
      )
    : {};

  if (!strictV2) {
    if (String(payload.full_name ?? '').trim().length < 2) errors.applicant_name = 'Full name is required.';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(payload.email ?? '').trim().toLowerCase())) {
      errors.email = 'Valid email address is required.';
    }
    if (!String(payload.institution ?? '').trim()) errors.institution = 'Institution is required.';
    if (!String(payload.experience ?? '').trim()) errors.experience = 'Previous experiences are required.';
  }

  if (!String(payload.statement ?? '').trim()) {
    errors.statement = 'Academic and procedural chairing statement is required.';
  }
  if (payload.privacy_policy_accepted !== true) {
    errors.privacy_policy_accepted = 'You must accept the Privacy Policy.';
  }
  if (payload.terms_accepted !== true) {
    errors.terms_accepted = 'You must accept the Terms & Conditions.';
  }

  return { valid: Object.keys(errors).length === 0, errors };
}

export interface FormattedReviewAnswer {
  id: string;
  numberLabel?: string;
  questionLabel: string;
  answerText: string;
  confidentialMedical?: boolean;
}

export function formatApplicationAnswersForReview(
  app: Pick<ConferenceApplication, 'application_type' | 'answers'>,
  options: { includeMedical?: boolean } = {}
): FormattedReviewAnswer[] {
  const raw = app.answers && typeof app.answers === 'object' ? app.answers : {};
  const includeMedical = Boolean(options.includeMedical);
  const track = app.application_type;
  const knownOrder =
    track === 'media'
      ? MEDIA_QUESTIONS
      : track === 'volunteers'
      ? VOLUNTEER_QUESTIONS
      : track === 'press'
      ? PRESS_QUESTIONS
      : track === 'security'
      ? SECURITY_QUESTIONS
      : [];

  const result: FormattedReviewAnswer[] = [];
  const seen = new Set<string>();

  for (const q of knownOrder) {
    if (q.confidentialMedical && !includeMedical) {
      seen.add(q.id);
      continue;
    }
    const val = raw[q.id];
    if (val !== undefined && val !== null && String(val).trim() !== '') {
      const answerText = String(val).trim();
      result.push({
        id: q.id,
        numberLabel: q.number ? `Q${q.number}` : undefined,
        questionLabel: q.label,
        answerText,
        confidentialMedical: q.confidentialMedical,
      });
    }
    seen.add(q.id);
  }

  for (const [key, val] of Object.entries(raw)) {
    if (seen.has(key)) continue;
    if (
      (key === 'media_medical_concerns' || key === 'volunteer_medical_info') &&
      !includeMedical
    ) {
      continue;
    }
    if (
      key === 'intake_version' ||
      key === 'country_code' ||
      key === 'emergency_country_code' ||
      key === 'volunteer_questions_version'
    ) {
      continue;
    }
    if (val === undefined || val === null || String(val).trim() === '') continue;

    let answerText = String(val).trim();
    if (key === 'security_allergies_has') {
      seen.add('security_allergies_details');
      const detail = String(raw.security_allergies_details ?? '').trim();
      if (parseYesNo(answerText) === 'Yes' && detail) {
        answerText = `Yes — ${detail}`;
      }
    } else if (key === 'security_additional_info_has') {
      seen.add('security_additional_info_details');
      const detail = String(raw.security_additional_info_details ?? '').trim();
      if (parseYesNo(answerText) === 'Yes' && detail) {
        answerText = `Yes — ${detail}`;
      }
    } else if (
      (key === 'security_allergies_details' && raw.security_allergies_has) ||
      (key === 'security_additional_info_details' && raw.security_additional_info_has)
    ) {
      continue;
    }

    result.push({
      id: key,
      questionLabel: LEGACY_AND_CURRENT_LABELS[key] || key.replace(/_/g, ' '),
      answerText,
    });
  }

  return result;
}

export function isNewVolunteerApplication(
  app: Pick<ConferenceApplication, 'application_type' | 'answers'>
): boolean {
  if (app.application_type !== 'volunteers') return false;
  const answers =
    app.answers && typeof app.answers === 'object' ? app.answers : {};
  return (
    String(answers.volunteer_questions_version ?? '') === '2' ||
    'volunteer_qualifications' in answers ||
    'volunteer_pressure_handling' in answers ||
    'volunteer_active_argument' in answers
  );
}

export function formatMedicalDisclosureSummary(
  app: Pick<ConferenceApplication, 'medical_has_conditions' | 'medical_details' | 'answers'>
): { hasConditions: boolean; details: string; displayText: string } {
  const rawDetails = String(app.medical_details ?? '').trim();
  const rawMediaMed =
    app.answers &&
    typeof app.answers === 'object' &&
    typeof app.answers.media_medical_concerns === 'string'
      ? app.answers.media_medical_concerns.trim()
      : '';
  const fallbackMediaDetails = rawMediaMed && !isNAValue(rawMediaMed) ? rawMediaMed : '';
  const details = rawDetails || fallbackMediaDetails;
  const detailsMeansNone =
    Boolean(details) && (isNAValue(details) || details.toLowerCase() === 'no');
  const hasConditions =
    Boolean(app.medical_has_conditions) || (Boolean(details) && !detailsMeansNone);

  if (!hasConditions) {
    return {
      hasConditions: false,
      details: detailsMeansNone ? details : '',
      displayText: detailsMeansNone ? details : 'Not provided',
    };
  }
  return {
    hasConditions: true,
    details,
    displayText: details ? `Yes — ${details}` : 'Yes — Details not provided',
  };
}

export function extractSearchableMedicalText(
  app: Pick<ConferenceApplication, 'medical_details' | 'answers'>
): string {
  const answers =
    app.answers && typeof app.answers === 'object' ? app.answers : {};
  const rawParts = [
    app.medical_details,
    answers.media_medical_concerns,
    answers.volunteer_medical_info,
    answers.security_allergies_details,
  ];
  const seen = new Set<string>();
  const cleaned: string[] = [];
  for (const raw of rawParts) {
    if (typeof raw !== 'string') continue;
    const trimmed = raw.trim();
    if (!trimmed) continue;
    const lower = trimmed.toLowerCase();
    if (isNAValue(trimmed) || lower === 'no') continue;
    if (seen.has(lower)) continue;
    seen.add(lower);
    cleaned.push(trimmed);
  }
  return cleaned.join(' · ');
}

export function applicationMatchesSearch(
  app: Pick<
    ConferenceApplication,
    'applicant_name' | 'email' | 'application_code' | 'medical_details' | 'answers'
  >,
  rawQuery: string,
  options: { includeMedical?: boolean } = {}
): { matched: boolean; matchedMedical: boolean; medicalText: string } {
  const q = String(rawQuery ?? '').trim().toLowerCase();
  if (!q) {
    return { matched: true, matchedMedical: false, medicalText: '' };
  }
  const matchedIdentity =
    String(app.applicant_name ?? '').toLowerCase().includes(q) ||
    String(app.email ?? '').toLowerCase().includes(q) ||
    String(app.application_code ?? '').toLowerCase().includes(q);

  const medicalText = options.includeMedical
    ? extractSearchableMedicalText(app)
    : '';
  const matchedMedical = Boolean(
    medicalText && medicalText.toLowerCase().includes(q)
  );

  return {
    matched: matchedIdentity || matchedMedical,
    matchedMedical,
    medicalText,
  };
}

