import React from 'react';
import { ArrowLeft, ArrowRight, Check, ShieldCheck } from 'lucide-react';
import { LEGAL_CONSENT_VERSION } from '../../../shared/intake';

interface ConsentAndSubmitStageProps {
  trackTitle: string;
  trackOpen: boolean;
  applicantName: string;
  email: string;
  questionCount: number;
  attachmentCount: number;
  privacyAccepted: boolean;
  termsAccepted: boolean;
  submitting: boolean;
  consentError?: string;
  onPrivacyChange: (checked: boolean) => void;
  onTermsChange: (checked: boolean) => void;
  onBack: () => void;
}

export const ConsentAndSubmitStage: React.FC<ConsentAndSubmitStageProps> = ({
  trackTitle,
  trackOpen,
  applicantName,
  email,
  questionCount,
  attachmentCount,
  privacyAccepted,
  termsAccepted,
  submitting,
  consentError,
  onPrivacyChange,
  onTermsChange,
  onBack,
}) => {
  const readyToSubmit = privacyAccepted && termsAccepted && trackOpen && !submitting;

  return (
    <div className="space-y-6">
      {/* Stage Header */}
      <div className="flex flex-wrap items-end justify-between gap-3 border-b border-[#B89A62]/20 pb-4">
        <div>
          <p className="font-mono text-[10.5px] tracking-[0.18em] text-[#83B5ED] uppercase">
            Step 5 of 5 · Privacy, Terms &amp; Submission
          </p>
          <h3 className="mt-1 font-display text-2xl font-medium text-[#E8E1D2] sm:text-3xl">
            Confirm &amp; Seal Your Application
          </h3>
          <p className="mt-1 font-sans text-xs text-[#E8E1D2]/68">
            Review and explicitly accept the Privacy Policy and Code of Conduct
            below to submit your dossier to the LIS MUN Secretariat.
          </p>
        </div>

        <span className="font-mono text-[10.5px] tracking-[0.12em] text-[#B89A62] uppercase">
          Policy v{LEGAL_CONSENT_VERSION}
        </span>
      </div>

      {/* Sealed Submission Summary Strip */}
      <dl className="grid gap-4 border border-[#B89A62]/25 bg-[#040D1B]/85 p-5 text-xs sm:grid-cols-4">
        <div>
          <dt className="font-mono text-[10px] tracking-[0.14em] text-[#83B5ED] uppercase">
            Selected Team
          </dt>
          <dd className="mt-1 font-medium text-[#F0DFB8]">{trackTitle} Team</dd>
        </div>
        <div>
          <dt className="font-mono text-[10px] tracking-[0.14em] text-[#83B5ED] uppercase">
            Applicant
          </dt>
          <dd className="mt-1 truncate font-medium text-[#E8E1D2]">
            {applicantName || '—'}
          </dd>
        </div>
        <div>
          <dt className="font-mono text-[10px] tracking-[0.14em] text-[#83B5ED] uppercase">
            Email
          </dt>
          <dd className="mt-1 truncate font-mono text-[#E8E1D2]/85">
            {email || '—'}
          </dd>
        </div>
        <div>
          <dt className="font-mono text-[10px] tracking-[0.14em] text-[#83B5ED] uppercase">
            Dossier Package
          </dt>
          <dd className="mt-1 font-mono tabular-nums text-[#E8E1D2]/85">
            {questionCount} Qs · {attachmentCount} file
            {attachmentCount === 1 ? '' : 's'}
          </dd>
        </div>
      </dl>

      {/* Legal Consent Agreements (Always unchecked by default) */}
      <section
        aria-labelledby="legal-consent-heading"
        className="space-y-4 border border-[#B89A62]/30 bg-[#040D1B]/80 p-5 sm:p-6"
      >
        <div className="flex items-center gap-2 border-b border-[#263D59]/60 pb-3 text-[#D5BD8B]">
          <ShieldCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
          <h4
            id="legal-consent-heading"
            className="font-mono text-[11px] tracking-[0.16em] uppercase"
          >
            Required Agreements
          </h4>
        </div>

        <label className="flex min-h-[48px] cursor-pointer items-start gap-3.5 border border-[#263D59]/60 bg-[#030914] p-3.5 text-xs leading-relaxed text-[#E8E1D2]/90 transition-colors hover:border-[#B89A62]/55">
          <input
            type="checkbox"
            checked={privacyAccepted}
            onChange={(e) => onPrivacyChange(e.target.checked)}
            className="mt-0.5 h-5 w-5 shrink-0 accent-[#D5BD8B]"
          />
          <span>
            I confirm that all information provided in this dossier is truthful
            and accurate, and I agree to the{' '}
            <a
              href="/privacy"
              target="_blank"
              rel="noopener noreferrer"
              className="font-semibold text-[#83B5ED] underline underline-offset-4 hover:text-[#D5BD8B]"
            >
              LIS MUN Privacy Policy
            </a>
            .
          </span>
        </label>

        <label className="flex min-h-[48px] cursor-pointer items-start gap-3.5 border border-[#263D59]/60 bg-[#030914] p-3.5 text-xs leading-relaxed text-[#E8E1D2]/90 transition-colors hover:border-[#B89A62]/55">
          <input
            type="checkbox"
            checked={termsAccepted}
            onChange={(e) => onTermsChange(e.target.checked)}
            className="mt-0.5 h-5 w-5 shrink-0 accent-[#D5BD8B]"
          />
          <span>
            I accept the{' '}
            <a
              href="/terms"
              target="_blank"
              rel="noopener noreferrer"
              className="font-semibold text-[#83B5ED] underline underline-offset-4 hover:text-[#D5BD8B]"
            >
              Terms &amp; Delegate/Staff Code of Conduct
            </a>{' '}
            and understand that department assignments are subject to Secretariat
            review.
          </span>
        </label>

        {consentError && (
          <p role="alert" className="text-xs text-[#FCA5A5]">
            {consentError}
          </p>
        )}

        <div className="flex items-center gap-2 pt-1 font-mono text-[11px] text-[#E8E1D2]/60">
          <Check
            className={`h-3.5 w-3.5 ${
              privacyAccepted && termsAccepted
                ? 'text-[#86EFAC]'
                : 'text-[#E8E1D2]/30'
            }`}
            aria-hidden="true"
          />
          <span>
            {privacyAccepted && termsAccepted
              ? 'Both required agreements confirmed. Ready to submit.'
              : 'Check both required boxes above to unlock final submission.'}
          </span>
        </div>
      </section>

      {/* Bottom Submit Action Bar */}
      <div className="sticky bottom-0 z-20 -mx-1 flex flex-wrap items-center justify-between gap-3 border-t border-[#B89A62]/25 bg-[#050E1C]/95 px-1 pt-4 pb-2 backdrop-blur-sm sm:static sm:mx-0 sm:bg-transparent sm:px-0 sm:pt-5 sm:pb-0 sm:backdrop-blur-none safe-pb">
        <button
          type="button"
          disabled={submitting}
          onClick={onBack}
          className="atlas-tactile inline-flex min-h-[44px] items-center gap-2 border border-[#B89A62]/30 bg-[#040D1B] px-4 py-2.5 font-sans text-xs font-semibold tracking-[0.08em] text-[#E8E1D2]/85 uppercase hover:border-[#83B5ED]/60 hover:text-white disabled:opacity-45"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Back to Review</span>
        </button>

        <button
          type="submit"
          disabled={!readyToSubmit}
          className="atlas-btn-gold inline-flex min-h-[48px] flex-1 items-center justify-center gap-2.5 bg-[#0D1E36] px-7 py-3 font-sans text-xs font-semibold tracking-[0.12em] text-[#F0DFB8] uppercase disabled:cursor-not-allowed disabled:opacity-45 sm:flex-initial"
        >
          <span>
            {submitting
              ? 'Submitting Dossier...'
              : `Submit ${trackTitle} Application`}
          </span>
          <ArrowRight className="atlas-btn-arrow h-4 w-4 text-[#D5BD8B]" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
};
