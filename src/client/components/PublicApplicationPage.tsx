import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Check,
  FileText,
  RotateCcw,
  ShieldCheck,
  Trash2,
  Upload,
} from 'lucide-react';
import { apiRequest } from '../api';
import { navigate } from '../router';
import { CountryPhoneField } from './CountryPhoneField';
import {
  EMERGENCY_RELATIONSHIP_OPTIONS,
  GRADE_OPTIONS,
  MEDIA_QUESTIONS,
  PRESS_QUESTIONS,
  SECURITY_QUESTIONS,
  TEAM_MAX_AGE,
  TEAM_MIN_AGE,
  VOLUNTEER_QUESTIONS,
  computeAgeFromBirthDate,
  getTeamBirthDateBounds,
  isNAValue,
  parseAndNormalizePhone,
  parseYesNo,
  validateGeneralInfoFields,
  validateTeamIntakePayload,
  wordCount,
  type IntakeQuestion,
} from '../../shared/intake';
import type {
  ApplicationAttachmentRef,
  DepartmentRecord,
} from '../../shared/types';
import {
  DiplomaticWaxSeal,
  GoldParticlesCanvas,
  LaurelWreathAccent,
} from '../../components/LuxuryOrnaments';

type TeamTrack = 'media' | 'volunteers' | 'press' | 'security';
export type ShareableTeamTrack = 'security' | 'press' | 'volunteers';
type ApplicationStage = 1 | 2;

const DRAFT_STORAGE_KEY = 'lismun_application_draft_v2';

function getDraftStorageKey(lockedTrack?: ShareableTeamTrack): string {
  return lockedTrack ? `${DRAFT_STORAGE_KEY}_${lockedTrack}` : DRAFT_STORAGE_KEY;
}
const MAX_CLIENT_FILE_BYTES = 15 * 1024 * 1024;
const ALLOWED_EXTENSIONS = new Set(['pdf', 'jpg', 'jpeg', 'png']);
const ALLOWED_MIME = new Set([
  'application/pdf',
  'image/jpeg',
  'image/jpg',
  'image/png',
]);

const TRACK_CATALOG: ReadonlyArray<{
  id: TeamTrack;
  title: string;
  tagline: string;
  questionCount: number;
  summaryLabel: string;
}> = [
  {
    id: 'volunteers',
    title: 'Volunteers',
    tagline: 'Committee floor runners and delegate hospitality.',
    questionCount: VOLUNTEER_QUESTIONS.length,
    summaryLabel: `10 Profile · ${VOLUNTEER_QUESTIONS.length} Volunteer Prompts`,
  },
  {
    id: 'press',
    title: 'Press',
    tagline: 'Dispatches, delegate interviews, and reporting.',
    questionCount: PRESS_QUESTIONS.length,
    summaryLabel: `10 Profile · ${PRESS_QUESTIONS.length} Press Prompts`,
  },
  {
    id: 'security',
    title: 'Security',
    tagline: 'Venue access control, QR checks, and protocol safety.',
    questionCount: SECURITY_QUESTIONS.length,
    summaryLabel: `10 Profile · ${SECURITY_QUESTIONS.length} Protocol Prompts`,
  },
];

interface SavedDraftState {
  step: number;
  track: TeamTrack;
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
  emergencyContact?: string;
  experience: string;
  attachments: ApplicationAttachmentRef[];
  answersByTrack: Record<TeamTrack, Record<string, string>>;
  portfolioUrl: string;
  medHas: boolean;
  medDetails: string;
}

const EMPTY_ANSWERS_BY_TRACK: Record<TeamTrack, Record<string, string>> = {
  media: {},
  volunteers: {},
  press: {},
  security: {},
};

function sanitizeVolunteerDraftAnswers(
  raw: Record<string, string> | undefined
): Record<string, string> {
  if (!raw || typeof raw !== 'object') return {};
  const out: Record<string, string> = {};
  for (const [key, value] of Object.entries(raw)) {
    // Q14 is sensitive medical data and must never be persisted in or restored from browser drafts
    if (key === 'volunteer_medical_info') continue;
    if (typeof value === 'string') out[key] = value;
  }
  return out;
}

function readInitialDraft(lockedTrack?: ShareableTeamTrack): Partial<SavedDraftState> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(getDraftStorageKey(lockedTrack));
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Partial<SavedDraftState>;
    if (!parsed || typeof parsed !== 'object') return {};
    const rawAnswers =
      parsed.answersByTrack && typeof parsed.answersByTrack === 'object'
        ? parsed.answersByTrack
        : undefined;
    const isValidTrack =
      parsed.track === 'media' ||
      parsed.track === 'volunteers' ||
      parsed.track === 'press' ||
      parsed.track === 'security';
    const parsedTrack: TeamTrack =
      isValidTrack && parsed.track && parsed.track !== 'media'
        ? parsed.track
        : 'press';
    const resolvedTrack: TeamTrack = lockedTrack ?? parsedTrack;
    return {
      ...parsed,
      track: resolvedTrack,
      answersByTrack: {
        media:
          rawAnswers?.media && typeof rawAnswers.media === 'object'
            ? { ...rawAnswers.media }
            : {},
        volunteers: sanitizeVolunteerDraftAnswers(rawAnswers?.volunteers),
        press:
          rawAnswers?.press && typeof rawAnswers.press === 'object'
            ? { ...rawAnswers.press }
            : {},
        security:
          rawAnswers?.security && typeof rawAnswers.security === 'object'
            ? { ...rawAnswers.security }
            : {},
      },
      medHas: resolvedTrack === 'volunteers' ? false : Boolean(parsed.medHas),
      medDetails:
        resolvedTrack === 'volunteers'
          ? ''
          : typeof parsed.medDetails === 'string'
            ? parsed.medDetails
            : '',
    };
  } catch {
    return {};
  }
}

function normalizeInitialStage(rawStep: unknown): ApplicationStage {
  // Backwards-compatible with v2 drafts stored when the form had 4 steps
  if (rawStep === 3 || rawStep === 4 || rawStep === 2) return 2;
  return 1;
}

function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

const INPUT_CLS =
  'mt-1.5 w-full border border-[#B89A62]/30 bg-[#030914] px-3.5 py-2.5 text-sm text-[#E8E1D2] placeholder-[#E8E1D2]/35 transition-colors duration-150 focus:border-[#D5BD8B] focus:outline-none focus:ring-1 focus:ring-[#83B5ED]/35';

export const PublicApplicationPage: React.FC<{
  embedded?: boolean;
  lockedTrack?: ShareableTeamTrack;
}> = ({ embedded = false, lockedTrack }) => {
  const workspaceRef = useRef<HTMLDivElement>(null);
  const submittingRef = useRef(false);
  const draftStorageKey = getDraftStorageKey(lockedTrack);
  const initialDraft = useMemo(
    () => readInitialDraft(lockedTrack),
    [lockedTrack]
  );

  const scrollWorkspaceIntoView = () => {
    if (typeof window === 'undefined') return;
    if (embedded && workspaceRef.current) {
      workspaceRef.current.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } else {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const scrollToFirstError = (errors: Record<string, string>) => {
    if (typeof window === 'undefined') return;
    const firstKey = Object.keys(errors)[0];
    if (!firstKey) {
      scrollWorkspaceIntoView();
      return;
    }
    const profileIdMap: Record<string, string> = {
      applicant_name: 'app-fullname',
      email: 'app-email',
      gender: 'app-gender',
      birth_date: 'app-birthdate',
      grade_or_year: 'app-grade',
      institution: 'app-school',
      phone: 'app-phone',
      emergency_phone: 'app-emergency-phone',
      emergency_contact_relationship: 'app-emergency-relationship',
      experience: 'app-experience',
      portfolio_url: 'app-portfolio',
    };
    window.requestAnimationFrame(() => {
      const targetId = profileIdMap[firstKey];
      const el =
        (targetId ? document.getElementById(targetId) : null) ||
        document.getElementById(`q-${firstKey}`) ||
        document.getElementById(`field-${firstKey}`);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
        if ('focus' in el && typeof (el as HTMLElement).focus === 'function') {
          (el as HTMLElement).focus({ preventScroll: true });
        }
      } else {
        scrollWorkspaceIntoView();
      }
    });
  };

  const [stage, setStage] = useState<ApplicationStage>(() =>
    normalizeInitialStage(initialDraft.step)
  );
  const [departments, setDepartments] = useState<DepartmentRecord[]>([]);
  const [settings, setSettings] = useState<Record<string, unknown>>({});
  const [availabilityLoaded, setAvailabilityLoaded] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [dragActive, setDragActive] = useState(false);
  const [showSummaryPreview, setShowSummaryPreview] = useState(false);
  const [successReceipt, setSuccessReceipt] = useState<{
    code: string;
    department: string;
    submittedAt: string;
  } | null>(null);

  // Selected track (always forced to lockedTrack on direct shareable routes)
  const [trackState, setTrackState] = useState<TeamTrack>(
    lockedTrack ?? initialDraft.track ?? 'press'
  );
  const track: TeamTrack = lockedTrack ?? trackState;
  const setTrack = (next: TeamTrack) => {
    if (lockedTrack) return;
    setTrackState(next);
  };

  // Shared General Information (Q1–Q10) / Security Personal & Experience (1–8)
  const [applicantName, setApplicantName] = useState(
    initialDraft.applicantName ?? ''
  );
  const [email, setEmail] = useState(initialDraft.email ?? '');
  const [gender, setGender] = useState<'male' | 'female' | ''>(
    initialDraft.gender ?? ''
  );
  const [birthDate, setBirthDate] = useState(initialDraft.birthDate ?? '');
  const [gradeOrYear, setGradeOrYear] = useState(
    initialDraft.gradeOrYear ?? ''
  );
  const [institution, setInstitution] = useState(
    initialDraft.institution ?? ''
  );
  const [countryCode, setCountryCode] = useState(
    initialDraft.countryCode ?? 'SA'
  );
  const [phoneLocal, setPhoneLocal] = useState(initialDraft.phoneLocal ?? '');
  const [emergencyCountryCode, setEmergencyCountryCode] = useState(
    initialDraft.emergencyCountryCode ?? 'SA'
  );
  const [emergencyPhoneLocal, setEmergencyPhoneLocal] = useState(
    initialDraft.emergencyPhoneLocal ?? initialDraft.emergencyContact ?? ''
  );
  const [emergencyRelationship, setEmergencyRelationship] = useState(
    initialDraft.emergencyRelationship ?? ''
  );
  const [experience, setExperience] = useState(initialDraft.experience ?? '');
  const [attachments, setAttachments] = useState<ApplicationAttachmentRef[]>(
    Array.isArray(initialDraft.attachments) ? initialDraft.attachments : []
  );
  const [uploadingCount, setUploadingCount] = useState(0);

  // Department-specific answers isolated per track
  const [answersByTrack, setAnswersByTrack] = useState<
    Record<TeamTrack, Record<string, string>>
  >({
    ...EMPTY_ANSWERS_BY_TRACK,
    ...(initialDraft.answersByTrack ?? {}),
  });
  const [portfolioUrl, setPortfolioUrl] = useState(
    initialDraft.portfolioUrl ?? ''
  );
  const [medHas, setMedHas] = useState(Boolean(initialDraft.medHas));
  const [medDetails, setMedDetails] = useState(initialDraft.medDetails ?? '');

  // Legal consent defaults strictly unchecked
  const [privacyAccepted, setPrivacyAccepted] = useState(false);
  const [termsAccepted, setTermsAccepted] = useState(false);
  const [honeypot, setHoneypot] = useState('');

  const birthDateBounds = useMemo(() => getTeamBirthDateBounds(), []);

  const phoneCheck = useMemo(
    () => parseAndNormalizePhone(phoneLocal, countryCode || 'SA'),
    [countryCode, phoneLocal]
  );
  const emergencyPhoneCheck = useMemo(
    () =>
      parseAndNormalizePhone(
        emergencyPhoneLocal,
        emergencyCountryCode || 'SA'
      ),
    [emergencyCountryCode, emergencyPhoneLocal]
  );

  const combinedPhone = phoneCheck.valid ? phoneCheck.e164 : phoneLocal.trim();
  const combinedEmergencyPhone = emergencyPhoneCheck.valid
    ? emergencyPhoneCheck.e164
    : emergencyPhoneLocal.trim();

  // Persist draft automatically across refreshes
  useEffect(() => {
    if (successReceipt || typeof window === 'undefined') return;
    const draft: SavedDraftState = {
      step: stage === 2 ? 3 : 2,
      track,
      gender,
      applicantName,
      email,
      birthDate,
      gradeOrYear,
      institution,
      countryCode,
      phoneLocal,
      emergencyCountryCode,
      emergencyPhoneLocal,
      emergencyRelationship,
      experience,
      attachments,
      answersByTrack: {
        ...answersByTrack,
        volunteers: sanitizeVolunteerDraftAnswers(answersByTrack.volunteers),
      },
      portfolioUrl,
      medHas: track === 'volunteers' ? false : medHas,
      medDetails: track === 'volunteers' ? '' : medDetails,
    };
    try {
      window.localStorage.setItem(draftStorageKey, JSON.stringify(draft));
    } catch {
      // Ignore storage quota errors
    }
  }, [
    draftStorageKey,
    stage,
    track,
    gender,
    applicantName,
    email,
    birthDate,
    gradeOrYear,
    institution,
    countryCode,
    phoneLocal,
    emergencyCountryCode,
    emergencyPhoneLocal,
    emergencyRelationship,
    experience,
    attachments,
    answersByTrack,
    portfolioUrl,
    medHas,
    medDetails,
    successReceipt,
  ]);

  // Live availability polling
  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        const res = await apiRequest<{
          departments: DepartmentRecord[];
          settings: Record<string, unknown>;
        }>('/api/public/overview');
        if (!active) return;
        setDepartments(res.departments || []);
        setSettings(res.settings || {});
      } catch {
        // Ignore transient poll errors
      } finally {
        if (active) setAvailabilityLoaded(true);
      }
    };
    void load();
    const timer = window.setInterval(() => void load(), 30_000);
    const onVis = () => {
      if (document.visibilityState === 'visible') void load();
    };
    document.addEventListener('visibilitychange', onVis);
    return () => {
      active = false;
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', onVis);
    };
  }, []);

  const isTrackOpen = (t: TeamTrack): boolean => {
    const slug = t === 'media' || t === 'press' ? 'media_press' : t;
    const dept = departments.find((d) => d.slug === slug);
    const deptOpen = dept ? dept.registration_open : true;
    const sw = settings[`team_${t}_open`];
    const switchOpen = sw !== false && sw !== 'false';
    return deptOpen && switchOpen;
  };

  const activeTrackMeta =
    TRACK_CATALOG.find((t) => t.id === track) ?? TRACK_CATALOG[0];
  const activeAnswers = answersByTrack[track] ?? {};
  const activeQuestions: readonly IntakeQuestion[] =
    track === 'media'
      ? MEDIA_QUESTIONS
      : track === 'volunteers'
        ? VOLUNTEER_QUESTIONS
        : track === 'press'
          ? PRESS_QUESTIONS
          : SECURITY_QUESTIONS;

  const updateAnswer = (qId: string, val: string) => {
    setAnswersByTrack((prev) => ({
      ...prev,
      [track]: {
        ...(prev[track] ?? {}),
        [qId]: val,
      },
    }));
    setFieldErrors((prev) => {
      const next = { ...prev };
      let changed = false;
      if (next[qId]) {
        delete next[qId];
        changed = true;
      }
      if (qId === 'security_allergies_has' && next.security_allergies_details) {
        delete next.security_allergies_details;
        changed = true;
      }
      if (
        qId === 'security_additional_info_has' &&
        next.security_additional_info_details
      ) {
        delete next.security_additional_info_details;
        changed = true;
      }
      return changed ? next : prev;
    });
  };

  const clearSavedDraft = () => {
    if (typeof window !== 'undefined') {
      window.localStorage.removeItem(draftStorageKey);
    }
    setStage(1);
    setGender('');
    setApplicantName('');
    setEmail('');
    setBirthDate('');
    setGradeOrYear('');
    setInstitution('');
    setCountryCode('SA');
    setPhoneLocal('');
    setEmergencyCountryCode('SA');
    setEmergencyPhoneLocal('');
    setEmergencyRelationship('');
    setExperience('');
    setAttachments([]);
    setAnswersByTrack(EMPTY_ANSWERS_BY_TRACK);
    setPortfolioUrl('');
    setMedHas(false);
    setMedDetails('');
    setPrivacyAccepted(false);
    setTermsAccepted(false);
    setFieldErrors({});
    setErrorMsg('');
  };

  const handleFilesSelected = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    setErrorMsg('');
    const files = Array.from(fileList);
    const uploadTrack = track;

    for (const file of files) {
      const ext = file.name.split('.').pop()?.toLowerCase() ?? '';
      const mime = (file.type || '').toLowerCase();
      if (!ALLOWED_EXTENSIONS.has(ext) && !ALLOWED_MIME.has(mime)) {
        setErrorMsg(
          `File "${file.name}" is not supported. Please attach PDF, JPG, JPEG, or PNG files only.`
        );
        continue;
      }
      if (file.size <= 0 || file.size > MAX_CLIENT_FILE_BYTES) {
        setErrorMsg(`File "${file.name}" must be under 15 MB.`);
        continue;
      }

      const resolvedMime =
        mime === 'image/jpg'
          ? 'image/jpeg'
          : mime ||
            (ext === 'pdf'
              ? 'application/pdf'
              : ext === 'png'
                ? 'image/png'
                : 'image/jpeg');

      setUploadingCount((c) => c + 1);
      try {
        const init = await apiRequest<{ uploadUrl: string }>(
          '/api/public/files/init-upload',
          {
            method: 'POST',
            body: {
              application_type: uploadTrack,
              file_name: file.name,
              mime_type: resolvedMime,
              size_bytes: file.size,
            },
            skipAuth: true,
          }
        );
        const up = await apiRequest<{ attachment: ApplicationAttachmentRef }>(
          init.uploadUrl,
          {
            method: 'PUT',
            rawBody: file,
            contentType: resolvedMime,
            skipAuth: true,
          }
        );
        setAttachments((prev) => [...prev, up.attachment]);
      } catch (err) {
        setErrorMsg(
          err instanceof Error ? err.message : `Upload failed for ${file.name}.`
        );
      } finally {
        setUploadingCount((c) => Math.max(0, c - 1));
      }
    }
  };

  const buildSanitizedAnswersForTrack = () => {
    const out: Record<string, string> = { ...activeAnswers };
    if (track === 'security') {
      if (parseYesNo(out.security_allergies_has) !== 'Yes') {
        delete out.security_allergies_details;
      }
      if (parseYesNo(out.security_additional_info_has) !== 'Yes') {
        delete out.security_additional_info_details;
      }
    }
    return out;
  };

  const validateProfileStage = (): boolean => {
    const errors = validateGeneralInfoFields(
      {
        applicant_name: applicantName,
        email,
        gender: gender || undefined,
        birth_date: birthDate,
        grade_or_year: gradeOrYear,
        institution,
        phone: phoneLocal,
        phone_country: countryCode,
        emergency_phone: emergencyPhoneLocal,
        emergency_phone_country: emergencyCountryCode,
        emergency_contact_relationship: emergencyRelationship,
        experience,
      },
      {
        strictV2: track !== 'security',
        track,
        requireEmergencyRelationship: true,
        minAge: TEAM_MIN_AGE,
        maxAge: TEAM_MAX_AGE,
      }
    );
    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) {
      setErrorMsg(
        track === 'security'
          ? 'Please complete all highlighted Personal Information and Experience fields before continuing.'
          : 'Please complete all highlighted General Profile fields before continuing.'
      );
      return false;
    }
    setErrorMsg('');
    return true;
  };

  const goToStage = (target: ApplicationStage) => {
    setErrorMsg('');
    if (target === 1) {
      setFieldErrors({});
      setStage(1);
      scrollWorkspaceIntoView();
      return;
    }
    if (!validateProfileStage()) {
      scrollWorkspaceIntoView();
      return;
    }
    setStage(2);
    scrollWorkspaceIntoView();
  };

  const submitFinalApplication = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submittingRef.current || submitting) return;
    setErrorMsg('');

    const sanitizedAnswers = buildSanitizedAnswersForTrack();
    const check = validateTeamIntakePayload({
      intake_version: 2,
      track,
      gender: (gender || undefined) as 'male' | 'female',
      applicant_name: applicantName,
      email,
      phone: phoneLocal,
      phone_country: countryCode,
      emergency_phone: emergencyPhoneLocal,
      emergency_phone_country: emergencyCountryCode,
      emergency_contact_relationship: emergencyRelationship,
      institution,
      grade_or_year: gradeOrYear,
      birth_date: birthDate,
      experience,
      portfolio_url:
        track === 'press' && portfolioUrl ? portfolioUrl : undefined,
      answers: sanitizedAnswers,
      privacy_policy_accepted: privacyAccepted,
      terms_accepted: termsAccepted,
    });

    if (!check.valid) {
      setFieldErrors(check.errors);
      setErrorMsg(Object.values(check.errors).join(' '));
      // Jump back to Stage 1 automatically if a profile field failed
      const profileKeys = new Set([
        'applicant_name',
        'email',
        'gender',
        'birth_date',
        'grade_or_year',
        'institution',
        'phone',
        'emergency_phone',
        'emergency_contact_relationship',
        'experience',
      ]);
      if (Object.keys(check.errors).some((k) => profileKeys.has(k))) {
        setStage(1);
      }
      scrollToFirstError(check.errors);
      return;
    }

    const secAllergiesYes =
      track === 'security' &&
      parseYesNo(sanitizedAnswers.security_allergies_has) === 'Yes';
    const secAllergiesDetail = secAllergiesYes
      ? String(sanitizedAnswers.security_allergies_details ?? '').trim()
      : '';
    const volMedRaw =
      track === 'volunteers'
        ? String(sanitizedAnswers.volunteer_medical_info ?? '').trim()
        : '';
    const volMedHasConditions =
      track === 'volunteers' &&
      Boolean(volMedRaw) &&
      !isNAValue(volMedRaw) &&
      volMedRaw.toLowerCase() !== 'no';

    submittingRef.current = true;
    setSubmitting(true);
    try {
      const res = await apiRequest<{ application_code: string }>(
        '/api/public/applications/team',
        {
          method: 'POST',
          skipAuth: true,
          body: {
            intake_version: 2,
            track,
            gender,
            applicant_name: applicantName.trim(),
            email: email.trim().toLowerCase(),
            phone: phoneCheck.e164 || combinedPhone,
            phone_country: countryCode,
            emergency_phone: emergencyPhoneCheck.e164 || combinedEmergencyPhone,
            emergency_phone_country: emergencyCountryCode,
            emergency_contact_relationship: emergencyRelationship,
            institution: institution.trim(),
            grade_or_year: gradeOrYear,
            birth_date: birthDate,
            age: computeAgeFromBirthDate(birthDate) ?? undefined,
            position: 'Team Member',
            experience: experience.trim(),
            portfolio_url:
              track === 'press' && portfolioUrl
                ? portfolioUrl.trim()
                : undefined,
            answers: {
              ...sanitizedAnswers,
              country_code: countryCode,
              emergency_country_code: emergencyCountryCode,
            },
            attachments,
            medical_has_conditions:
              track === 'volunteers'
                ? volMedHasConditions
                : track === 'media'
                  ? Boolean(sanitizedAnswers.media_medical_concerns?.trim()) &&
                    !isNAValue(sanitizedAnswers.media_medical_concerns)
                  : track === 'security'
                    ? secAllergiesYes
                    : medHas,
            medical_details:
              track === 'volunteers'
                ? volMedRaw
                : track === 'media'
                  ? !isNAValue(sanitizedAnswers.media_medical_concerns)
                    ? sanitizedAnswers.media_medical_concerns?.trim() || ''
                    : ''
                  : track === 'security'
                    ? secAllergiesDetail
                    : medDetails.trim(),
            privacy_policy_accepted: privacyAccepted,
            terms_accepted: termsAccepted,
            website: honeypot,
          },
        }
      );
      if (typeof window !== 'undefined') {
        window.localStorage.removeItem(draftStorageKey);
      }
      setSuccessReceipt({
        code: res.application_code,
        department: `${activeTrackMeta.title} Department`,
        submittedAt: new Date().toLocaleString(),
      });
    } catch (err: unknown) {
      const details = (
        err as { details?: { errors?: Record<string, string> } }
      )?.details;
      if (details?.errors) {
        setFieldErrors(details.errors);
        setErrorMsg(Object.values(details.errors).join(' '));
        const profileKeys = new Set([
          'applicant_name',
          'email',
          'gender',
          'birth_date',
          'grade_or_year',
          'institution',
          'phone',
          'emergency_phone',
          'emergency_contact_relationship',
          'experience',
        ]);
        if (Object.keys(details.errors).some((k) => profileKeys.has(k))) {
          setStage(1);
        }
        scrollToFirstError(details.errors);
      } else {
        setErrorMsg(
          err instanceof Error ? err.message : 'Submission failed.'
        );
        scrollWorkspaceIntoView();
      }
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  };

  const trackOpen = isTrackOpen(track);
  const computedAge = computeAgeFromBirthDate(birthDate);
  const mediaScheduleNeedsExplanation =
    track === 'media' &&
    (parseYesNo(activeAnswers.media_attend_conference) === 'No' ||
      parseYesNo(activeAnswers.media_attend_orientation) === 'No');

  // Live checklist telemetry for the right rail
  const profileChecks = [
    applicantName.trim().length >= 2,
    /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()),
    gender === 'male' || gender === 'female',
    computedAge !== null &&
      computedAge >= TEAM_MIN_AGE &&
      computedAge <= TEAM_MAX_AGE,
    gradeOrYear.trim().length > 0,
    institution.trim().length >= 3,
    phoneCheck.valid,
    EMERGENCY_RELATIONSHIP_OPTIONS.includes(emergencyRelationship as never),
    emergencyPhoneCheck.valid,
    experience.trim().length >= 2,
  ];
  const profileChecksTotal = profileChecks.length;
  const profileChecksDone = profileChecks.filter(Boolean).length;

  const deptQuestionsTotal = activeQuestions.length;
  const deptQuestionsDone = activeQuestions.filter((q) => {
    const raw = String(activeAnswers[q.id] ?? '').trim();
    if (q.kind === 'yes_no') {
      const yn = parseYesNo(raw);
      if (!yn) return false;
      if (
        q.id === 'security_allergies_has' &&
        yn === 'Yes' &&
        String(activeAnswers.security_allergies_details ?? '').trim().length < 2
      ) {
        return false;
      }
      if (
        q.id === 'security_additional_info_has' &&
        yn === 'Yes' &&
        String(activeAnswers.security_additional_info_details ?? '').trim().length <
          2
      ) {
        return false;
      }
      return true;
    }
    return wordCount(raw) >= q.minWords;
  }).length;

  const overallReadySections = [
    profileChecksDone === profileChecksTotal,
    deptQuestionsDone === deptQuestionsTotal,
    privacyAccepted && termsAccepted,
  ].filter(Boolean).length;

  const renderQuestionRow = (q: IntakeQuestion, idx: number) => {
    const qNum = q.number ?? 11 + idx;
    const val = activeAnswers[q.id] ?? '';
    const wc = wordCount(val);
    const hasWordMinimum = q.kind !== 'yes_no' && q.minWords > 1;
    const wordRatio = hasWordMinimum
      ? Math.min(1, wc / q.minWords)
      : 0;
    const needsMediaScheduleExplanation =
      q.id === 'media_anything_else' && mediaScheduleNeedsExplanation;

    const detailFieldId =
      q.id === 'security_allergies_has'
        ? 'security_allergies_details'
        : q.id === 'security_additional_info_has'
          ? 'security_additional_info_details'
          : null;
    const detailVal = detailFieldId ? activeAnswers[detailFieldId] ?? '' : '';
    const showConditionalDetail =
      detailFieldId !== null && parseYesNo(val) === 'Yes';

    return (
      <div key={q.id} id={`field-${q.id}`} className="py-6 first:pt-2 last:pb-2">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <label
            htmlFor={q.kind === 'yes_no' ? undefined : `q-${q.id}`}
            className="block font-sans text-sm font-medium leading-snug text-[#E8E1D2]"
          >
            <span className="mr-2 font-mono text-xs tabular-nums text-[#D5BD8B]">
              {track === 'security' ? `${qNum}.` : `${String(qNum).padStart(2, '0')}.`}
            </span>
            {q.label}{' '}
            <span className="text-[#83B5ED]" aria-hidden="true">
              *
            </span>
          </label>
          {hasWordMinimum && (
            <span
              className={`font-mono text-[11px] tabular-nums ${
                wc >= q.minWords ? 'text-[#86EFAC]' : 'text-[#D5BD8B]'
              }`}
            >
              {wc} / {q.minWords} words
            </span>
          )}
        </div>

        {q.hint && (
          <p className="mt-1.5 font-sans text-xs text-[#E8E1D2]/60">{q.hint}</p>
        )}

        {needsMediaScheduleExplanation && (
          <p className="mt-2.5 border border-[#FCD34D]/45 bg-[#1B1406] px-3 py-2 text-xs text-[#FCD34D]">
            You indicated you may miss part of the conference or orientation.
            Please explain your scheduling details below.
          </p>
        )}

        {q.kind === 'yes_no' ? (
          <>
            <div className="mt-3 grid max-w-xs grid-cols-2 gap-2.5">
              {(['Yes', 'No'] as const).map((opt) => {
                const selected = parseYesNo(val) === opt;
                return (
                  <button
                    key={opt}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => updateAnswer(q.id, opt)}
                    className={`min-h-[42px] border px-4 py-2 text-center font-sans text-xs font-semibold tracking-[0.08em] uppercase transition-colors duration-150 ${
                      selected
                        ? 'border-[#D5BD8B] bg-[#132949] text-[#F0DFB8]'
                        : 'border-[#B89A62]/25 bg-[#030914] text-[#E8E1D2]/75 hover:border-[#83B5ED]/60 hover:text-[#E8E1D2]'
                    }`}
                  >
                    {opt}
                  </button>
                );
              })}
            </div>

            {showConditionalDetail && detailFieldId && (
              <div className="mt-4 border-t border-[#B89A62]/20 pt-4">
                <label className="block font-mono text-[11px] tracking-[0.14em] text-[#83B5ED] uppercase">
                  {detailFieldId === 'security_allergies_details'
                    ? 'Please explain your allergies or accommodations *'
                    : 'Please share your inquiry or additional information *'}
                </label>
                <textarea
                  rows={3}
                  value={detailVal}
                  onChange={(e) => updateAnswer(detailFieldId, e.target.value)}
                  placeholder={
                    detailFieldId === 'security_allergies_details'
                      ? 'List any food, environmental, or medication allergies we should know about...'
                      : 'Enter your question or any additional details for the Security Directorate...'
                  }
                  className={INPUT_CLS}
                />
                {fieldErrors[detailFieldId] && (
                  <p className="mt-1.5 text-xs text-[#FCA5A5]">
                    {fieldErrors[detailFieldId]}
                  </p>
                )}
              </div>
            )}
          </>
        ) : (
          <>
            <textarea
              id={`q-${q.id}`}
              rows={track === 'security' ? 5 : q.minWords >= 40 ? 4 : 3}
              required
              aria-required="true"
              value={val}
              onChange={(e) => updateAnswer(q.id, e.target.value)}
              placeholder={q.placeholder}
              className={INPUT_CLS}
            />
            {hasWordMinimum && (
              <div
                aria-hidden="true"
                className="mt-1.5 h-[2px] w-full overflow-hidden bg-[#263D59]/55"
              >
                <div
                  className={`h-full origin-left transition-transform duration-150 ${
                    wc >= q.minWords ? 'bg-[#86EFAC]' : 'bg-[#D5BD8B]'
                  }`}
                  style={{ transform: `scaleX(${wordRatio})` }}
                />
              </div>
            )}
          </>
        )}

        {fieldErrors[q.id] && (
          <p className="mt-1.5 text-xs text-[#FCA5A5]">{fieldErrors[q.id]}</p>
        )}
      </div>
    );
  };

  return (
    <div
      ref={workspaceRef}
      className={
        embedded
          ? 'scroll-mt-24 text-[#E8E1D2]'
          : 'relative min-h-screen overflow-hidden bg-[radial-gradient(ellipse_75%_45%_at_50%_0%,rgba(131,181,237,0.12),transparent_65%)] bg-[#030914] px-4 py-8 text-[#E8E1D2] sm:px-6 md:px-10 md:py-12'
      }
    >
      {!embedded && (
        <GoldParticlesCanvas count={20} className="z-0 opacity-70" />
      )}

      <div className={embedded ? 'relative z-10' : 'relative z-10 mx-auto max-w-6xl'}>
        {/* Standalone Route Header */}
        {!embedded && (
          <header className="mb-8 flex flex-wrap items-end justify-between gap-4 border-b border-[#B89A62]/30 pb-6">
            <div>
              <button
                type="button"
                onClick={() => navigate('/')}
                className="inline-flex items-center gap-2 font-sans text-xs font-medium tracking-[0.12em] text-[#83B5ED] uppercase transition-colors hover:text-[#D5BD8B]"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                <span>Return to Living Atlas</span>
              </button>
              <div className="mt-3 flex items-center gap-3">
                <LaurelWreathAccent size={42} />
                <span className="font-mono text-[10px] tracking-[0.22em] text-[#B89A62] uppercase">
                  Leadership International School MUN · Session I
                </span>
              </div>
              <h1
                className="mt-2 font-display text-4xl font-semibold tracking-tight text-[#E8E1D2] sm:text-5xl"
                style={{ textWrap: 'balance' }}
              >
                {lockedTrack
                  ? `${activeTrackMeta.title} Team Application`
                  : 'LIS MUN Team Member Applications'}
              </h1>
              <p className="mt-1.5 max-w-2xl font-sans text-sm text-[#E8E1D2]/75">
                {lockedTrack
                  ? `Complete your applicant profile and ${activeTrackMeta.title.toLowerCase()} prompts in two streamlined stages.`
                  : 'Select your department below, complete your profile, and answer the team questions in two streamlined stages.'}
              </p>
            </div>
            <div className="flex items-center gap-3">
              {!successReceipt && (!lockedTrack || (availabilityLoaded && trackOpen)) && (
                <button
                  type="button"
                  onClick={clearSavedDraft}
                  className="inline-flex min-h-[40px] items-center gap-1.5 border border-[#B89A62]/30 bg-[#071426] px-4 py-2 font-sans text-xs font-medium text-[#E8E1D2]/80 transition-colors hover:border-[#D5BD8B] hover:text-[#E8E1D2]"
                >
                  <RotateCcw className="h-3.5 w-3.5 text-[#D5BD8B]" />
                  <span>Reset Form</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => navigate('/staff-login')}
                className="min-h-[40px] border border-[#B89A62]/35 bg-[#071426] px-4 py-2 font-sans text-xs font-semibold tracking-[0.08em] text-[#83B5ED] uppercase transition-colors hover:border-[#D5BD8B] hover:text-[#D5BD8B]"
              >
                Staff Portal
              </button>
            </div>
          </header>
        )}

        {successReceipt ? (
          /* Sealed Confirmation Receipt */
          <section className="atlas-luxury-card p-7 sm:p-10">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <div className="flex items-center gap-2.5 text-[#86EFAC]">
                  <Check className="h-5 w-5" />
                  <p className="font-mono text-xs tracking-[0.16em] uppercase">
                    Application Confirmed &amp; Recorded
                  </p>
                </div>
                <h2 className="mt-3 font-display text-3xl font-semibold text-[#E8E1D2] sm:text-4xl">
                  Reference Code:{' '}
                  <span className="font-mono text-2xl tabular-nums text-[#D5BD8B] sm:text-3xl">
                    {successReceipt.code}
                  </span>
                </h2>
              </div>
              <DiplomaticWaxSeal size={64} label="FILED" />
            </div>
            <dl className="mt-6 grid gap-4 border-y border-[#B89A62]/25 py-5 text-xs sm:grid-cols-3">
              <div>
                <dt className="font-mono text-[10px] tracking-[0.14em] text-[#83B5ED] uppercase">
                  Applicant
                </dt>
                <dd className="mt-1 font-medium text-[#E8E1D2]">
                  {applicantName || 'Recorded'}
                </dd>
              </div>
              <div>
                <dt className="font-mono text-[10px] tracking-[0.14em] text-[#83B5ED] uppercase">
                  Department / Track
                </dt>
                <dd className="mt-1 font-medium text-[#E8E1D2]">
                  {successReceipt.department}
                </dd>
              </div>
              <div>
                <dt className="font-mono text-[10px] tracking-[0.14em] text-[#83B5ED] uppercase">
                  Submitted
                </dt>
                <dd className="mt-1 font-mono tabular-nums text-[#E8E1D2]/80">
                  {successReceipt.submittedAt}
                </dd>
              </div>
            </dl>
            <p className="mt-5 max-w-2xl font-sans text-sm leading-relaxed text-[#E8E1D2]/78">
              Keep your reference code for your records. Your profile, responses,
              and uploaded documents have been routed directly to the LIS MUN
              Secretariat and your selected Department Directorate.
            </p>
            <div className="mt-7 flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() => {
                  setSuccessReceipt(null);
                  clearSavedDraft();
                }}
                className="atlas-btn-gold bg-[#0D1E36] px-5 py-2.5 font-sans text-xs font-semibold tracking-[0.08em] text-[#E8E1D2] uppercase"
              >
                Start Another Application
              </button>
              <button
                type="button"
                onClick={() =>
                  embedded
                    ? window.scrollTo({ top: 0, behavior: 'smooth' })
                    : navigate('/')
                }
                className="border border-[#B89A62]/30 bg-[#040D1B] px-5 py-2.5 font-sans text-xs font-semibold tracking-[0.08em] text-[#E8E1D2]/80 uppercase transition-colors hover:border-[#83B5ED]/60 hover:text-[#E8E1D2]"
              >
                {embedded ? 'Back to Top' : 'Return to Atlas'}
              </button>
            </div>
          </section>
        ) : lockedTrack && !availabilityLoaded ? (
          <section className="atlas-luxury-card p-7 text-center sm:p-10">
            <p className="font-mono text-xs tracking-[0.18em] text-[#B89A62] uppercase">
              Checking Availability
            </p>
            <p className="mt-2 font-sans text-sm text-[#E8E1D2]/70">
              Loading {activeTrackMeta.title} application status...
            </p>
          </section>
        ) : lockedTrack && !trackOpen ? (
          <section
            role="status"
            className="atlas-luxury-card border-[#EF4444]/45 p-7 sm:p-10"
          >
            <p className="font-mono text-xs tracking-[0.18em] text-[#FCA5A5] uppercase">
              Applications Closed
            </p>
            <h2 className="mt-3 font-display text-3xl font-semibold text-[#E8E1D2] sm:text-4xl">
              {activeTrackMeta.title} Applications Are Currently Closed
            </h2>
            <p className="mt-3 max-w-2xl font-sans text-sm leading-relaxed text-[#E8E1D2]/75">
              Applications for the LIS MUN {activeTrackMeta.title} team are
              currently closed by the Secretariat. Please check back later using
              this same link once applications reopen.
            </p>
            <div className="mt-7 flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() => navigate('/')}
                className="border border-[#B89A62]/30 bg-[#040D1B] px-5 py-2.5 font-sans text-xs font-semibold tracking-[0.08em] text-[#E8E1D2]/85 uppercase transition-colors hover:border-[#83B5ED]/60 hover:text-[#E8E1D2]"
              >
                Return to Home
              </button>
            </div>
          </section>
        ) : (
          <div className="space-y-6">
            {/* Top 1-Click Track Selector Strip (hidden on direct shareable links) */}
            {!lockedTrack && (
              <div
                role="tablist"
                aria-label="Select organizing department"
                className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4"
              >
                {TRACK_CATALOG.map((item) => {
                  const open = isTrackOpen(item.id);
                  const selected = track === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      role="tab"
                      aria-selected={selected}
                      onClick={() => {
                        setTrack(item.id);
                        setErrorMsg('');
                        setFieldErrors({});
                      }}
                      className={`flex flex-col justify-between border p-4 text-left transition-colors duration-150 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#D5BD8B] ${
                        selected
                          ? 'border-[#D5BD8B] bg-[#0B1B33]'
                          : 'border-[#B89A62]/25 bg-[#040D1B]/90 hover:border-[#D5BD8B]/55 hover:bg-[#071426]'
                      }`}
                    >
                      <div>
                        <div className="flex items-baseline justify-between gap-2">
                          <span className="font-display text-2xl font-medium text-[#E8E1D2]">
                            {item.title}
                          </span>
                          <span
                            className={`font-mono text-[10.5px] tracking-[0.14em] uppercase ${
                              open ? 'text-[#86EFAC]' : 'text-[#FCA5A5]'
                            }`}
                          >
                            {open ? 'Open' : 'Paused'}
                          </span>
                        </div>
                        <p className="mt-1.5 font-sans text-xs leading-relaxed text-[#E8E1D2]/70">
                          {item.tagline}
                        </p>
                      </div>
                      <p className="mt-3 font-mono text-[10.5px] tracking-[0.08em] text-[#83B5ED] tabular-nums">
                        {item.summaryLabel}
                      </p>
                    </button>
                  );
                })}
              </div>
            )}

            {!lockedTrack && !trackOpen && (
              <div className="border border-[#EF4444]/50 bg-[#250D12] px-5 py-4 text-xs text-[#FCA5A5]">
                <p className="font-display text-xl text-[#FCA5A5]">
                  {activeTrackMeta.title} Applications Currently Paused
                </p>
                <p className="mt-1 text-[#E8E1D2]/75">
                  This department is paused by the Secretariat right now. Select
                  another open department above to continue.
                </p>
              </div>
            )}

            {/* Asymmetric 2-Column Application Workspace (70 / 30 Desktop Split) */}
            <div className="grid items-start gap-6 lg:grid-cols-12">
              {/* Left Main Application Canvas */}
              <div className="atlas-luxury-card p-5 sm:p-8 lg:col-span-8">
                {/* Compact 2-Stage Switcher */}
                <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#B89A62]/25 pb-5">
                  <div className="flex flex-wrap items-center gap-2 sm:gap-3">
                    <button
                      type="button"
                      onClick={() => goToStage(1)}
                      className={`min-h-[40px] border px-3 py-2 font-sans text-xs font-semibold tracking-[0.06em] uppercase transition-colors duration-150 sm:px-4 sm:tracking-[0.08em] sm:whitespace-nowrap ${
                        stage === 1
                          ? 'border-[#D5BD8B] bg-[#122847] text-[#F0DFB8]'
                          : 'border-[#B89A62]/25 bg-[#040D1B] text-[#E8E1D2]/75 hover:border-[#D5BD8B]/55 hover:text-[#E8E1D2]'
                      }`}
                    >
                      <span className="mr-2 font-mono tabular-nums text-[#D5BD8B]">
                        01
                      </span>
                      Profile &amp; Experience
                    </button>

                    <button
                      type="button"
                      onClick={() => goToStage(2)}
                      className={`min-h-[40px] border px-3 py-2 font-sans text-xs font-semibold tracking-[0.06em] uppercase transition-colors duration-150 sm:px-4 sm:tracking-[0.08em] sm:whitespace-nowrap ${
                        stage === 2
                          ? 'border-[#D5BD8B] bg-[#122847] text-[#F0DFB8]'
                          : 'border-[#B89A62]/25 bg-[#040D1B] text-[#E8E1D2]/75 hover:border-[#D5BD8B]/55 hover:text-[#E8E1D2]'
                      }`}
                    >
                      <span className="mr-2 font-mono tabular-nums text-[#D5BD8B]">
                        02
                      </span>
                      {activeTrackMeta.title} Prompts &amp; Submit
                    </button>
                  </div>

                  <span className="font-mono text-[11px] tracking-[0.12em] text-[#83B5ED] tabular-nums uppercase">
                    Stage {stage} of 2
                  </span>
                </div>

                {errorMsg && (
                  <div
                    role="alert"
                    className="mt-6 flex items-start gap-2.5 border border-[#EF4444]/60 bg-[#250D12] p-3.5 text-xs text-[#FCA5A5]"
                  >
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                    <span>{errorMsg}</span>
                  </div>
                )}

                <form
                  onSubmit={submitFinalApplication}
                  noValidate
                  className="mt-6"
                >
                  <input
                    type="text"
                    name="website"
                    value={honeypot}
                    onChange={(e) => setHoneypot(e.target.value)}
                    tabIndex={-1}
                    autoComplete="off"
                    className="hidden"
                  />

                  {/* STAGE 1: PROFILE, CONTACT & EXPERIENCE */}
                  {stage === 1 && (
                    <div className="space-y-8">
                      {/* Subsection A: Identity & School */}
                      <div>
                        <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
                          <h2 className="font-display text-2xl font-medium text-[#E8E1D2] sm:text-3xl">
                            {track === 'security'
                              ? 'Security Applicant Profile'
                              : 'Applicant Profile'}
                          </h2>
                          <span className="font-mono text-[11px] tracking-[0.14em] text-[#B89A62] uppercase">
                            {track === 'security'
                              ? 'Items 1–6 & Division'
                              : 'Questions 1–8'}
                          </span>
                        </div>

                        <div className="grid gap-5 sm:grid-cols-2">
                          {/* Full Name */}
                          <div>
                            <label
                              htmlFor="app-fullname"
                              className="block font-sans text-xs font-semibold text-[#E8E1D2]"
                            >
                              1. Full Name{' '}
                              <span className="text-[#83B5ED]">*</span>
                            </label>
                            <input
                              id="app-fullname"
                              type="text"
                              value={applicantName}
                              onChange={(e) => {
                                setApplicantName(e.target.value);
                                if (fieldErrors.applicant_name) {
                                  setFieldErrors((p) => ({
                                    ...p,
                                    applicant_name: '',
                                  }));
                                }
                              }}
                              placeholder="First Middle Last"
                              className={INPUT_CLS}
                            />
                            {fieldErrors.applicant_name && (
                              <p className="mt-1.5 text-xs text-[#FCA5A5]">
                                {fieldErrors.applicant_name}
                              </p>
                            )}
                          </div>

                          {/* Email Address */}
                          <div>
                            <label
                              htmlFor="app-email"
                              className="block font-sans text-xs font-semibold text-[#E8E1D2]"
                            >
                              2. Email Address{' '}
                              <span className="text-[#83B5ED]">*</span>
                            </label>
                            <input
                              id="app-email"
                              type="email"
                              value={email}
                              onChange={(e) => {
                                setEmail(e.target.value);
                                if (fieldErrors.email) {
                                  setFieldErrors((p) => ({ ...p, email: '' }));
                                }
                              }}
                              placeholder="applicant@example.com"
                              className={INPUT_CLS}
                            />
                            {fieldErrors.email && (
                              <p className="mt-1.5 text-xs text-[#FCA5A5]">
                                {fieldErrors.email}
                              </p>
                            )}
                          </div>

                          {/* Grade */}
                          <div>
                            <label
                              htmlFor="app-grade"
                              className="block font-sans text-xs font-semibold text-[#E8E1D2]"
                            >
                              {track === 'security' ? '3. Grade' : '5. Grade Level'}{' '}
                              <span className="text-[#83B5ED]">*</span>
                            </label>
                            <select
                              id="app-grade"
                              value={gradeOrYear}
                              onChange={(e) => {
                                setGradeOrYear(e.target.value);
                                if (fieldErrors.grade_or_year) {
                                  setFieldErrors((p) => ({
                                    ...p,
                                    grade_or_year: '',
                                  }));
                                }
                              }}
                              className={INPUT_CLS}
                            >
                              <option value="">
                                Select your current grade...
                              </option>
                              {GRADE_OPTIONS.map((g) => (
                                <option key={g} value={g}>
                                  {g}
                                </option>
                              ))}
                            </select>
                            {fieldErrors.grade_or_year && (
                              <p className="mt-1.5 text-xs text-[#FCA5A5]">
                                {fieldErrors.grade_or_year}
                              </p>
                            )}
                          </div>

                          {/* School */}
                          <div>
                            <label
                              htmlFor="app-school"
                              className="block font-sans text-xs font-semibold text-[#E8E1D2]"
                            >
                              {track === 'security'
                                ? '4. Full School Name'
                                : '6. Full School Name'}{' '}
                              <span className="text-[#83B5ED]">*</span>
                            </label>
                            <input
                              id="app-school"
                              type="text"
                              value={institution}
                              onChange={(e) => {
                                setInstitution(e.target.value);
                                if (fieldErrors.institution) {
                                  setFieldErrors((p) => ({
                                    ...p,
                                    institution: '',
                                  }));
                                }
                              }}
                              placeholder="Full school name (no abbreviations)"
                              className={INPUT_CLS}
                            />
                            <p className="mt-1 text-[11px] text-[#83B5ED]/85">
                              Write the full name (e.g. Leadership International
                              School, not LIS).
                            </p>
                            {fieldErrors.institution && (
                              <p className="mt-1 text-xs text-[#FCA5A5]">
                                {fieldErrors.institution}
                              </p>
                            )}
                          </div>

                          {/* Birth Date */}
                          <div>
                            <div className="flex items-center justify-between gap-2">
                              <label
                                htmlFor="app-birthdate"
                                className="block font-sans text-xs font-semibold text-[#E8E1D2]"
                              >
                                {track === 'security'
                                  ? 'Birth Date'
                                  : '4. Birth Date'}{' '}
                                <span className="text-[#83B5ED]">*</span>
                              </label>
                              {computedAge !== null && (
                                <span
                                  className={`font-mono text-[11px] tabular-nums ${
                                    computedAge >= TEAM_MIN_AGE &&
                                    computedAge <= TEAM_MAX_AGE
                                      ? 'text-[#83B5ED]'
                                      : 'text-[#FCA5A5]'
                                  }`}
                                >
                                  Age {computedAge}
                                </span>
                              )}
                            </div>
                            <input
                              id="app-birthdate"
                              type="date"
                              min={birthDateBounds.min}
                              max={birthDateBounds.max}
                              value={birthDate}
                              onChange={(e) => {
                                setBirthDate(e.target.value);
                                if (fieldErrors.birth_date) {
                                  setFieldErrors((p) => ({
                                    ...p,
                                    birth_date: '',
                                  }));
                                }
                              }}
                              className={`${INPUT_CLS} font-mono`}
                            />
                            <p className="mt-1 text-[11px] text-[#83B5ED]/85">
                              Ages {TEAM_MIN_AGE}–{TEAM_MAX_AGE} eligible.
                            </p>
                            {fieldErrors.birth_date && (
                              <p className="mt-1.5 text-xs text-[#FCA5A5]">
                                {fieldErrors.birth_date}
                              </p>
                            )}
                          </div>

                          {/* Gender / Security Division */}
                          <div>
                            <label className="block font-sans text-xs font-semibold text-[#E8E1D2]">
                              {track === 'security'
                                ? 'Security Division (Female / Male)'
                                : '3. Gender'}{' '}
                              <span className="text-[#83B5ED]">*</span>
                            </label>
                            <div className="mt-1.5 grid grid-cols-2 gap-2.5">
                              {[
                                { val: 'female' as const, label: 'Female' },
                                { val: 'male' as const, label: 'Male' },
                              ].map((opt) => (
                                <button
                                  key={opt.val}
                                  type="button"
                                  aria-pressed={gender === opt.val}
                                  onClick={() => {
                                    setGender(opt.val);
                                    if (fieldErrors.gender) {
                                      setFieldErrors((p) => ({
                                        ...p,
                                        gender: '',
                                      }));
                                    }
                                  }}
                                  className={`min-h-[42px] border py-2 text-center font-sans text-sm font-medium transition-colors duration-150 ${
                                    gender === opt.val
                                      ? 'border-[#D5BD8B] bg-[#122847] text-[#F0DFB8]'
                                      : 'border-[#B89A62]/25 bg-[#030914] text-[#E8E1D2]/75 hover:border-[#83B5ED]/60'
                                  }`}
                                >
                                  {opt.label}
                                </button>
                              ))}
                            </div>
                            {track === 'security' && (
                              <p className="mt-1 text-[11px] text-[#E8E1D2]/55">
                                Routes your dossier to the corresponding Girls
                                or Boys Security Section Head.
                              </p>
                            )}
                            {fieldErrors.gender && (
                              <p className="mt-1.5 text-xs text-[#FCA5A5]">
                                {fieldErrors.gender}
                              </p>
                            )}
                          </div>
                        </div>
                      </div>

                      {/* Subsection B: Contact & Emergency Details */}
                      <div className="border-t border-[#B89A62]/20 pt-7">
                        <p className="mb-4 font-mono text-[11px] tracking-[0.16em] text-[#B89A62] uppercase">
                          Contact &amp; Emergency Details
                        </p>

                        <div className="grid gap-5 sm:grid-cols-2">
                          <CountryPhoneField
                            id="app-phone"
                            label={
                              track === 'security'
                                ? '5. Phone Number'
                                : '7. Phone Number'
                            }
                            countryCode={countryCode}
                            localNumber={phoneLocal}
                            onCountryChange={setCountryCode}
                            onLocalNumberChange={(val) => {
                              setPhoneLocal(val);
                              if (fieldErrors.phone) {
                                setFieldErrors((p) => ({ ...p, phone: '' }));
                              }
                            }}
                            error={fieldErrors.phone}
                          />

                          <div>
                            <label
                              htmlFor="app-emergency-relationship"
                              className="block font-sans text-xs font-semibold text-[#E8E1D2]"
                            >
                              {track === 'security'
                                ? '6A. Emergency Contact Relationship'
                                : '8A. Emergency Contact Relationship'}{' '}
                              <span className="text-[#83B5ED]">*</span>
                            </label>
                            <select
                              id="app-emergency-relationship"
                              value={emergencyRelationship}
                              onChange={(e) => {
                                setEmergencyRelationship(e.target.value);
                                if (fieldErrors.emergency_contact_relationship) {
                                  setFieldErrors((p) => ({
                                    ...p,
                                    emergency_contact_relationship: '',
                                  }));
                                }
                              }}
                              className={INPUT_CLS}
                            >
                              <option value="">Select relationship...</option>
                              {EMERGENCY_RELATIONSHIP_OPTIONS.map((rel) => (
                                <option key={rel} value={rel}>
                                  {rel}
                                </option>
                              ))}
                            </select>
                            {fieldErrors.emergency_contact_relationship && (
                              <p className="mt-1.5 text-xs text-[#FCA5A5]">
                                {fieldErrors.emergency_contact_relationship}
                              </p>
                            )}
                          </div>

                          <div className="sm:col-span-2">
                            <CountryPhoneField
                              id="app-emergency"
                              label={
                                track === 'security'
                                  ? "6B. Guardian's / Emergency Contact Phone Number"
                                  : '8B. Emergency Contact Phone Number'
                              }
                              countryCode={emergencyCountryCode}
                              localNumber={emergencyPhoneLocal}
                              onCountryChange={setEmergencyCountryCode}
                              onLocalNumberChange={(val) => {
                                setEmergencyPhoneLocal(val);
                                if (fieldErrors.emergency_phone) {
                                  setFieldErrors((p) => ({
                                    ...p,
                                    emergency_phone: '',
                                  }));
                                }
                              }}
                              hint="Saudi Arabia (+966) is selected by default. Change the country code if your emergency contact uses an international number."
                              error={fieldErrors.emergency_phone}
                            />
                          </div>
                        </div>
                      </div>

                      {/* Subsection C: Experience & File Dropzone */}
                      <div className="border-t border-[#B89A62]/20 pt-7">
                        <p className="mb-4 font-mono text-[11px] tracking-[0.16em] text-[#B89A62] uppercase">
                          {track === 'security'
                            ? 'Experience & Proof (Items 7–8)'
                            : 'Experience & Certificates (Questions 9–10)'}
                        </p>

                        <div className="space-y-6">
                          <div>
                            <label
                              htmlFor="app-experience"
                              className="block font-sans text-xs font-semibold text-[#E8E1D2]"
                            >
                              {track === 'security'
                                ? '7. Previous Experience'
                                : '9. Previous Experiences'}{' '}
                              <span className="text-[#83B5ED]">*</span>
                            </label>
                            <textarea
                              id="app-experience"
                              rows={4}
                              value={experience}
                              onChange={(e) => {
                                setExperience(e.target.value);
                                if (fieldErrors.experience) {
                                  setFieldErrors((p) => ({
                                    ...p,
                                    experience: '',
                                  }));
                                }
                              }}
                              placeholder={
                                track === 'security'
                                  ? 'List prior MUN security, event management, scouting, or leadership roles (or enter None if first time)...'
                                  : 'List previous MUN conferences, clubs, volunteer roles, or leadership positions (or write None if first time)...'
                              }
                              className={INPUT_CLS}
                            />
                            {fieldErrors.experience && (
                              <p className="mt-1.5 text-xs text-[#FCA5A5]">
                                {fieldErrors.experience}
                              </p>
                            )}
                          </div>

                          {/* Drag-and-Drop Certificate / Proof Zone */}
                          <div>
                            <div className="flex flex-wrap items-baseline justify-between gap-2">
                              <label className="block font-sans text-xs font-semibold text-[#E8E1D2]">
                                {track === 'security'
                                  ? '8. Proof of Experience (Optional)'
                                  : '10. Certificates of Experience (Optional)'}
                              </label>
                              <span className="font-mono text-[11px] tabular-nums text-[#83B5ED]">
                                {attachments.length} file
                                {attachments.length === 1 ? '' : 's'} attached
                              </span>
                            </div>

                            <label
                              onDragOver={(ev) => {
                                ev.preventDefault();
                                setDragActive(true);
                              }}
                              onDragLeave={() => setDragActive(false)}
                              onDrop={(ev) => {
                                ev.preventDefault();
                                setDragActive(false);
                                void handleFilesSelected(ev.dataTransfer.files);
                              }}
                              className={`mt-2 flex cursor-pointer flex-col items-center justify-center gap-2 border border-dashed px-4 py-6 text-center transition-colors duration-150 ${
                                dragActive
                                  ? 'border-[#D5BD8B] bg-[#102440]'
                                  : 'border-[#B89A62]/35 bg-[#030914] hover:border-[#D5BD8B]/65'
                              }`}
                            >
                              <Upload className="h-5 w-5 text-[#D5BD8B]" />
                              <span className="font-sans text-xs font-medium text-[#E8E1D2]">
                                {uploadingCount > 0
                                  ? `Uploading (${uploadingCount})...`
                                  : 'Drop files here or click to browse'}
                              </span>
                              <span className="font-mono text-[10.5px] text-[#E8E1D2]/55">
                                PDF, JPG, JPEG, PNG · Max 15 MB per file
                              </span>
                              <input
                                type="file"
                                multiple
                                accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png"
                                disabled={uploadingCount > 0}
                                onChange={(e) => {
                                  void handleFilesSelected(e.target.files);
                                  e.target.value = '';
                                }}
                                className="hidden"
                              />
                            </label>

                            {attachments.length > 0 && (
                              <ul className="mt-3 divide-y divide-[#B89A62]/15 border border-[#B89A62]/25 bg-[#030914]">
                                {attachments.map((att) => (
                                  <li
                                    key={att.id}
                                    className="flex items-center justify-between gap-3 px-3.5 py-2.5 text-xs"
                                  >
                                    <div className="flex min-w-0 items-center gap-2.5">
                                      <FileText className="h-4 w-4 shrink-0 text-[#D5BD8B]" />
                                      <span className="truncate font-medium text-[#E8E1D2]">
                                        {att.file_name}
                                      </span>
                                      <span className="font-mono text-[10px] tabular-nums text-[#83B5ED]">
                                        {formatBytes(att.size_bytes)}
                                      </span>
                                    </div>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setAttachments((prev) =>
                                          prev.filter((x) => x.id !== att.id)
                                        )
                                      }
                                      aria-label={`Remove ${att.file_name}`}
                                      className="inline-flex min-h-[32px] items-center gap-1 px-2 text-[11px] text-[#FCA5A5] hover:text-white"
                                    >
                                      <Trash2 className="h-3.5 w-3.5" />
                                      <span>Remove</span>
                                    </button>
                                  </li>
                                ))}
                              </ul>
                            )}
                          </div>
                        </div>
                      </div>

                      {/* Stage 1 Action Bar */}
                      <div className="flex items-center justify-end border-t border-[#B89A62]/25 pt-6">
                        <button
                          type="button"
                          disabled={!trackOpen}
                          onClick={() => goToStage(2)}
                          className="atlas-btn-gold inline-flex min-h-[44px] items-center gap-2.5 bg-[#0D1E36] px-6 py-3 font-sans text-xs font-semibold tracking-[0.1em] text-[#E8E1D2] uppercase disabled:cursor-not-allowed disabled:opacity-40"
                        >
                          <span>
                            Continue to {activeTrackMeta.title} Prompts
                          </span>
                          <ArrowRight className="atlas-btn-arrow h-4 w-4 text-[#D5BD8B]" />
                        </button>
                      </div>
                    </div>
                  )}

                  {/* STAGE 2: DEPARTMENT QUESTIONS, MEDICAL DISCLOSURE, SUMMARY & SUBMIT */}
                  {stage === 2 && (
                    <div className="space-y-8">
                      <div>
                        <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-[#B89A62]/20 pb-4">
                          <h2 className="font-display text-2xl font-medium text-[#E8E1D2] sm:text-3xl">
                            {activeTrackMeta.title} Department Questions
                          </h2>
                          <span className="font-mono text-[11px] tabular-nums text-[#83B5ED]">
                            {deptQuestionsDone} / {deptQuestionsTotal} completed
                          </span>
                        </div>

                        {track === 'press' && (
                          <div className="pt-5">
                            <label
                              htmlFor="app-portfolio"
                              className="block font-sans text-xs font-semibold text-[#E8E1D2]"
                            >
                              Writing Portfolio or Published Clips URL (Optional)
                            </label>
                            <input
                              id="app-portfolio"
                              type="url"
                              value={portfolioUrl}
                              onChange={(e) => setPortfolioUrl(e.target.value)}
                              placeholder="https://portfolio.example.com"
                              className={INPUT_CLS}
                            />
                            {fieldErrors.portfolio_url && (
                              <p className="mt-1.5 text-xs text-[#FCA5A5]">
                                {fieldErrors.portfolio_url}
                              </p>
                            )}
                          </div>
                        )}

                        <div className="divide-y divide-[#B89A62]/18 pt-2">
                          {activeQuestions.map((q, idx) =>
                            renderQuestionRow(q, idx)
                          )}
                        </div>
                      </div>

                      {/* Confidential Medical Disclosure for Press (Volunteers uses Q14) */}
                      {track === 'press' && (
                        <div className="border-t border-[#B89A62]/20 pt-6">
                          <div className="flex items-center gap-2 text-[#83B5ED]">
                            <ShieldCheck className="h-4 w-4 shrink-0" />
                            <span className="font-mono text-[10.5px] tracking-[0.14em] uppercase">
                              Confidential Medical Disclosure (Optional ·
                              Admin-Only)
                            </span>
                          </div>
                          <label className="mt-3 flex items-start gap-2.5 text-xs text-[#E8E1D2]/85">
                            <input
                              type="checkbox"
                              checked={medHas}
                              onChange={(e) => setMedHas(e.target.checked)}
                              className="mt-0.5"
                            />
                            <span>
                              I have medical conditions, allergies, or emergency
                              accommodations to disclose.
                            </span>
                          </label>
                          {medHas && (
                            <textarea
                              rows={2}
                              value={medDetails}
                              onChange={(e) => setMedDetails(e.target.value)}
                              placeholder="Provide confidential details (visible only to authorized Secretariat Admins)..."
                              className={INPUT_CLS}
                            />
                          )}
                        </div>
                      )}

                      {/* Compact Profile Summary Preview Toggle */}
                      <div className="border-t border-[#B89A62]/20 pt-6">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <p className="font-mono text-[11px] tracking-[0.14em] text-[#D5BD8B] uppercase">
                            Dossier Summary · {applicantName || 'Applicant'} ·{' '}
                            {activeTrackMeta.title}
                          </p>
                          <div className="flex items-center gap-4">
                            <button
                              type="button"
                              onClick={() => setShowSummaryPreview((v) => !v)}
                              className="font-mono text-[11px] text-[#83B5ED] underline underline-offset-4 hover:text-[#D5BD8B]"
                            >
                              {showSummaryPreview
                                ? 'Hide Details'
                                : 'Inspect Profile Details'}
                            </button>
                            <button
                              type="button"
                              onClick={() => goToStage(1)}
                              className="font-mono text-[11px] text-[#D5BD8B] underline underline-offset-4 hover:text-[#E8E1D2]"
                            >
                              Edit Profile
                            </button>
                          </div>
                        </div>

                        {showSummaryPreview && (
                          <dl className="mt-4 grid gap-x-6 gap-y-3 border border-[#B89A62]/22 bg-[#030914] p-4 text-xs sm:grid-cols-2">
                            <div>
                              <dt className="text-[#E8E1D2]/55">Full Name</dt>
                              <dd className="mt-0.5 font-medium text-[#E8E1D2]">
                                {applicantName}
                              </dd>
                            </div>
                            <div>
                              <dt className="text-[#E8E1D2]/55">Email</dt>
                              <dd className="mt-0.5 font-medium text-[#E8E1D2]">
                                {email}
                              </dd>
                            </div>
                            <div>
                              <dt className="text-[#E8E1D2]/55">
                                School &amp; Grade
                              </dt>
                              <dd className="mt-0.5 font-medium text-[#E8E1D2]">
                                {institution} · {gradeOrYear}
                              </dd>
                            </div>
                            <div>
                              <dt className="text-[#E8E1D2]/55">Phone</dt>
                              <dd className="mt-0.5 font-mono tabular-nums text-[#E8E1D2]">
                                {combinedPhone}
                              </dd>
                            </div>
                            <div className="sm:col-span-2">
                              <dt className="text-[#E8E1D2]/55">
                                Emergency Contact
                              </dt>
                              <dd className="mt-0.5 font-mono tabular-nums text-[#E8E1D2]">
                                {emergencyRelationship ? `${emergencyRelationship} · ` : ''}
                                {combinedEmergencyPhone}
                              </dd>
                            </div>
                            <div className="sm:col-span-2">
                              <dt className="text-[#E8E1D2]/55">
                                Previous Experience
                              </dt>
                              <dd className="mt-0.5 whitespace-pre-wrap text-[#E8E1D2]/85">
                                {experience}
                              </dd>
                            </div>
                          </dl>
                        )}
                      </div>

                      {/* Legal Consent Checkboxes (Always default unchecked) */}
                      <div className="space-y-3 border-t border-[#B89A62]/20 pt-6 text-xs text-[#E8E1D2]/85">
                        <label className="flex items-start gap-3">
                          <input
                            type="checkbox"
                            checked={privacyAccepted}
                            onChange={(e) =>
                              setPrivacyAccepted(e.target.checked)
                            }
                            className="mt-0.5 h-4 w-4"
                          />
                          <span>
                            I confirm all information provided is accurate and
                            agree to the{' '}
                            <button
                              type="button"
                              onClick={() => navigate('/privacy')}
                              className="text-[#83B5ED] underline hover:text-[#D5BD8B]"
                            >
                              LIS MUN Privacy Policy
                            </button>
                            .
                          </span>
                        </label>
                        <label className="flex items-start gap-3">
                          <input
                            type="checkbox"
                            checked={termsAccepted}
                            onChange={(e) => setTermsAccepted(e.target.checked)}
                            className="mt-0.5 h-4 w-4"
                          />
                          <span>
                            I accept the{' '}
                            <button
                              type="button"
                              onClick={() => navigate('/terms')}
                              className="text-[#83B5ED] underline hover:text-[#D5BD8B]"
                            >
                              Terms &amp; Delegate/Staff Code of Conduct
                            </button>
                            .
                          </span>
                        </label>
                      </div>

                      {/* Final Submit Bar */}
                      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#B89A62]/25 pt-6">
                        <button
                          type="button"
                          onClick={() => goToStage(1)}
                          className="inline-flex min-h-[44px] items-center gap-2 border border-[#B89A62]/30 bg-[#040D1B] px-4 py-2.5 font-sans text-xs font-semibold tracking-[0.08em] text-[#E8E1D2]/80 uppercase hover:border-[#83B5ED]/60 hover:text-white"
                        >
                          <ArrowLeft className="h-3.5 w-3.5" />
                          <span>Back to Profile</span>
                        </button>
                        <button
                          type="submit"
                          disabled={submitting || !trackOpen}
                          className="atlas-btn-gold inline-flex min-h-[44px] items-center gap-2.5 bg-[#0D1E36] px-7 py-3 font-sans text-xs font-semibold tracking-[0.12em] text-[#F0DFB8] uppercase disabled:opacity-50"
                        >
                          <span>
                            {submitting
                              ? 'Submitting Application...'
                              : `Submit ${activeTrackMeta.title} Application`}
                          </span>
                          <ArrowRight className="atlas-btn-arrow h-4 w-4 text-[#D5BD8B]" />
                        </button>
                      </div>
                    </div>
                  )}
                </form>
              </div>

              {/* Right Sticky Dossier Checklist Rail */}
              <aside
                aria-label="Application progress checklist"
                className="atlas-luxury-card p-6 lg:sticky lg:top-24 lg:col-span-4"
              >
                <div className="flex items-baseline justify-between gap-2 border-b border-[#B89A62]/25 pb-4">
                  <div>
                    <p className="font-mono text-[10.5px] tracking-[0.18em] text-[#B89A62] uppercase">
                      Active Dossier
                    </p>
                    <h3 className="mt-1 font-display text-2xl font-medium text-[#E8E1D2]">
                      {activeTrackMeta.title} Team
                    </h3>
                  </div>
                  <span
                    className={`font-mono text-[11px] tracking-[0.12em] uppercase ${
                      trackOpen ? 'text-[#86EFAC]' : 'text-[#FCA5A5]'
                    }`}
                  >
                    {trackOpen ? 'Open' : 'Paused'}
                  </span>
                </div>

                {/* Overall Progress Meter */}
                <div className="mt-5">
                  <div className="flex items-center justify-between font-mono text-[11px] tabular-nums">
                    <span className="text-[#E8E1D2]/70 uppercase">
                      Readiness
                    </span>
                    <span className="text-[#D5BD8B]">
                      {overallReadySections} / 3 complete
                    </span>
                  </div>
                  <div className="mt-2 h-1 w-full overflow-hidden bg-[#263D59]/60">
                    <div
                      className="h-full origin-left bg-[#D5BD8B] transition-transform duration-200"
                      style={{
                        transform: `scaleX(${Math.max(
                          0.06,
                          overallReadySections / 3
                        )})`,
                      }}
                    />
                  </div>
                </div>

                {/* Checklist Rows */}
                <ul className="mt-6 divide-y divide-[#263D59]/55 border-y border-[#263D59]/55 text-xs">
                  <li>
                    <button
                      type="button"
                      onClick={() => goToStage(1)}
                      className="flex w-full items-center justify-between py-3.5 text-left transition-colors hover:text-[#D5BD8B]"
                    >
                      <span className="font-medium text-[#E8E1D2]">
                        01 · Profile &amp; Contact
                      </span>
                      <span
                        className={`font-mono tabular-nums ${
                          profileChecksDone === profileChecksTotal
                            ? 'text-[#86EFAC]'
                            : 'text-[#83B5ED]'
                        }`}
                      >
                        {profileChecksDone} / {profileChecksTotal}
                      </span>
                    </button>
                  </li>
                  <li className="flex items-center justify-between py-3.5">
                    <span className="font-medium text-[#E8E1D2]/85">
                      Proof &amp; Certificates
                    </span>
                    <span className="font-mono tabular-nums text-[#E8E1D2]/60">
                      {attachments.length > 0
                        ? `${attachments.length} file${
                            attachments.length === 1 ? '' : 's'
                          }`
                        : 'Optional'}
                    </span>
                  </li>
                  <li>
                    <button
                      type="button"
                      onClick={() => goToStage(2)}
                      className="flex w-full items-center justify-between py-3.5 text-left transition-colors hover:text-[#D5BD8B]"
                    >
                      <span className="font-medium text-[#E8E1D2]">
                        02 · {activeTrackMeta.title} Prompts
                      </span>
                      <span
                        className={`font-mono tabular-nums ${
                          deptQuestionsDone === deptQuestionsTotal
                            ? 'text-[#86EFAC]'
                            : 'text-[#83B5ED]'
                        }`}
                      >
                        {deptQuestionsDone} / {deptQuestionsTotal}
                      </span>
                    </button>
                  </li>
                  <li className="flex items-center justify-between py-3.5">
                    <span className="font-medium text-[#E8E1D2]/85">
                      Legal Consent
                    </span>
                    <span
                      className={`font-mono text-[11px] uppercase ${
                        privacyAccepted && termsAccepted
                          ? 'text-[#86EFAC]'
                          : 'text-[#E8E1D2]/50'
                      }`}
                    >
                      {privacyAccepted && termsAccepted ? 'Accepted' : 'Pending'}
                    </span>
                  </li>
                </ul>

                <p className="mt-4 font-mono text-[10.5px] text-[#E8E1D2]/50">
                  Draft saved automatically in this browser.
                </p>

                <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-[#B89A62]/20 pt-4">
                  <button
                    type="button"
                    onClick={clearSavedDraft}
                    className="inline-flex min-h-[36px] items-center gap-1.5 font-mono text-[11px] text-[#E8E1D2]/70 uppercase transition-colors hover:text-[#D5BD8B]"
                  >
                    <RotateCcw className="h-3.5 w-3.5 text-[#D5BD8B]" />
                    <span>Reset Draft</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => navigate('/staff-login')}
                    className="min-h-[36px] font-mono text-[11px] text-[#83B5ED] uppercase transition-colors hover:text-[#D5BD8B]"
                  >
                    Staff Portal →
                  </button>
                </div>
              </aside>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
