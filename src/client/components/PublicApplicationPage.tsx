import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, MotionConfig, motion } from 'motion/react';
import { AlertCircle, ArrowLeft, RotateCcw } from 'lucide-react';
import { apiRequest } from '../api';
import { navigate } from '../router';
import {
  computeAgeFromBirthDate,
  isNAValue,
  parseAndNormalizePhone,
  parseYesNo,
  validateTeamIntakePayload,
} from '../../shared/intake';
import type {
  ApplicationAttachmentRef,
  DepartmentRecord,
} from '../../shared/types';
import {
  GoldParticlesCanvas,
  LaurelWreathAccent,
} from '../../components/LuxuryOrnaments';
import {
  DRAFT_STORAGE_KEY,
  EMPTY_ANSWERS_BY_TRACK,
  LEGACY_DRAFT_STORAGE_KEY,
  formatSavedTimeLabel,
  getTeamExperience,
  isTrackOpen,
  parseStoredDraft,
  sanitizeDraftForStorage,
  validateStep1Profile,
  validateStep2Questions,
  validateStep3Supporting,
  type ApplicationStep,
  type Step1ProfileValues,
  type TeamTrack,
} from './apply/trackCatalog';
import { TeamSelectorStage } from './apply/TeamSelectorStage';
import { ApplicationProgressHeader } from './apply/ApplicationProgressHeader';
import { PersonalInfoStage } from './apply/PersonalInfoStage';
import { TeamQuestionsStage } from './apply/TeamQuestionsStage';
import {
  SupportingInfoStage,
  type ActiveUploadItem,
} from './apply/SupportingInfoStage';
import { ApplicationReviewStage } from './apply/ApplicationReviewStage';
import { ConsentAndSubmitStage } from './apply/ConsentAndSubmitStage';
import {
  ApplicationConfirmationStage,
  type SubmissionReceipt,
} from './apply/ApplicationConfirmationStage';

const MAX_CLIENT_FILE_BYTES = 15 * 1024 * 1024;
const ALLOWED_EXTENSIONS = new Set(['pdf', 'jpg', 'jpeg', 'png']);
const ALLOWED_MIME = new Set([
  'application/pdf',
  'image/jpeg',
  'image/jpg',
  'image/png',
]);

function readInitialDraftFromBrowser() {
  if (typeof window === 'undefined') return null;
  try {
    const v3 = window.localStorage.getItem(DRAFT_STORAGE_KEY);
    if (v3) return parseStoredDraft(v3);
    const v2 = window.localStorage.getItem(LEGACY_DRAFT_STORAGE_KEY);
    if (v2) return parseStoredDraft(v2);
    return null;
  } catch {
    return null;
  }
}

function uploadFileViaXhr(
  uploadUrl: string,
  file: File,
  contentType: string,
  onProgress: (pct: number) => void
): Promise<ApplicationAttachmentRef> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('PUT', uploadUrl, true);
    xhr.setRequestHeader('Content-Type', contentType);

    xhr.upload.onprogress = (ev) => {
      if (ev.lengthComputable && ev.total > 0) {
        onProgress(Math.min(99, Math.round((ev.loaded / ev.total) * 100)));
      }
    };

    xhr.onload = () => {
      let parsed: Record<string, unknown> = {};
      try {
        parsed = xhr.responseText
          ? (JSON.parse(xhr.responseText) as Record<string, unknown>)
          : {};
      } catch {
        parsed = {};
      }
      if (xhr.status >= 200 && xhr.status < 300 && parsed.attachment) {
        onProgress(100);
        resolve(parsed.attachment as ApplicationAttachmentRef);
        return;
      }
      reject(
        new Error(
          String(
            parsed.message || `Upload failed with status ${xhr.status}.`
          )
        )
      );
    };

    xhr.onerror = () => {
      reject(new Error(`Network error while uploading ${file.name}.`));
    };

    xhr.send(file);
  });
}

export const PublicApplicationPage: React.FC<{
  embedded?: boolean;
}> = ({ embedded = false }) => {
  const workspaceRef = useRef<HTMLDivElement>(null);
  const submitLockRef = useRef(false);
  const initialDraft = useMemo(() => readInitialDraftFromBrowser(), []);

  const [departments, setDepartments] = useState<DepartmentRecord[]>([]);
  const [settings, setSettings] = useState<Record<string, unknown>>({});

  // Multi-step state: starts at Step 0 (Team Selection) unless restored from draft
  const [step, setStep] = useState<ApplicationStep>(() =>
    initialDraft?.track ? initialDraft.step : 0
  );
  const [direction, setDirection] = useState<1 | -1>(1);
  const [track, setTrack] = useState<TeamTrack | null>(
    initialDraft?.track ?? null
  );

  // Shared Step 1 profile fields
  const [applicantName, setApplicantName] = useState(
    initialDraft?.applicantName ?? ''
  );
  const [email, setEmail] = useState(initialDraft?.email ?? '');
  const [gender, setGender] = useState<'male' | 'female' | ''>(
    initialDraft?.gender ?? ''
  );
  const [birthDate, setBirthDate] = useState(initialDraft?.birthDate ?? '');
  const [gradeOrYear, setGradeOrYear] = useState(
    initialDraft?.gradeOrYear ?? ''
  );
  const [institution, setInstitution] = useState(
    initialDraft?.institution ?? ''
  );
  const [countryCode, setCountryCode] = useState(
    initialDraft?.countryCode ?? 'SA'
  );
  const [phoneLocal, setPhoneLocal] = useState(initialDraft?.phoneLocal ?? '');
  const [emergencyCountryCode, setEmergencyCountryCode] = useState(
    initialDraft?.emergencyCountryCode ?? 'SA'
  );
  const [emergencyPhoneLocal, setEmergencyPhoneLocal] = useState(
    initialDraft?.emergencyPhoneLocal ?? ''
  );
  const [emergencyRelationship, setEmergencyRelationship] = useState(
    initialDraft?.emergencyRelationship ?? ''
  );
  const [experience, setExperience] = useState(initialDraft?.experience ?? '');

  // Strictly isolated Step 2 answers per track
  const [answersByTrack, setAnswersByTrack] = useState<
    Record<TeamTrack, Record<string, string>>
  >(() => ({
    ...EMPTY_ANSWERS_BY_TRACK,
    ...(initialDraft?.answersByTrack ?? {}),
  }));

  // Step 3 supporting materials (medical kept strictly in memory for privacy)
  const [portfolioUrl, setPortfolioUrl] = useState(
    initialDraft?.portfolioUrl ?? ''
  );
  const [medHas, setMedHas] = useState(false);
  const [medDetails, setMedDetails] = useState('');
  const [attachments, setAttachments] = useState<ApplicationAttachmentRef[]>(
    initialDraft?.attachments ?? []
  );
  const [localPreviews, setLocalPreviews] = useState<Record<string, string>>(
    {}
  );
  const localPreviewsRef = useRef<Record<string, string>>({});
  localPreviewsRef.current = localPreviews;
  const [activeUploads, setActiveUploads] = useState<ActiveUploadItem[]>([]);

  // Step 5 consent (always unchecked initially) & submission status
  const [privacyAccepted, setPrivacyAccepted] = useState(false);
  const [termsAccepted, setTermsAccepted] = useState(false);
  const [honeypot, setHoneypot] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [savedAtIso, setSavedAtIso] = useState<string | null>(
    initialDraft?.savedAt ?? null
  );
  const [successReceipt, setSuccessReceipt] =
    useState<SubmissionReceipt | null>(null);

  // Revoke any object URL previews cleanly on unmount
  useEffect(() => {
    return () => {
      for (const url of Object.values(localPreviewsRef.current)) {
        URL.revokeObjectURL(url);
      }
    };
  }, []);

  const revokePreviewById = (id: string) => {
    setLocalPreviews((prev) => {
      const url = prev[id];
      if (!url) return prev;
      URL.revokeObjectURL(url);
      const { [id]: _removed, ...rest } = prev;
      return rest;
    });
  };

  const revokeAllPreviews = () => {
    setLocalPreviews((prev) => {
      for (const url of Object.values(prev)) {
        URL.revokeObjectURL(url);
      }
      return {};
    });
  };

  const scrollWorkspaceIntoView = () => {
    if (typeof window === 'undefined') return;
    if (embedded && workspaceRef.current) {
      workspaceRef.current.scrollIntoView({
        behavior: 'smooth',
        block: 'start',
      });
    } else {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  // Live registration window polling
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
        // Keep last known settings during transient connectivity issues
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

  // Reliable privacy-safe autosave (medical disclosures excluded from browser storage)
  useEffect(() => {
    if (successReceipt || typeof window === 'undefined') return;
    const sanitized = sanitizeDraftForStorage({
      step,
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
    });
    try {
      window.localStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify(sanitized));
      setSavedAtIso(sanitized.savedAt ?? new Date().toISOString());
    } catch {
      // Ignore storage quota / private-mode restrictions
    }
  }, [
    step,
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
    successReceipt,
  ]);

  const activeTrack: TeamTrack = track ?? 'media';
  const activeMeta = getTeamExperience(activeTrack);
  const trackOpen = track
    ? isTrackOpen(track, departments, settings)
    : true;
  const activeAnswers = answersByTrack[activeTrack] ?? {};

  const profileValues: Step1ProfileValues = {
    applicantName,
    email,
    gender,
    birthDate,
    gradeOrYear,
    institution,
    countryCode,
    phoneLocal,
    emergencyCountryCode,
    emergencyPhoneLocal,
    emergencyRelationship,
    experience,
  };

  const updateProfileField = <K extends keyof Step1ProfileValues>(
    key: K,
    val: Step1ProfileValues[K],
    errorKey?: string
  ) => {
    switch (key) {
      case 'applicantName':
        setApplicantName(val as string);
        break;
      case 'email':
        setEmail(val as string);
        break;
      case 'gender':
        setGender(val as 'male' | 'female' | '');
        break;
      case 'birthDate':
        setBirthDate(val as string);
        break;
      case 'gradeOrYear':
        setGradeOrYear(val as string);
        break;
      case 'institution':
        setInstitution(val as string);
        break;
      case 'countryCode':
        setCountryCode(val as string);
        break;
      case 'phoneLocal':
        setPhoneLocal(val as string);
        break;
      case 'emergencyCountryCode':
        setEmergencyCountryCode(val as string);
        break;
      case 'emergencyPhoneLocal':
        setEmergencyPhoneLocal(val as string);
        break;
      case 'emergencyRelationship':
        setEmergencyRelationship(val as string);
        break;
      case 'experience':
        setExperience(val as string);
        break;
    }

    if (errorKey && fieldErrors[errorKey]) {
      setFieldErrors((prev) => ({ ...prev, [errorKey]: '' }));
    }
  };

  const updateTrackAnswer = (qId: string, val: string) => {
    if (!track) return;
    setAnswersByTrack((prev) => ({
      ...prev,
      [track]: {
        ...(prev[track] ?? {}),
        [qId]: val,
      },
    }));
    setFieldErrors((prev) => {
      if (!prev[qId] && !prev.security_allergies_details && !prev.security_additional_info_details) {
        return prev;
      }
      const next = { ...prev };
      delete next[qId];
      if (qId === 'security_allergies_has') delete next.security_allergies_details;
      if (qId === 'security_additional_info_has') {
        delete next.security_additional_info_details;
      }
      return next;
    });
  };

  const focusFieldById = (elId?: string) => {
    if (!elId || typeof window === 'undefined') {
      scrollWorkspaceIntoView();
      return;
    }
    window.setTimeout(() => {
      const el = document.getElementById(elId);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
        el.focus({ preventScroll: true });
      } else {
        scrollWorkspaceIntoView();
      }
    }, 120);
  };

  const focusFirstError = (
    errors: Record<string, string>,
    candidates: Array<[string, string]>
  ) => {
    for (const [errKey, domId] of candidates) {
      if (errors[errKey]) {
        focusFieldById(domId);
        return;
      }
    }
    scrollWorkspaceIntoView();
  };

  const handleSelectTeam = (selected: TeamTrack) => {
    setErrorMsg('');
    setFieldErrors({});
    if (!isTrackOpen(selected, departments, settings)) {
      const closedMeta = getTeamExperience(selected);
      setErrorMsg(
        `${closedMeta.fullTitle} applications are currently closed. Please choose another open team.`
      );
      return;
    }
    setTrack(selected);
    setDirection(1);
    setStep(1);
    scrollWorkspaceIntoView();
  };

  const handleBackToTeams = () => {
    setErrorMsg('');
    setFieldErrors({});
    setDirection(-1);
    setStep(0);
    scrollWorkspaceIntoView();
  };

  const transitionToStep = (
    target: Exclude<ApplicationStep, 0>,
    focusId?: string
  ) => {
    setErrorMsg('');
    setFieldErrors({});
    setDirection(target >= step ? 1 : -1);
    setStep(target);
    if (focusId) {
      focusFieldById(focusId);
    } else {
      scrollWorkspaceIntoView();
    }
  };

  const handleContinueFromStep1 = () => {
    if (!track || !trackOpen) return;
    const errs = validateStep1Profile(track, profileValues);
    if (Object.keys(errs).length > 0) {
      setFieldErrors(errs);
      setErrorMsg(
        'Please complete all highlighted fields in Personal Information before continuing.'
      );
      focusFirstError(errs, [
        ['applicant_name', 'app-fullname'],
        ['email', 'app-email'],
        ['gender', 'app-gender-female'],
        ['birth_date', 'app-birthdate'],
        ['institution', 'app-school'],
        ['grade_or_year', 'app-grade'],
        ['phone', 'app-phone'],
        ['emergency_contact_relationship', 'app-emergency-relationship'],
        ['emergency_phone', 'app-emergency'],
        ['experience', 'app-experience'],
      ]);
      return;
    }
    transitionToStep(2);
  };

  const handleContinueFromStep2 = () => {
    if (!track || !trackOpen) return;
    const errs = validateStep2Questions(track, activeAnswers);
    if (Object.keys(errs).length > 0) {
      setFieldErrors(errs);
      setErrorMsg(
        `Please complete all required ${activeMeta.title} team questions before continuing.`
      );
      const firstErrKey = Object.keys(errs)[0];
      focusFieldById(firstErrKey ? `q-${firstErrKey}` : undefined);
      return;
    }
    transitionToStep(3);
  };

  const handleContinueFromStep3 = () => {
    if (!track || !trackOpen) return;
    if (activeUploads.length > 0) {
      setErrorMsg('Please wait for active file uploads to complete.');
      return;
    }
    const errs = validateStep3Supporting(track, portfolioUrl);
    if (Object.keys(errs).length > 0) {
      setFieldErrors(errs);
      setErrorMsg(Object.values(errs).join(' '));
      focusFieldById('app-portfolio');
      return;
    }
    transitionToStep(4);
  };

  const handleContinueFromStep4 = () => {
    if (!track || !trackOpen) return;
    const errs1 = validateStep1Profile(track, profileValues);
    if (Object.keys(errs1).length > 0) {
      setFieldErrors(errs1);
      setErrorMsg('Please fix highlighted profile items before proceeding.');
      return;
    }
    const errs2 = validateStep2Questions(track, activeAnswers);
    if (Object.keys(errs2).length > 0) {
      setFieldErrors(errs2);
      setErrorMsg('Please complete all required team questions before proceeding.');
      return;
    }
    const errs3 = validateStep3Supporting(track, portfolioUrl);
    if (Object.keys(errs3).length > 0) {
      setFieldErrors(errs3);
      setErrorMsg(Object.values(errs3).join(' '));
      return;
    }
    transitionToStep(5);
  };

  const handleStepperSelect = (target: Exclude<ApplicationStep, 0>) => {
    if (!track) return;
    if (target < step) {
      transitionToStep(target);
      return;
    }
    if (target === step) return;

    // Enforce forward validation chain cleanly
    const errs1 = validateStep1Profile(track, profileValues);
    if (Object.keys(errs1).length > 0) {
      setFieldErrors(errs1);
      setErrorMsg('Complete Personal Information before advancing.');
      setDirection(-1);
      setStep(1);
      return;
    }
    if (target >= 3) {
      const errs2 = validateStep2Questions(track, activeAnswers);
      if (Object.keys(errs2).length > 0) {
        setFieldErrors(errs2);
        setErrorMsg(`Complete ${activeMeta.title} Questions before advancing.`);
        setDirection(step < 2 ? 1 : -1);
        setStep(2);
        return;
      }
    }
    if (target >= 4) {
      const errs3 = validateStep3Supporting(track, portfolioUrl);
      if (Object.keys(errs3).length > 0) {
        setFieldErrors(errs3);
        setErrorMsg(Object.values(errs3).join(' '));
        setDirection(step < 3 ? 1 : -1);
        setStep(3);
        return;
      }
    }
    transitionToStep(target);
  };

  const uploadSingleFile = async (
    file: File,
    replaceTargetId?: string
  ): Promise<void> => {
    if (!track) return;
    const ext = file.name.split('.').pop()?.toLowerCase() ?? '';
    const mime = (file.type || '').toLowerCase();

    if (!ALLOWED_EXTENSIONS.has(ext) && !ALLOWED_MIME.has(mime)) {
      setErrorMsg(
        `File "${file.name}" is not supported. Please attach PDF, JPG, JPEG, or PNG files only.`
      );
      return;
    }
    if (file.size <= 0 || file.size > MAX_CLIENT_FILE_BYTES) {
      setErrorMsg(`File "${file.name}" must be under 15 MB.`);
      return;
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

    const tempId = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    setActiveUploads((prev) => [
      ...prev,
      {
        tempId,
        fileName: file.name,
        sizeBytes: file.size,
        progress: 5,
      },
    ]);

    try {
      const init = await apiRequest<{ uploadUrl: string }>(
        '/api/public/files/init-upload',
        {
          method: 'POST',
          body: {
            application_type: track,
            file_name: file.name,
            mime_type: resolvedMime,
            size_bytes: file.size,
          },
          skipAuth: true,
        }
      );

      const attachment = await uploadFileViaXhr(
        init.uploadUrl,
        file,
        resolvedMime,
        (pct) => {
          setActiveUploads((prev) =>
            prev.map((u) => (u.tempId === tempId ? { ...u, progress: pct } : u))
          );
        }
      );

      if (resolvedMime.startsWith('image/')) {
        const previewUrl = URL.createObjectURL(file);
        setLocalPreviews((prev) => ({
          ...prev,
          [attachment.id]: previewUrl,
        }));
      }

      if (replaceTargetId) {
        revokePreviewById(replaceTargetId);
        setAttachments((prev) =>
          prev.map((a) => (a.id === replaceTargetId ? attachment : a))
        );
      } else {
        setAttachments((prev) => [...prev, attachment]);
      }
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : `Upload failed for ${file.name}.`
      );
    } finally {
      setActiveUploads((prev) => prev.filter((u) => u.tempId !== tempId));
    }
  };

  const handleFilesSelected = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    setErrorMsg('');
    for (const file of Array.from(fileList)) {
      await uploadSingleFile(file);
    }
  };

  const handleReplaceAttachment = async (
    targetId: string,
    fileList: FileList | null
  ) => {
    if (!fileList || fileList.length === 0) return;
    setErrorMsg('');
    await uploadSingleFile(fileList[0], targetId);
  };

  const handleRemoveAttachment = (id: string) => {
    revokePreviewById(id);
    setAttachments((prev) => prev.filter((a) => a.id !== id));
  };

  const clearSavedDraft = () => {
    if (typeof window !== 'undefined') {
      window.localStorage.removeItem(DRAFT_STORAGE_KEY);
      window.localStorage.removeItem(LEGACY_DRAFT_STORAGE_KEY);
    }
    revokeAllPreviews();
    setStep(0);
    setDirection(-1);
    setTrack(null);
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
    setSavedAtIso(null);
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

  const submitFinalApplication = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitLockRef.current || submitting || !track) return;

    setErrorMsg('');
    if (!isTrackOpen(track, departments, settings)) {
      setErrorMsg(
        `${activeMeta.fullTitle} applications are currently closed. Please return to Step 0 to select an open team.`
      );
      return;
    }

    const sanitizedAnswers = buildSanitizedAnswersForTrack();
    const portfolioTrimmed = portfolioUrl.trim();
    const sendPortfolio =
      (track === 'press' || track === 'media') && portfolioTrimmed
        ? portfolioTrimmed
        : undefined;

    const phoneNorm = parseAndNormalizePhone(phoneLocal, countryCode || 'SA');
    const emergencyNorm = parseAndNormalizePhone(
      emergencyPhoneLocal,
      emergencyCountryCode || 'SA'
    );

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
      birth_date: track === 'security' ? undefined : birthDate,
      experience,
      portfolio_url: sendPortfolio,
      answers: sanitizedAnswers,
      privacy_policy_accepted: privacyAccepted,
      terms_accepted: termsAccepted,
    });

    if (!check.valid) {
      setFieldErrors(check.errors);
      setErrorMsg(Object.values(check.errors).join(' '));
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
        setDirection(-1);
        setStep(1);
      } else if (check.errors.portfolio_url) {
        setDirection(-1);
        setStep(3);
      }
      scrollWorkspaceIntoView();
      return;
    }

    const secAllergiesYes =
      track === 'security' &&
      parseYesNo(sanitizedAnswers.security_allergies_has) === 'Yes';
    const secAllergiesDetail = secAllergiesYes
      ? String(sanitizedAnswers.security_allergies_details ?? '').trim()
      : '';

    submitLockRef.current = true;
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
            phone: phoneNorm.valid ? phoneNorm.e164 : phoneLocal.trim(),
            phone_country: countryCode,
            emergency_phone: emergencyNorm.valid
              ? emergencyNorm.e164
              : emergencyPhoneLocal.trim(),
            emergency_phone_country: emergencyCountryCode,
            emergency_contact_relationship: emergencyRelationship,
            institution: institution.trim(),
            grade_or_year: gradeOrYear,
            birth_date: track === 'security' ? undefined : birthDate,
            age:
              track === 'security'
                ? undefined
                : computeAgeFromBirthDate(birthDate) ?? 17,
            position: 'Team Member',
            experience: experience.trim(),
            portfolio_url: sendPortfolio,
            answers: {
              ...sanitizedAnswers,
              country_code: countryCode,
              emergency_country_code: emergencyCountryCode,
            },
            attachments,
            medical_has_conditions:
              track === 'media'
                ? Boolean(sanitizedAnswers.media_medical_concerns?.trim()) &&
                  !isNAValue(sanitizedAnswers.media_medical_concerns)
                : track === 'security'
                  ? secAllergiesYes
                  : medHas,
            medical_details:
              track === 'media'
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
        window.localStorage.removeItem(DRAFT_STORAGE_KEY);
        window.localStorage.removeItem(LEGACY_DRAFT_STORAGE_KEY);
      }
      revokeAllPreviews();

      setSuccessReceipt({
        code: res.application_code,
        teamTitle: activeMeta.title,
        division: gender || 'Not specified',
        applicantName: applicantName.trim(),
        email: email.trim().toLowerCase(),
        submittedAt: new Date().toLocaleString(),
      });
      scrollWorkspaceIntoView();
    } catch (err: unknown) {
      const details = (
        err as { details?: { errors?: Record<string, string> } }
      )?.details;
      if (details?.errors) {
        setFieldErrors(details.errors);
        setErrorMsg(Object.values(details.errors).join(' '));
      } else {
        setErrorMsg(
          err instanceof Error ? err.message : 'Submission failed.'
        );
      }
      scrollWorkspaceIntoView();
    } finally {
      submitLockRef.current = false;
      setSubmitting(false);
    }
  };

  // Compute completion flags for stepper checkmarks
  const step1Done =
    track !== null &&
    Object.keys(validateStep1Profile(track, profileValues)).length === 0;
  const step2Done =
    track !== null &&
    Object.keys(validateStep2Questions(track, activeAnswers)).length === 0;
  const step3Done =
    track !== null &&
    step >= 4 &&
    Object.keys(validateStep3Supporting(track, portfolioUrl)).length === 0;
  const step4Done = step >= 5 && step1Done && step2Done && step3Done;
  const step5Done = Boolean(successReceipt);

  const completedSteps: Record<Exclude<ApplicationStep, 0>, boolean> = {
    1: step1Done,
    2: step2Done,
    3: step3Done,
    4: step4Done,
    5: step5Done,
  };

  const savedLabel = formatSavedTimeLabel(savedAtIso);
  const consentError =
    fieldErrors.privacy_policy_accepted || fieldErrors.terms_accepted;

  return (
    <MotionConfig reducedMotion="user">
      <div
        ref={workspaceRef}
        className={
          embedded
            ? 'scroll-mt-24 overflow-x-hidden text-[#E8E1D2]'
            : 'relative min-h-screen overflow-x-hidden bg-[radial-gradient(ellipse_75%_45%_at_50%_0%,rgba(131,181,237,0.12),transparent_65%)] bg-[#030914] px-4 py-8 text-[#E8E1D2] sm:px-6 md:px-10 md:py-12'
        }
      >
        {!embedded && (
          <GoldParticlesCanvas count={20} className="z-0 opacity-70" />
        )}

        <div
          className={
            embedded ? 'relative z-10' : 'relative z-10 mx-auto max-w-5xl'
          }
        >
          {/* Standalone Route Header */}
          {!embedded && (
            <header className="mb-8 flex flex-wrap items-end justify-between gap-4 border-b border-[#B89A62]/30 pb-6">
              <div>
                <button
                  type="button"
                  onClick={() => navigate('/')}
                  className="inline-flex min-h-[40px] items-center gap-2 font-sans text-xs font-medium tracking-[0.12em] text-[#83B5ED] uppercase transition-colors hover:text-[#D5BD8B]"
                >
                  <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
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
                  LIS MUN Organizing Team Applications
                </h1>
                <p className="mt-1.5 max-w-2xl font-sans text-sm text-[#E8E1D2]/75">
                  Select your organizing team to enter a dedicated step-by-step
                  application journey.
                </p>
              </div>
              <div className="flex items-center gap-3">
                {!successReceipt && track && (
                  <button
                    type="button"
                    onClick={clearSavedDraft}
                    className="inline-flex min-h-[44px] items-center gap-1.5 border border-[#B89A62]/30 bg-[#071426] px-4 py-2 font-sans text-xs font-medium text-[#E8E1D2]/80 transition-colors hover:border-[#D5BD8B] hover:text-[#E8E1D2]"
                  >
                    <RotateCcw className="h-3.5 w-3.5 text-[#D5BD8B]" aria-hidden="true" />
                    <span>Reset Application</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => navigate('/staff-login')}
                  className="min-h-[44px] border border-[#B89A62]/35 bg-[#071426] px-4 py-2 font-sans text-xs font-semibold tracking-[0.08em] text-[#83B5ED] uppercase transition-colors hover:border-[#D5BD8B] hover:text-[#D5BD8B]"
                >
                  Staff Portal
                </button>
              </div>
            </header>
          )}

          {successReceipt ? (
            <ApplicationConfirmationStage
              receipt={successReceipt}
              embedded={embedded}
              onStartAnother={() => {
                setSuccessReceipt(null);
                clearSavedDraft();
              }}
              onReturnHome={() =>
                embedded
                  ? window.scrollTo({ top: 0, behavior: 'smooth' })
                  : navigate('/')
              }
            />
          ) : step === 0 || !track ? (
            <div className="space-y-6">
              {errorMsg && (
                <div
                  role="alert"
                  className="flex items-start gap-2.5 border border-[#EF4444]/60 bg-[#250D12] p-4 text-xs text-[#FCA5A5]"
                >
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{errorMsg}</span>
                </div>
              )}

              <TeamSelectorStage
                departments={departments}
                settings={settings}
                activeTrack={track}
                answersByTrack={answersByTrack}
                onSelectTeam={handleSelectTeam}
              />
            </div>
          ) : (
            <div className="space-y-6">
              <ApplicationProgressHeader
                meta={activeMeta}
                step={step as Exclude<ApplicationStep, 0>}
                trackOpen={trackOpen}
                savedLabel={savedLabel}
                completedSteps={completedSteps}
                onChangeTeam={handleBackToTeams}
                onSelectStep={handleStepperSelect}
                onResetDraft={clearSavedDraft}
              />

              {!trackOpen && (
                <div
                  role="alert"
                  className="flex flex-col justify-between gap-4 border border-[#EF4444]/55 bg-[#250D12] p-5 text-xs text-[#FCA5A5] sm:flex-row sm:items-center"
                >
                  <div>
                    <p className="font-display text-xl text-[#FCA5A5]">
                      {activeMeta.fullTitle} Applications Currently Closed
                    </p>
                    <p className="mt-1 text-[#E8E1D2]/80">
                      This department is paused by the Secretariat. Your draft is
                      preserved, and you can switch to another open team.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleBackToTeams}
                    className="atlas-tactile inline-flex min-h-[44px] shrink-0 items-center gap-2 border border-[#FCA5A5]/50 bg-[#040D1B] px-4 py-2 font-mono text-[11px] text-[#FCA5A5] uppercase hover:text-white"
                  >
                    <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Select Open Team</span>
                  </button>
                </div>
              )}

              <div className="atlas-luxury-card p-5 sm:p-8">
                {errorMsg && (
                  <div
                    role="alert"
                    className="mb-6 flex items-start gap-2.5 border border-[#EF4444]/60 bg-[#250D12] p-3.5 text-xs text-[#FCA5A5]"
                  >
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>{errorMsg}</span>
                  </div>
                )}

                <form onSubmit={submitFinalApplication} noValidate>
                  {/* Honeypot field */}
                  <input
                    type="text"
                    name="website"
                    value={honeypot}
                    onChange={(e) => setHoneypot(e.target.value)}
                    tabIndex={-1}
                    autoComplete="off"
                    className="hidden"
                  />

                  <AnimatePresence mode="wait" custom={direction}>
                    <motion.div
                      key={`${track}-step-${step}`}
                      initial={{ opacity: 0, x: direction * 20 }}
                      animate={{ opacity: 1, x: 0 }}
                      exit={{ opacity: 0, x: direction * -16 }}
                      transition={{
                        duration: 0.26,
                        ease: [0.22, 1, 0.36, 1],
                      }}
                    >
                      {step === 1 && (
                        <PersonalInfoStage
                          track={track}
                          trackTitle={activeMeta.title}
                          trackOpen={trackOpen}
                          values={profileValues}
                          fieldErrors={fieldErrors}
                          onChange={updateProfileField}
                          onBackToTeams={handleBackToTeams}
                          onContinue={handleContinueFromStep1}
                        />
                      )}

                      {step === 2 && (
                        <TeamQuestionsStage
                          track={track}
                          trackTitle={activeMeta.title}
                          trackOpen={trackOpen}
                          answers={activeAnswers}
                          fieldErrors={fieldErrors}
                          onUpdateAnswer={updateTrackAnswer}
                          onBack={() => transitionToStep(1)}
                          onContinue={handleContinueFromStep2}
                        />
                      )}

                      {step === 3 && (
                        <SupportingInfoStage
                          track={track}
                          trackTitle={activeMeta.title}
                          trackOpen={trackOpen}
                          portfolioUrl={portfolioUrl}
                          medHas={medHas}
                          medDetails={medDetails}
                          attachments={attachments}
                          localPreviews={localPreviews}
                          activeUploads={activeUploads}
                          fieldErrors={fieldErrors}
                          onPortfolioChange={(val) => {
                            setPortfolioUrl(val);
                            if (fieldErrors.portfolio_url) {
                              setFieldErrors((p) => ({
                                ...p,
                                portfolio_url: '',
                              }));
                            }
                          }}
                          onMedHasChange={setMedHas}
                          onMedDetailsChange={setMedDetails}
                          onFilesSelected={(files) =>
                            void handleFilesSelected(files)
                          }
                          onReplaceAttachment={(targetId, files) =>
                            void handleReplaceAttachment(targetId, files)
                          }
                          onRemoveAttachment={handleRemoveAttachment}
                          onBack={() => transitionToStep(2)}
                          onContinue={handleContinueFromStep3}
                        />
                      )}

                      {step === 4 && (
                        <ApplicationReviewStage
                          track={track}
                          trackTitle={activeMeta.title}
                          trackOpen={trackOpen}
                          profile={profileValues}
                          answers={activeAnswers}
                          portfolioUrl={portfolioUrl}
                          medHas={medHas}
                          medDetails={medDetails}
                          attachments={attachments}
                          onEdit={(targetStep, focusId) =>
                            transitionToStep(targetStep, focusId)
                          }
                          onBack={() => transitionToStep(3)}
                          onContinue={handleContinueFromStep4}
                        />
                      )}

                      {step === 5 && (
                        <ConsentAndSubmitStage
                          trackTitle={activeMeta.title}
                          trackOpen={trackOpen}
                          applicantName={applicantName}
                          email={email}
                          questionCount={activeMeta.questionCount}
                          attachmentCount={attachments.length}
                          privacyAccepted={privacyAccepted}
                          termsAccepted={termsAccepted}
                          submitting={submitting}
                          consentError={consentError}
                          onPrivacyChange={(checked) => {
                            setPrivacyAccepted(checked);
                            if (fieldErrors.privacy_policy_accepted) {
                              setFieldErrors((p) => ({
                                ...p,
                                privacy_policy_accepted: '',
                              }));
                            }
                          }}
                          onTermsChange={(checked) => {
                            setTermsAccepted(checked);
                            if (fieldErrors.terms_accepted) {
                              setFieldErrors((p) => ({
                                ...p,
                                terms_accepted: '',
                              }));
                            }
                          }}
                          onBack={() => transitionToStep(4)}
                        />
                      )}
                    </motion.div>
                  </AnimatePresence>
                </form>
              </div>
            </div>
          )}
        </div>
      </div>
    </MotionConfig>
  );
};
