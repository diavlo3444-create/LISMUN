import {
  EMERGENCY_RELATIONSHIP_OPTIONS,
  MEDIA_QUESTIONS,
  PRESS_QUESTIONS,
  QUESTIONS_BY_TRACK,
  SECURITY_QUESTIONS,
  VOLUNTEER_QUESTIONS,
  computeAgeFromBirthDate,
  isNAValue,
  isValidHttpUrl,
  parseAndNormalizePhone,
  parseYesNo,
  validateGeneralInfoFields,
  wordCount,
  type IntakeQuestion,
} from '../../../shared/intake';
import type {
  ApplicationAttachmentRef,
  DepartmentRecord,
} from '../../../shared/types';

export type TeamTrack = 'media' | 'volunteers' | 'press' | 'security';
export type ApplicationStep = 0 | 1 | 2 | 3 | 4 | 5;

export interface TeamExperienceMeta {
  id: TeamTrack;
  index: string;
  title: string;
  fullTitle: string;
  roleScope: string;
  tagline: string;
  intro: string;
  responsibilities: readonly string[];
  requirements: readonly string[];
  questionCount: number;
  estimatedMinutes: string;
  profileCountLabel: string;
  supportsPortfolioUrl: boolean;
}

export const TEAM_EXPERIENCES: readonly TeamExperienceMeta[] = [
  {
    id: 'media',
    index: '01',
    title: 'Media',
    fullTitle: 'Media Team',
    roleScope: 'Visual Coverage Directorate',
    tagline: 'Photography, videography, and live visual coverage.',
    intro:
      'Document committee debates, plenary sessions, and keynote moments through sharp photography, cinematography, and rapid-turnaround visual storytelling.',
    responsibilities: [
      'Capture high-resolution stills and cinematic b-roll across committees and ceremonies.',
      'Transfer and organize camera assets promptly to the shared conference drive.',
      'Deliver same-day highlight visuals in coordination with Media leadership.',
    ],
    requirements: [
      'Ages 12–35 (Grade 9 through First Year University).',
      'Access to photography/video gear and a transfer device (laptop, adapter, or card reader).',
      'Full availability for the conference & pre-conference orientation (or scheduling note).',
    ],
    questionCount: MEDIA_QUESTIONS.length,
    estimatedMinutes: '~6 min',
    profileCountLabel: '10 Profile Items',
    supportsPortfolioUrl: true,
  },
  {
    id: 'volunteers',
    index: '02',
    title: 'Volunteers',
    fullTitle: 'Volunteers Team',
    roleScope: 'Floor Operations Directorate',
    tagline: 'Committee floor runners and delegate hospitality.',
    intro:
      'Keep every committee chamber running smoothly—supporting Chairs, routing diplomatic notes, welcoming delegations, and maintaining calm floor hospitality.',
    responsibilities: [
      'Serve as committee floor runners facilitating note-passing and placard logistics.',
      'Assist delegates at hospitality, registration, and directional checkpoints.',
      'De-escalate floor issues calmly and escalate urgent or medical matters immediately.',
    ],
    requirements: [
      'Ages 12–35 (Grade 9 through First Year University).',
      'Strong composure, dependability, and proactive teamwork under conference schedules.',
      'Willingness to support delegates courteously and uphold conference decorum.',
    ],
    questionCount: VOLUNTEER_QUESTIONS.length,
    estimatedMinutes: '~3 min',
    profileCountLabel: '10 Profile Items',
    supportsPortfolioUrl: false,
  },
  {
    id: 'press',
    index: '03',
    title: 'Press',
    fullTitle: 'Press Corps',
    roleScope: 'Editorial & Dispatches Directorate',
    tagline: 'Dispatches, delegate interviews, and reporting.',
    intro:
      'Report from the heart of the chambers—conducting delegate interviews, verifying quotes, and filing crisp conference dispatches on rapid newsroom deadlines.',
    responsibilities: [
      'Write live committee dispatches, analytical briefings, and conference features.',
      'Conduct structured, impartial interviews with delegates, Chairs, and Secretariat.',
      'Verify quotes and resolution claims before meeting end-of-day publication deadlines.',
    ],
    requirements: [
      'Ages 12–35 (Grade 9 through First Year University).',
      'Disciplined editorial writing, source verification habits, and journalistic neutrality.',
      'Consistent availability across orientation, conference days, and evening deadlines.',
    ],
    questionCount: PRESS_QUESTIONS.length,
    estimatedMinutes: '~5 min',
    profileCountLabel: '10 Profile Items',
    supportsPortfolioUrl: true,
  },
  {
    id: 'security',
    index: '04',
    title: 'Security',
    fullTitle: 'Security Team',
    roleScope: 'Protocol & Safety Directorate',
    tagline: 'Venue access control, QR checks, and protocol safety.',
    intro:
      'Safeguard the conference venue through structured access control, live QR credential verification, hall order, and composed crisis escalation.',
    responsibilities: [
      'Manage entrance gates, badge verification, and real-time QR pass attendance checks.',
      'Monitor hall transitions and preserve quiet, orderly committee environments.',
      'Respond decisively under pressure and escalate delegate safety reports confidentially.',
    ],
    requirements: [
      'Assigned within Female or Male Security Division (Girls or Boys Directorate).',
      'Composure in high-pressure scenarios and strict adherence to chain of command.',
      'Verified emergency contact details and prior leadership or event experience.',
    ],
    questionCount: SECURITY_QUESTIONS.length,
    estimatedMinutes: '~4 min',
    profileCountLabel: '8 Profile Items',
    supportsPortfolioUrl: false,
  },
] as const;

export const STEP_DEFINITIONS: ReadonlyArray<{
  step: Exclude<ApplicationStep, 0>;
  code: string;
  label: string;
  shortLabel: string;
}> = [
  { step: 1, code: '01', label: 'Personal Info', shortLabel: 'Personal' },
  { step: 2, code: '02', label: 'Team Prompts', shortLabel: 'Team Qs' },
  { step: 3, code: '03', label: 'Supporting Info', shortLabel: 'Uploads' },
  { step: 4, code: '04', label: 'Review Dossier', shortLabel: 'Review' },
  { step: 5, code: '05', label: 'Consent & Submit', shortLabel: 'Submit' },
] as const;

export const DRAFT_STORAGE_KEY = 'lismun_application_draft_v3';
export const LEGACY_DRAFT_STORAGE_KEY = 'lismun_application_draft_v2';

export interface SavedDraftState {
  version: 3;
  step: ApplicationStep;
  track: TeamTrack | null;
  gender: 'male' | 'female' | '';
  applicantName: string;
  email: string;
  birthDate: string;
  gradeOrYear: string;
  institution: string;
  countryCode: string;
  phoneLocal: string;
  emergencyCountryCode: string;
  emergencyPhoneLocal: string;
  emergencyRelationship: string;
  experience: string;
  attachments: ApplicationAttachmentRef[];
  answersByTrack: Record<TeamTrack, Record<string, string>>;
  portfolioUrl: string;
  savedAt?: string;
}

export interface ParsedDraftResult {
  step: ApplicationStep;
  track: TeamTrack | null;
  gender: 'male' | 'female' | '';
  applicantName: string;
  email: string;
  birthDate: string;
  gradeOrYear: string;
  institution: string;
  countryCode: string;
  phoneLocal: string;
  emergencyCountryCode: string;
  emergencyPhoneLocal: string;
  emergencyRelationship: string;
  experience: string;
  attachments: ApplicationAttachmentRef[];
  answersByTrack: Record<TeamTrack, Record<string, string>>;
  portfolioUrl: string;
  savedAt: string | null;
}

export const EMPTY_ANSWERS_BY_TRACK: Record<TeamTrack, Record<string, string>> = {
  media: {},
  volunteers: {},
  press: {},
  security: {},
};

const VALID_TRACKS = new Set<TeamTrack>(['media', 'volunteers', 'press', 'security']);

export function isValidTeamTrack(val: unknown): val is TeamTrack {
  return typeof val === 'string' && VALID_TRACKS.has(val as TeamTrack);
}

export function getTeamExperience(track: TeamTrack): TeamExperienceMeta {
  return TEAM_EXPERIENCES.find((t) => t.id === track) ?? TEAM_EXPERIENCES[0];
}

export function getTrackQuestions(track: TeamTrack): readonly IntakeQuestion[] {
  return QUESTIONS_BY_TRACK[track];
}

export function isTrackOpen(
  track: TeamTrack,
  departments: DepartmentRecord[],
  settings: Record<string, unknown>
): boolean {
  const slug = track === 'media' || track === 'press' ? 'media_press' : track;
  const dept = departments.find((d) => d.slug === slug);
  const deptOpen = dept ? dept.registration_open : true;
  const sw = settings[`team_${track}_open`];
  const switchOpen = sw !== false && sw !== 'false';
  return deptOpen && switchOpen;
}

function sanitizeTrackAnswersForStorage(
  answers: Record<string, string> | undefined
): Record<string, string> {
  if (!answers || typeof answers !== 'object') return {};
  const out: Record<string, string> = {};
  for (const [key, value] of Object.entries(answers)) {
    // Confidential medical details remain strictly in memory for privacy
    if (
      key === 'media_medical_concerns' ||
      key === 'volunteer_medical_info' ||
      key === 'security_allergies_details'
    ) {
      continue;
    }
    if (typeof value === 'string') {
      out[key] = value;
    }
  }
  return out;
}

export function sanitizeDraftForStorage(input: {
  step: ApplicationStep;
  track: TeamTrack | null;
  gender: 'male' | 'female' | '';
  applicantName: string;
  email: string;
  birthDate: string;
  gradeOrYear: string;
  institution: string;
  countryCode: string;
  phoneLocal: string;
  emergencyCountryCode: string;
  emergencyPhoneLocal: string;
  emergencyRelationship: string;
  experience: string;
  attachments: ApplicationAttachmentRef[];
  answersByTrack: Record<TeamTrack, Record<string, string>>;
  portfolioUrl: string;
}): SavedDraftState {
  return {
    version: 3,
    step: input.step,
    track: input.track,
    gender: input.gender,
    applicantName: input.applicantName,
    email: input.email,
    birthDate: input.birthDate,
    gradeOrYear: input.gradeOrYear,
    institution: input.institution,
    countryCode: input.countryCode,
    phoneLocal: input.phoneLocal,
    emergencyCountryCode: input.emergencyCountryCode,
    emergencyPhoneLocal: input.emergencyPhoneLocal,
    emergencyRelationship: input.emergencyRelationship,
    experience: input.experience,
    attachments: input.attachments.map((att) => ({
      id: att.id,
      file_name: att.file_name,
      mime_type: att.mime_type,
      size_bytes: att.size_bytes,
      storage_key: att.storage_key,
      uploaded_at: att.uploaded_at,
    })),
    answersByTrack: {
      media: sanitizeTrackAnswersForStorage(input.answersByTrack.media),
      volunteers: sanitizeTrackAnswersForStorage(input.answersByTrack.volunteers),
      press: sanitizeTrackAnswersForStorage(input.answersByTrack.press),
      security: sanitizeTrackAnswersForStorage(input.answersByTrack.security),
    },
    portfolioUrl: input.portfolioUrl,
    savedAt: new Date().toISOString(),
  };
}

export function parseStoredDraft(rawJson: string | null): ParsedDraftResult | null {
  if (!rawJson) return null;
  try {
    const parsed = JSON.parse(rawJson) as Record<string, unknown>;
    if (!parsed || typeof parsed !== 'object') return null;

    const track = isValidTeamTrack(parsed.track) ? parsed.track : null;
    const rawStep = parsed.step;
    let step: ApplicationStep = 0;

    if (parsed.version === 3) {
      if (
        typeof rawStep === 'number' &&
        [0, 1, 2, 3, 4, 5].includes(rawStep)
      ) {
        step = track === null ? 0 : (rawStep as ApplicationStep);
      }
    } else if (track) {
      // Migrate v2 drafts cleanly without throwing away progress
      step = rawStep === 3 || rawStep === 4 ? 2 : 1;
    }

    const rawAnswers = (parsed.answersByTrack ?? {}) as Partial<
      Record<TeamTrack, Record<string, string>>
    >;

    return {
      step,
      track,
      gender:
        parsed.gender === 'male' || parsed.gender === 'female'
          ? parsed.gender
          : '',
      applicantName:
        typeof parsed.applicantName === 'string' ? parsed.applicantName : '',
      email: typeof parsed.email === 'string' ? parsed.email : '',
      birthDate: typeof parsed.birthDate === 'string' ? parsed.birthDate : '',
      gradeOrYear:
        typeof parsed.gradeOrYear === 'string' ? parsed.gradeOrYear : '',
      institution:
        typeof parsed.institution === 'string' ? parsed.institution : '',
      countryCode:
        typeof parsed.countryCode === 'string' ? parsed.countryCode : 'SA',
      phoneLocal: typeof parsed.phoneLocal === 'string' ? parsed.phoneLocal : '',
      emergencyCountryCode:
        typeof parsed.emergencyCountryCode === 'string'
          ? parsed.emergencyCountryCode
          : 'SA',
      emergencyPhoneLocal:
        typeof parsed.emergencyPhoneLocal === 'string'
          ? parsed.emergencyPhoneLocal
          : typeof parsed.emergencyContact === 'string'
            ? parsed.emergencyContact
            : '',
      emergencyRelationship:
        typeof parsed.emergencyRelationship === 'string'
          ? parsed.emergencyRelationship
          : '',
      experience: typeof parsed.experience === 'string' ? parsed.experience : '',
      attachments: Array.isArray(parsed.attachments)
        ? (parsed.attachments as ApplicationAttachmentRef[])
        : [],
      answersByTrack: {
        media: sanitizeTrackAnswersForStorage(rawAnswers.media),
        volunteers: sanitizeTrackAnswersForStorage(rawAnswers.volunteers),
        press: sanitizeTrackAnswersForStorage(rawAnswers.press),
        security: sanitizeTrackAnswersForStorage(rawAnswers.security),
      },
      portfolioUrl:
        typeof parsed.portfolioUrl === 'string' ? parsed.portfolioUrl : '',
      savedAt: typeof parsed.savedAt === 'string' ? parsed.savedAt : null,
    };
  } catch {
    return null;
  }
}

export interface Step1ProfileValues {
  applicantName: string;
  email: string;
  gender: 'male' | 'female' | '';
  birthDate: string;
  gradeOrYear: string;
  institution: string;
  countryCode: string;
  phoneLocal: string;
  emergencyCountryCode: string;
  emergencyPhoneLocal: string;
  emergencyRelationship: string;
  experience: string;
}

export function validateStep1Profile(
  track: TeamTrack,
  values: Step1ProfileValues
): Record<string, string> {
  return validateGeneralInfoFields(
    {
      applicant_name: values.applicantName,
      email: values.email,
      gender: values.gender || undefined,
      birth_date: track === 'security' ? undefined : values.birthDate,
      grade_or_year: values.gradeOrYear,
      institution: values.institution,
      phone: values.phoneLocal,
      phone_country: values.countryCode,
      emergency_phone: values.emergencyPhoneLocal,
      emergency_phone_country: values.emergencyCountryCode,
      emergency_contact_relationship: values.emergencyRelationship,
      experience: values.experience,
    },
    {
      strictV2: track !== 'security',
      track,
      requireEmergencyRelationship: true,
    }
  );
}

export function validateStep2Questions(
  track: TeamTrack,
  answers: Record<string, string>
): Record<string, string> {
  const errors: Record<string, string> = {};
  const questions = getTrackQuestions(track);

  for (const q of questions) {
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

  if (track === 'media') {
    const attendConf = parseYesNo(answers.media_attend_conference);
    const attendOrient = parseYesNo(answers.media_attend_orientation);
    if (attendConf === 'No' || attendOrient === 'No') {
      const finalAns = String(answers.media_anything_else ?? '').trim();
      if (!finalAns || isNAValue(finalAns) || wordCount(finalAns) < 3) {
        errors.media_anything_else =
          'Because you selected No for conference or orientation attendance, please explain your scheduling details in Question 18.';
      }
    }
  }

  if (track === 'security') {
    if (
      parseYesNo(answers.security_allergies_has) === 'Yes' &&
      String(answers.security_allergies_details ?? '').trim().length < 2
    ) {
      errors.security_allergies_details = 'Please describe any allergies or accommodations.';
    }
    if (
      parseYesNo(answers.security_additional_info_has) === 'Yes' &&
      String(answers.security_additional_info_details ?? '').trim().length < 2
    ) {
      errors.security_additional_info_details =
        'Please share your inquiry or additional information.';
    }
  }

  return errors;
}

export function validateStep3Supporting(
  track: TeamTrack,
  portfolioUrl: string
): Record<string, string> {
  const errors: Record<string, string> = {};
  const trimmed = portfolioUrl.trim();
  if ((track === 'press' || track === 'media') && trimmed && !isValidHttpUrl(trimmed)) {
    errors.portfolio_url = 'Portfolio URL must start with http:// or https://.';
  }
  return errors;
}

export function countCompletedQuestions(
  track: TeamTrack,
  answers: Record<string, string>
): { done: number; total: number } {
  const questions = getTrackQuestions(track);
  const done = questions.filter((q) => {
    const raw = String(answers[q.id] ?? '').trim();
    if (q.kind === 'yes_no') {
      return Boolean(parseYesNo(raw));
    }
    if (
      track === 'media' &&
      q.id === 'media_anything_else' &&
      (parseYesNo(answers.media_attend_conference) === 'No' ||
        parseYesNo(answers.media_attend_orientation) === 'No')
    ) {
      return Boolean(raw) && !isNAValue(raw) && wordCount(raw) >= 3;
    }
    return wordCount(raw) >= q.minWords;
  }).length;
  return { done, total: questions.length };
}

export function getProfileChecksSummary(
  track: TeamTrack,
  values: Step1ProfileValues
): { done: number; total: number } {
  const phoneValid = parseAndNormalizePhone(
    values.phoneLocal,
    values.countryCode || 'SA'
  ).valid;
  const emergencyValid = parseAndNormalizePhone(
    values.emergencyPhoneLocal,
    values.emergencyCountryCode || 'SA'
  ).valid;
  const age = computeAgeFromBirthDate(values.birthDate);

  const checks = [
    values.applicantName.trim().length >= 2,
    /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(values.email.trim()),
    values.gender === 'male' || values.gender === 'female',
    ...(track === 'security' ? [] : [age !== null && age >= 12 && age <= 35]),
    values.gradeOrYear.trim().length > 0,
    values.institution.trim().length >= 3,
    phoneValid,
    EMERGENCY_RELATIONSHIP_OPTIONS.includes(
      values.emergencyRelationship as (typeof EMERGENCY_RELATIONSHIP_OPTIONS)[number]
    ),
    emergencyValid,
    values.experience.trim().length >= 2,
  ];
  return {
    done: checks.filter(Boolean).length,
    total: checks.length,
  };
}

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function formatSavedTimeLabel(iso: string | null): string | null {
  if (!iso) return null;
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return null;
  return dt.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}
