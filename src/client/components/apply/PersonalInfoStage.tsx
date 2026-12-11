import React from 'react';
import { motion } from 'motion/react';
import { ArrowLeft, ArrowRight, Check } from 'lucide-react';
import { CountryPhoneField } from '../CountryPhoneField';
import {
  EMERGENCY_RELATIONSHIP_OPTIONS,
  GRADE_OPTIONS,
  computeAgeFromBirthDate,
} from '../../../shared/intake';
import {
  getProfileChecksSummary,
  type Step1ProfileValues,
  type TeamTrack,
} from './trackCatalog';

interface PersonalInfoStageProps {
  track: TeamTrack;
  trackTitle: string;
  trackOpen: boolean;
  values: Step1ProfileValues;
  fieldErrors: Record<string, string>;
  onChange: <K extends keyof Step1ProfileValues>(
    key: K,
    val: Step1ProfileValues[K],
    errorKey?: string
  ) => void;
  onBackToTeams: () => void;
  onContinue: () => void;
}

const INPUT_CLS =
  'mt-1.5 w-full min-h-[44px] border border-[#B89A62]/30 bg-[#030914] px-3.5 py-2.5 text-sm text-[#E8E1D2] placeholder-[#E8E1D2]/35 transition-colors duration-150 focus:border-[#D5BD8B] focus:outline-none focus:ring-1 focus:ring-[#83B5ED]/35';

export const PersonalInfoStage: React.FC<PersonalInfoStageProps> = ({
  track,
  trackTitle,
  trackOpen,
  values,
  fieldErrors,
  onChange,
  onBackToTeams,
  onContinue,
}) => {
  const todayIso = React.useMemo(() => new Date().toISOString().slice(0, 10), []);
  const computedAge = computeAgeFromBirthDate(values.birthDate);
  const summary = getProfileChecksSummary(track, values);

  return (
    <div className="space-y-6">
      {/* Stage Header */}
      <div className="flex flex-wrap items-end justify-between gap-3 border-b border-[#B89A62]/20 pb-4">
        <div>
          <p className="font-mono text-[10.5px] tracking-[0.18em] text-[#83B5ED] uppercase">
            Step 1 of 5 · Personal Information
          </p>
          <h3 className="mt-1 font-display text-2xl font-medium text-[#E8E1D2] sm:text-3xl">
            Applicant Profile &amp; Contact Details
          </h3>
        </div>

        <span
          className={`font-mono text-[11px] tabular-nums ${
            summary.done === summary.total ? 'text-[#86EFAC]' : 'text-[#D5BD8B]'
          }`}
        >
          {summary.done} / {summary.total} fields complete
        </span>
      </div>

      {/* Group 1: Identity */}
      <section
        aria-labelledby="group-identity-heading"
        className="border border-[#B89A62]/22 bg-[#040D1B]/75 p-5 sm:p-6"
      >
        <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2 border-b border-[#263D59]/60 pb-3">
          <h4
            id="group-identity-heading"
            className="font-mono text-[11px] tracking-[0.16em] text-[#D5BD8B] uppercase"
          >
            01 · Identity &amp; Division
          </h4>
          <span className="font-mono text-[10.5px] text-[#E8E1D2]/50">
            Required
          </span>
        </div>

        <div className="grid gap-5 sm:grid-cols-2">
          <div>
            <label
              htmlFor="app-fullname"
              className="block font-sans text-xs font-semibold text-[#E8E1D2]"
            >
              Full Name <span className="text-[#83B5ED]">*</span>
            </label>
            <input
              id="app-fullname"
              type="text"
              autoComplete="name"
              value={values.applicantName}
              onChange={(e) =>
                onChange('applicantName', e.target.value, 'applicant_name')
              }
              placeholder="First Middle Last"
              className={INPUT_CLS}
            />
            {fieldErrors.applicant_name && (
              <p role="alert" className="mt-1.5 text-xs text-[#FCA5A5]">
                {fieldErrors.applicant_name}
              </p>
            )}
          </div>

          <div>
            <label
              htmlFor="app-email"
              className="block font-sans text-xs font-semibold text-[#E8E1D2]"
            >
              Email Address <span className="text-[#83B5ED]">*</span>
            </label>
            <input
              id="app-email"
              type="email"
              autoComplete="email"
              inputMode="email"
              value={values.email}
              onChange={(e) => onChange('email', e.target.value, 'email')}
              placeholder="applicant@example.com"
              className={INPUT_CLS}
            />
            {fieldErrors.email && (
              <p role="alert" className="mt-1.5 text-xs text-[#FCA5A5]">
                {fieldErrors.email}
              </p>
            )}
          </div>

          <div className={track === 'security' ? 'sm:col-span-2' : ''}>
            <span className="block font-sans text-xs font-semibold text-[#E8E1D2]">
              {track === 'security'
                ? 'Security Division (Female / Male)'
                : 'Gender / Conference Division'}{' '}
              <span className="text-[#83B5ED]">*</span>
            </span>
            <div
              className={`mt-1.5 grid grid-cols-2 gap-2.5 ${
                track === 'security' ? 'max-w-md' : ''
              }`}
            >
              {[
                { val: 'female' as const, label: 'Female' },
                { val: 'male' as const, label: 'Male' },
              ].map((opt) => {
                const active = values.gender === opt.val;
                return (
                  <button
                    key={opt.val}
                    id={opt.val === 'female' ? 'app-gender-female' : 'app-gender-male'}
                    type="button"
                    aria-pressed={active}
                    onClick={() => onChange('gender', opt.val, 'gender')}
                    className={`atlas-tactile relative flex min-h-[44px] items-center justify-center gap-2 border px-4 py-2 text-center font-sans text-sm font-medium transition-colors duration-150 ${
                      active
                        ? 'border-[#D5BD8B] bg-[#122847] text-[#F0DFB8]'
                        : 'border-[#B89A62]/25 bg-[#030914] text-[#E8E1D2]/75 hover:border-[#83B5ED]/60'
                    }`}
                  >
                    {active && (
                      <motion.span
                        initial={{ scale: 0.6, opacity: 0 }}
                        animate={{ scale: 1, opacity: 1 }}
                        transition={{ duration: 0.16, ease: [0.34, 1.45, 0.64, 1] }}
                      >
                        <Check className="h-3.5 w-3.5 text-[#D5BD8B]" aria-hidden="true" />
                      </motion.span>
                    )}
                    <span>{opt.label}</span>
                  </button>
                );
              })}
            </div>
            {track === 'security' && (
              <p className="mt-1.5 text-[11px] text-[#E8E1D2]/60">
                Routes your dossier directly to the corresponding Girls or Boys
                Security Head.
              </p>
            )}
            {fieldErrors.gender && (
              <p role="alert" className="mt-1.5 text-xs text-[#FCA5A5]">
                {fieldErrors.gender}
              </p>
            )}
          </div>

          {track !== 'security' && (
            <div>
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="app-birthdate"
                  className="block font-sans text-xs font-semibold text-[#E8E1D2]"
                >
                  Date of Birth <span className="text-[#83B5ED]">*</span>
                </label>
                {computedAge !== null && (
                  <span className="font-mono text-[11px] tabular-nums text-[#83B5ED]">
                    Age {computedAge}
                  </span>
                )}
              </div>
              <input
                id="app-birthdate"
                type="date"
                max={todayIso}
                value={values.birthDate}
                onChange={(e) =>
                  onChange('birthDate', e.target.value, 'birth_date')
                }
                className={`${INPUT_CLS} font-mono`}
              />
              {fieldErrors.birth_date && (
                <p role="alert" className="mt-1.5 text-xs text-[#FCA5A5]">
                  {fieldErrors.birth_date}
                </p>
              )}
            </div>
          )}
        </div>
      </section>

      {/* Group 2: Education */}
      <section
        aria-labelledby="group-education-heading"
        className="border border-[#B89A62]/22 bg-[#040D1B]/75 p-5 sm:p-6"
      >
        <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2 border-b border-[#263D59]/60 pb-3">
          <h4
            id="group-education-heading"
            className="font-mono text-[11px] tracking-[0.16em] text-[#D5BD8B] uppercase"
          >
            02 · Education
          </h4>
          <span className="font-mono text-[10.5px] text-[#E8E1D2]/50">
            Academic Institution &amp; Year
          </span>
        </div>

        <div className="grid gap-5 sm:grid-cols-2">
          <div>
            <label
              htmlFor="app-school"
              className="block font-sans text-xs font-semibold text-[#E8E1D2]"
            >
              Full School / Institution Name{' '}
              <span className="text-[#83B5ED]">*</span>
            </label>
            <input
              id="app-school"
              type="text"
              autoComplete="organization"
              value={values.institution}
              onChange={(e) =>
                onChange('institution', e.target.value, 'institution')
              }
              placeholder="Full school name (no abbreviations)"
              className={INPUT_CLS}
            />
            <p className="mt-1.5 text-[11px] text-[#83B5ED]/80">
              Write the complete official name (e.g. Leadership International
              School, not LIS).
            </p>
            {fieldErrors.institution && (
              <p role="alert" className="mt-1 text-xs text-[#FCA5A5]">
                {fieldErrors.institution}
              </p>
            )}
          </div>

          <div>
            <label
              htmlFor="app-grade"
              className="block font-sans text-xs font-semibold text-[#E8E1D2]"
            >
              Grade / Educational Year <span className="text-[#83B5ED]">*</span>
            </label>
            <select
              id="app-grade"
              value={values.gradeOrYear}
              onChange={(e) =>
                onChange('gradeOrYear', e.target.value, 'grade_or_year')
              }
              className={INPUT_CLS}
            >
              <option value="">Select your current grade...</option>
              {GRADE_OPTIONS.map((g) => (
                <option key={g} value={g}>
                  {g}
                </option>
              ))}
            </select>
            {fieldErrors.grade_or_year && (
              <p role="alert" className="mt-1.5 text-xs text-[#FCA5A5]">
                {fieldErrors.grade_or_year}
              </p>
            )}
          </div>
        </div>
      </section>

      {/* Group 3 & 4: Contact Information & Emergency Contact */}
      <div className="grid gap-6 lg:grid-cols-2">
        <section
          aria-labelledby="group-contact-heading"
          className="border border-[#B89A62]/22 bg-[#040D1B]/75 p-5 sm:p-6"
        >
          <div className="mb-4 border-b border-[#263D59]/60 pb-3">
            <h4
              id="group-contact-heading"
              className="font-mono text-[11px] tracking-[0.16em] text-[#D5BD8B] uppercase"
            >
              03 · Contact Information
            </h4>
          </div>

          <CountryPhoneField
            id="app-phone"
            label="Phone Number"
            countryCode={values.countryCode}
            localNumber={values.phoneLocal}
            onCountryChange={(code) => onChange('countryCode', code)}
            onLocalNumberChange={(val) => onChange('phoneLocal', val, 'phone')}
            hint="Used for onboarding notices and conference coordination."
            error={fieldErrors.phone}
          />
        </section>

        <section
          aria-labelledby="group-emergency-heading"
          className="border border-[#B89A62]/22 bg-[#040D1B]/75 p-5 sm:p-6"
        >
          <div className="mb-4 border-b border-[#263D59]/60 pb-3">
            <h4
              id="group-emergency-heading"
              className="font-mono text-[11px] tracking-[0.16em] text-[#D5BD8B] uppercase"
            >
              04 · Emergency Contact
            </h4>
          </div>

          <div className="space-y-4">
            <div>
              <label
                htmlFor="app-emergency-relationship"
                className="block font-sans text-xs font-semibold text-[#E8E1D2]"
              >
                Relationship <span className="text-[#83B5ED]">*</span>
              </label>
              <select
                id="app-emergency-relationship"
                value={values.emergencyRelationship}
                onChange={(e) =>
                  onChange(
                    'emergencyRelationship',
                    e.target.value,
                    'emergency_contact_relationship'
                  )
                }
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
                <p role="alert" className="mt-1.5 text-xs text-[#FCA5A5]">
                  {fieldErrors.emergency_contact_relationship}
                </p>
              )}
            </div>

            <CountryPhoneField
              id="app-emergency"
              label={
                track === 'security'
                  ? "Guardian / Emergency Contact Phone"
                  : 'Emergency Contact Phone'
              }
              countryCode={values.emergencyCountryCode}
              localNumber={values.emergencyPhoneLocal}
              onCountryChange={(code) => onChange('emergencyCountryCode', code)}
              onLocalNumberChange={(val) =>
                onChange('emergencyPhoneLocal', val, 'emergency_phone')
              }
              error={fieldErrors.emergency_phone}
            />
          </div>
        </section>
      </div>

      {/* Group 5: Experience */}
      <section
        aria-labelledby="group-experience-heading"
        className="border border-[#B89A62]/22 bg-[#040D1B]/75 p-5 sm:p-6"
      >
        <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2 border-b border-[#263D59]/60 pb-3">
          <h4
            id="group-experience-heading"
            className="font-mono text-[11px] tracking-[0.16em] text-[#D5BD8B] uppercase"
          >
            05 · Experience
          </h4>
          <span className="font-mono text-[10.5px] text-[#E8E1D2]/50">
            MUN, Clubs &amp; Leadership
          </span>
        </div>

        <div>
          <label
            htmlFor="app-experience"
            className="block font-sans text-xs font-semibold text-[#E8E1D2]"
          >
            Previous Experiences <span className="text-[#83B5ED]">*</span>
          </label>
          <textarea
            id="app-experience"
            rows={4}
            value={values.experience}
            onChange={(e) =>
              onChange('experience', e.target.value, 'experience')
            }
            placeholder={
              track === 'security'
                ? 'List prior MUN security, event management, scouting, or leadership roles (or enter None if first time)...'
                : 'List previous MUN conferences, clubs, volunteer roles, or leadership positions (or write None if first time)...'
            }
            className={INPUT_CLS}
          />
          {fieldErrors.experience && (
            <p role="alert" className="mt-1.5 text-xs text-[#FCA5A5]">
              {fieldErrors.experience}
            </p>
          )}
        </div>
      </section>

      {/* Bottom Step Navigation */}
      <div className="sticky bottom-0 z-20 -mx-1 flex flex-wrap items-center justify-between gap-3 border-t border-[#B89A62]/25 bg-[#050E1C]/95 px-1 pt-4 pb-2 backdrop-blur-sm sm:static sm:mx-0 sm:bg-transparent sm:px-0 sm:pt-5 sm:pb-0 sm:backdrop-blur-none safe-pb">
        <button
          type="button"
          onClick={onBackToTeams}
          className="atlas-tactile inline-flex min-h-[44px] items-center gap-2 border border-[#B89A62]/30 bg-[#040D1B] px-4 py-2.5 font-sans text-xs font-semibold tracking-[0.08em] text-[#E8E1D2]/85 uppercase hover:border-[#83B5ED]/60 hover:text-white"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Select Team</span>
        </button>

        <button
          type="button"
          disabled={!trackOpen}
          onClick={onContinue}
          className="atlas-btn-gold inline-flex min-h-[44px] flex-1 items-center justify-center gap-2.5 bg-[#0D1E36] px-6 py-3 font-sans text-xs font-semibold tracking-[0.1em] text-[#F0DFB8] uppercase disabled:cursor-not-allowed disabled:opacity-40 sm:flex-initial"
        >
          <span>Continue to {trackTitle} Questions</span>
          <ArrowRight className="atlas-btn-arrow h-4 w-4 text-[#D5BD8B]" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
};
