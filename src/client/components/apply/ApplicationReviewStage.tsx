import React, { useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Check,
  Eye,
  EyeOff,
  FileText,
  Pencil,
} from 'lucide-react';
import {
  computeAgeFromBirthDate,
  isNAValue,
  parseAndNormalizePhone,
} from '../../../shared/intake';
import type { ApplicationAttachmentRef } from '../../../shared/types';
import {
  formatBytes,
  getTrackQuestions,
  validateStep1Profile,
  validateStep2Questions,
  validateStep3Supporting,
  type ApplicationStep,
  type Step1ProfileValues,
  type TeamTrack,
} from './trackCatalog';

interface ApplicationReviewStageProps {
  track: TeamTrack;
  trackTitle: string;
  trackOpen: boolean;
  profile: Step1ProfileValues;
  answers: Record<string, string>;
  portfolioUrl: string;
  medHas: boolean;
  medDetails: string;
  attachments: ApplicationAttachmentRef[];
  onEdit: (targetStep: Exclude<ApplicationStep, 0>, focusId?: string) => void;
  onBack: () => void;
  onContinue: () => void;
}

export const ApplicationReviewStage: React.FC<ApplicationReviewStageProps> = ({
  track,
  trackTitle,
  trackOpen,
  profile,
  answers,
  portfolioUrl,
  medHas,
  medDetails,
  attachments,
  onEdit,
  onBack,
  onContinue,
}) => {
  const [revealMedical, setRevealMedical] = useState(false);

  const step1Errors = validateStep1Profile(track, profile);
  const step2Errors = validateStep2Questions(track, answers);
  const step3Errors = validateStep3Supporting(track, portfolioUrl);

  const personalInvalid = Boolean(
    step1Errors.applicant_name ||
      step1Errors.email ||
      step1Errors.gender ||
      step1Errors.birth_date
  );
  const educationInvalid = Boolean(
    step1Errors.institution || step1Errors.grade_or_year
  );
  const contactInvalid = Boolean(step1Errors.phone);
  const emergencyInvalid = Boolean(
    step1Errors.emergency_contact_relationship || step1Errors.emergency_phone
  );
  const experienceInvalid = Boolean(step1Errors.experience);
  const answersInvalid = Object.keys(step2Errors).length > 0;
  const supportingInvalid = Object.keys(step3Errors).length > 0;

  const hasAnyInvalid =
    personalInvalid ||
    educationInvalid ||
    contactInvalid ||
    emergencyInvalid ||
    experienceInvalid ||
    answersInvalid ||
    supportingInvalid;

  const phoneNorm = parseAndNormalizePhone(
    profile.phoneLocal,
    profile.countryCode || 'SA'
  );
  const emergencyPhoneNorm = parseAndNormalizePhone(
    profile.emergencyPhoneLocal,
    profile.emergencyCountryCode || 'SA'
  );
  const computedAge = computeAgeFromBirthDate(profile.birthDate);
  const questions = getTrackQuestions(track);

  const renderSectionHeader = (
    title: string,
    invalid: boolean,
    targetStep: Exclude<ApplicationStep, 0>,
    focusId?: string
  ) => (
    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#263D59]/60 pb-3">
      <div className="flex items-center gap-2.5">
        <span
          className={`inline-flex h-5 w-5 items-center justify-center border ${
            invalid
              ? 'border-[#EF4444]/60 bg-[#250D12] text-[#FCA5A5]'
              : 'border-[#86EFAC]/45 bg-[#071F17] text-[#86EFAC]'
          }`}
        >
          {invalid ? (
            <AlertCircle className="h-3.5 w-3.5" aria-hidden="true" />
          ) : (
            <Check className="h-3.5 w-3.5" aria-hidden="true" />
          )}
        </span>
        <h4 className="font-mono text-[11px] tracking-[0.16em] text-[#D5BD8B] uppercase">
          {title}
        </h4>
      </div>

      <button
        type="button"
        onClick={() => onEdit(targetStep, focusId)}
        className="atlas-tactile inline-flex min-h-[38px] items-center gap-1.5 border border-[#B89A62]/30 bg-[#071426] px-3 py-1.5 font-mono text-[10.5px] tracking-[0.12em] text-[#83B5ED] uppercase transition-colors hover:border-[#D5BD8B] hover:text-[#F0DFB8]"
      >
        <Pencil className="h-3 w-3" aria-hidden="true" />
        <span>Edit</span>
      </button>
    </div>
  );

  return (
    <div className="space-y-6">
      {/* Stage Header */}
      <div className="flex flex-wrap items-end justify-between gap-3 border-b border-[#B89A62]/20 pb-4">
        <div>
          <p className="font-mono text-[10.5px] tracking-[0.18em] text-[#83B5ED] uppercase">
            Step 4 of 5 · Dossier Review
          </p>
          <h3 className="mt-1 font-display text-2xl font-medium text-[#E8E1D2] sm:text-3xl">
            Review Your {trackTitle} Application
          </h3>
          <p className="mt-1 font-sans text-xs text-[#E8E1D2]/68">
            Verify every section before proceeding to final consent and
            submission. Use Edit on any card to return directly to that section.
          </p>
        </div>

        <span
          className={`border px-3 py-1 font-mono text-[10.5px] tracking-[0.12em] uppercase ${
            hasAnyInvalid
              ? 'border-[#FCD34D]/45 bg-[#1B1406] text-[#FCD34D]'
              : 'border-[#86EFAC]/40 bg-[#071F17]/80 text-[#86EFAC]'
          }`}
        >
          {hasAnyInvalid ? 'Action Needed' : 'Ready for Submission'}
        </span>
      </div>

      {hasAnyInvalid && (
        <div
          role="alert"
          className="flex items-start gap-2.5 border border-[#FCD34D]/50 bg-[#1B1406] p-4 text-xs text-[#FCD34D]"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>
            One or more sections have incomplete or invalid items highlighted
            below. Use the Edit button on any flagged card to update it.
          </span>
        </div>
      )}

      {/* 1. Personal Information & 2. Education */}
      <div className="grid gap-5 lg:grid-cols-2">
        <section className="border border-[#B89A62]/25 bg-[#040D1B]/80 p-5">
          {renderSectionHeader(
            'Personal Information',
            personalInvalid,
            1,
            'app-fullname'
          )}
          <dl className="mt-4 grid gap-3 text-xs sm:grid-cols-2">
            <div>
              <dt className="text-[#E8E1D2]/55">Full Name</dt>
              <dd className="mt-0.5 font-medium text-[#E8E1D2]">
                {profile.applicantName.trim() || (
                  <span className="text-[#FCA5A5]">Missing</span>
                )}
              </dd>
            </div>
            <div>
              <dt className="text-[#E8E1D2]/55">Email Address</dt>
              <dd className="mt-0.5 break-all font-medium text-[#E8E1D2]">
                {profile.email.trim() || (
                  <span className="text-[#FCA5A5]">Missing</span>
                )}
              </dd>
            </div>
            <div>
              <dt className="text-[#E8E1D2]/55">Division / Gender</dt>
              <dd className="mt-0.5 font-medium capitalize text-[#E8E1D2]">
                {profile.gender || (
                  <span className="text-[#FCA5A5]">Not selected</span>
                )}
              </dd>
            </div>
            {track !== 'security' && (
              <div>
                <dt className="text-[#E8E1D2]/55">Birth Date</dt>
                <dd className="mt-0.5 font-mono tabular-nums text-[#E8E1D2]">
                  {profile.birthDate
                    ? `${profile.birthDate}${computedAge !== null ? ` (Age ${computedAge})` : ''}`
                    : <span className="text-[#FCA5A5]">Missing</span>}
                </dd>
              </div>
            )}
          </dl>
        </section>

        <section className="border border-[#B89A62]/25 bg-[#040D1B]/80 p-5">
          {renderSectionHeader('Education', educationInvalid, 1, 'app-school')}
          <dl className="mt-4 grid gap-3 text-xs">
            <div>
              <dt className="text-[#E8E1D2]/55">School / Institution</dt>
              <dd className="mt-0.5 font-medium text-[#E8E1D2]">
                {profile.institution.trim() || (
                  <span className="text-[#FCA5A5]">Missing</span>
                )}
              </dd>
            </div>
            <div>
              <dt className="text-[#E8E1D2]/55">Grade / Educational Year</dt>
              <dd className="mt-0.5 font-medium text-[#E8E1D2]">
                {profile.gradeOrYear || (
                  <span className="text-[#FCA5A5]">Not selected</span>
                )}
              </dd>
            </div>
          </dl>
        </section>
      </div>

      {/* 3. Contact Information & 4. Emergency Contact */}
      <div className="grid gap-5 lg:grid-cols-2">
        <section className="border border-[#B89A62]/25 bg-[#040D1B]/80 p-5">
          {renderSectionHeader(
            'Contact Information',
            contactInvalid,
            1,
            'app-phone'
          )}
          <dl className="mt-4 grid gap-3 text-xs">
            <div>
              <dt className="text-[#E8E1D2]/55">Phone Number</dt>
              <dd className="mt-0.5 font-mono tabular-nums text-[#E8E1D2]">
                {phoneNorm.valid
                  ? phoneNorm.e164
                  : profile.phoneLocal.trim() || (
                      <span className="text-[#FCA5A5]">Missing</span>
                    )}
              </dd>
              {step1Errors.phone && (
                <p className="mt-1 text-xs text-[#FCA5A5]">
                  {step1Errors.phone}
                </p>
              )}
            </div>
          </dl>
        </section>

        <section className="border border-[#B89A62]/25 bg-[#040D1B]/80 p-5">
          {renderSectionHeader(
            'Emergency Contact',
            emergencyInvalid,
            1,
            'app-emergency-relationship'
          )}
          <dl className="mt-4 grid gap-3 text-xs sm:grid-cols-2">
            <div>
              <dt className="text-[#E8E1D2]/55">Relationship</dt>
              <dd className="mt-0.5 font-medium text-[#E8E1D2]">
                {profile.emergencyRelationship || (
                  <span className="text-[#FCA5A5]">Not selected</span>
                )}
              </dd>
            </div>
            <div>
              <dt className="text-[#E8E1D2]/55">Emergency Phone</dt>
              <dd className="mt-0.5 font-mono tabular-nums text-[#E8E1D2]">
                {emergencyPhoneNorm.valid
                  ? emergencyPhoneNorm.e164
                  : profile.emergencyPhoneLocal.trim() || (
                      <span className="text-[#FCA5A5]">Missing</span>
                    )}
              </dd>
            </div>
          </dl>
        </section>
      </div>

      {/* 5. Experience */}
      <section className="border border-[#B89A62]/25 bg-[#040D1B]/80 p-5">
        {renderSectionHeader('Experience', experienceInvalid, 1, 'app-experience')}
        <p className="mt-3.5 whitespace-pre-wrap text-xs leading-relaxed text-[#E8E1D2]/88">
          {profile.experience.trim() || (
            <span className="text-[#FCA5A5]">No experience listed yet.</span>
          )}
        </p>
      </section>

      {/* 6. Team-Specific Answers */}
      <section className="border border-[#B89A62]/25 bg-[#040D1B]/80 p-5">
        {renderSectionHeader(
          `${trackTitle} Application Answers`,
          answersInvalid,
          2
        )}

        <div className="mt-4 divide-y divide-[#263D59]/50">
          {questions.map((q, idx) => {
            const qNum = q.number ?? 11 + idx;
            const rawVal = String(answers[q.id] ?? '').trim();
            const qError = step2Errors[q.id];
            const isMedicalHidden = Boolean(q.confidentialMedical) && !revealMedical;

            return (
              <div key={q.id} className="py-3.5 first:pt-1 last:pb-1">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <p className="font-sans text-xs font-medium text-[#E8E1D2]/85">
                    <span className="mr-2 font-mono tabular-nums text-[#D5BD8B]">
                      {track === 'security'
                        ? `Q${qNum}`
                        : `Q${String(qNum).padStart(2, '0')}`}
                    </span>
                    {q.label}
                  </p>
                  {q.confidentialMedical && rawVal && (
                    <button
                      type="button"
                      onClick={() => setRevealMedical((v) => !v)}
                      className="inline-flex min-h-[32px] items-center gap-1 font-mono text-[10px] text-[#83B5ED] uppercase hover:text-[#D5BD8B]"
                    >
                      {revealMedical ? (
                        <>
                          <EyeOff className="h-3 w-3" aria-hidden="true" />
                          <span>Hide Medical Note</span>
                        </>
                      ) : (
                        <>
                          <Eye className="h-3 w-3" aria-hidden="true" />
                          <span>Show Medical Note</span>
                        </>
                      )}
                    </button>
                  )}
                </div>

                {rawVal ? (
                  <p className="mt-1.5 whitespace-pre-wrap text-xs leading-relaxed text-[#F0DFB8]/90">
                    {isMedicalHidden
                      ? isNAValue(rawVal)
                        ? 'N/A (Confidential)'
                        : 'Provided · Masked for privacy (click Show Medical Note to verify)'
                      : rawVal}
                  </p>
                ) : (
                  <p className="mt-1.5 text-xs text-[#FCA5A5]">
                    Not answered yet
                  </p>
                )}

                {qError && (
                  <p className="mt-1 text-xs text-[#FCA5A5]">{qError}</p>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* 7. Supporting Documents & Disclosures */}
      <section className="border border-[#B89A62]/25 bg-[#040D1B]/80 p-5">
        {renderSectionHeader(
          'Supporting Information & Documents',
          supportingInvalid,
          3
        )}

        <dl className="mt-4 grid gap-4 text-xs sm:grid-cols-2">
          {(track === 'press' || track === 'media') && (
            <div>
              <dt className="text-[#E8E1D2]/55">Portfolio URL</dt>
              <dd className="mt-0.5 break-all font-mono text-[#E8E1D2]">
                {portfolioUrl.trim() || 'Not provided (Optional)'}
              </dd>
              {step3Errors.portfolio_url && (
                <p className="mt-1 text-xs text-[#FCA5A5]">
                  {step3Errors.portfolio_url}
                </p>
              )}
            </div>
          )}

          {track !== 'media' && track !== 'security' && (
            <div>
              <dt className="text-[#E8E1D2]/55">
                Confidential Medical Disclosure
              </dt>
              <dd className="mt-0.5 font-medium text-[#E8E1D2]">
                {medHas
                  ? medDetails.trim()
                    ? 'Provided (Admin-Only · Masked)'
                    : 'Flagged without details'
                  : 'None disclosed'}
              </dd>
            </div>
          )}

          <div className="sm:col-span-2">
            <dt className="text-[#E8E1D2]/55">Attached Documents</dt>
            <dd className="mt-1.5">
              {attachments.length === 0 ? (
                <span className="text-[#E8E1D2]/65">
                  No files attached (Optional)
                </span>
              ) : (
                <ul className="space-y-1.5">
                  {attachments.map((att) => (
                    <li
                      key={att.id}
                      className="flex items-center justify-between gap-3 border border-[#263D59]/60 bg-[#030914] px-3 py-2"
                    >
                      <span className="flex min-w-0 items-center gap-2 text-[#E8E1D2]">
                        <FileText
                          className="h-3.5 w-3.5 shrink-0 text-[#D5BD8B]"
                          aria-hidden="true"
                        />
                        <span className="truncate">{att.file_name}</span>
                      </span>
                      <span className="font-mono text-[10.5px] tabular-nums text-[#83B5ED]">
                        {formatBytes(att.size_bytes)}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </dd>
          </div>
        </dl>
      </section>

      {/* Bottom Step Navigation */}
      <div className="sticky bottom-0 z-20 -mx-1 flex flex-wrap items-center justify-between gap-3 border-t border-[#B89A62]/25 bg-[#050E1C]/95 px-1 pt-4 pb-2 backdrop-blur-sm sm:static sm:mx-0 sm:bg-transparent sm:px-0 sm:pt-5 sm:pb-0 sm:backdrop-blur-none safe-pb">
        <button
          type="button"
          onClick={onBack}
          className="atlas-tactile inline-flex min-h-[44px] items-center gap-2 border border-[#B89A62]/30 bg-[#040D1B] px-4 py-2.5 font-sans text-xs font-semibold tracking-[0.08em] text-[#E8E1D2]/85 uppercase hover:border-[#83B5ED]/60 hover:text-white"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Supporting Info</span>
        </button>

        <button
          type="button"
          disabled={!trackOpen || hasAnyInvalid}
          onClick={onContinue}
          className="atlas-btn-gold inline-flex min-h-[44px] flex-1 items-center justify-center gap-2.5 bg-[#0D1E36] px-6 py-3 font-sans text-xs font-semibold tracking-[0.1em] text-[#F0DFB8] uppercase disabled:cursor-not-allowed disabled:opacity-40 sm:flex-initial"
        >
          <span>Proceed to Final Consent</span>
          <ArrowRight className="atlas-btn-arrow h-4 w-4 text-[#D5BD8B]" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
};
