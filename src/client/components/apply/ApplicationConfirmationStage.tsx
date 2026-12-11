import React, { useState } from 'react';
import { motion } from 'motion/react';
import { Check, Copy } from 'lucide-react';
import { DiplomaticWaxSeal } from '../../../components/LuxuryOrnaments';

export interface SubmissionReceipt {
  code: string;
  teamTitle: string;
  division: string;
  applicantName: string;
  email: string;
  submittedAt: string;
}

interface ApplicationConfirmationStageProps {
  receipt: SubmissionReceipt;
  embedded: boolean;
  onStartAnother: () => void;
  onReturnHome: () => void;
}

export const ApplicationConfirmationStage: React.FC<
  ApplicationConfirmationStageProps
> = ({ receipt, embedded, onStartAnother, onReturnHome }) => {
  const [copiedCode, setCopiedCode] = useState(false);

  const handleCopyCode = async () => {
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(receipt.code);
        setCopiedCode(true);
        window.setTimeout(() => setCopiedCode(false), 2200);
        return;
      }
    } catch {
      // Fallback below
    }
    const ta = document.createElement('textarea');
    ta.value = receipt.code;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    try {
      if (document.execCommand('copy')) {
        setCopiedCode(true);
        window.setTimeout(() => setCopiedCode(false), 2200);
      }
    } finally {
      document.body.removeChild(ta);
    }
  };

  return (
    <motion.section
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.36, ease: [0.16, 1, 0.3, 1] }}
      aria-labelledby="confirmation-heading"
      className="atlas-luxury-card p-6 sm:p-10"
    >
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5 text-[#86EFAC]">
            <motion.span
              initial={{ scale: 0.5, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ delay: 0.08, duration: 0.28, ease: [0.34, 1.45, 0.64, 1] }}
              className="flex h-6 w-6 items-center justify-center border border-[#86EFAC]/50 bg-[#071F17]"
            >
              <Check className="h-4 w-4" aria-hidden="true" />
            </motion.span>
            <p className="font-mono text-xs tracking-[0.16em] uppercase">
              Application Confirmed &amp; Recorded
            </p>
          </div>

          <h2
            id="confirmation-heading"
            className="mt-3 font-display text-3xl font-semibold text-[#E8E1D2] sm:text-4xl"
          >
            Your {receipt.teamTitle} Dossier Is Filed
          </h2>

          <div className="mt-4 flex flex-wrap items-center gap-3">
            <div className="border border-[#B89A62]/35 bg-[#030914] px-4 py-2.5">
              <span className="block font-mono text-[10px] tracking-[0.16em] text-[#83B5ED] uppercase">
                Reference Code
              </span>
              <span className="mt-0.5 block font-mono text-xl font-semibold tabular-nums text-[#D5BD8B] sm:text-2xl">
                {receipt.code}
              </span>
            </div>

            <button
              type="button"
              onClick={() => void handleCopyCode()}
              aria-live="polite"
              className="atlas-tactile inline-flex min-h-[44px] items-center gap-2 border border-[#B89A62]/45 bg-[#071426] px-4 py-2 font-mono text-[11px] tracking-[0.12em] text-[#D5BD8B] uppercase transition-colors hover:border-[#D5BD8B] hover:text-[#F3EDE0]"
            >
              {copiedCode ? (
                <>
                  <Check className="h-3.5 w-3.5 text-[#86EFAC]" aria-hidden="true" />
                  <span>Copied</span>
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Copy Reference</span>
                </>
              )}
            </button>
          </div>
        </div>

        <DiplomaticWaxSeal size={68} label="FILED" />
      </div>

      {/* Receipt Metadata */}
      <dl className="mt-7 grid gap-4 border-y border-[#B89A62]/25 py-5 text-xs sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <dt className="font-mono text-[10px] tracking-[0.14em] text-[#83B5ED] uppercase">
            Applicant
          </dt>
          <dd className="mt-1 font-medium text-[#E8E1D2]">
            {receipt.applicantName || 'Recorded'}
          </dd>
        </div>
        <div>
          <dt className="font-mono text-[10px] tracking-[0.14em] text-[#83B5ED] uppercase">
            Selected Team
          </dt>
          <dd className="mt-1 font-medium text-[#F0DFB8]">
            {receipt.teamTitle}
          </dd>
        </div>
        <div>
          <dt className="font-mono text-[10px] tracking-[0.14em] text-[#83B5ED] uppercase">
            Division &amp; Email
          </dt>
          <dd className="mt-1 truncate font-medium capitalize text-[#E8E1D2]">
            {receipt.division} · {receipt.email}
          </dd>
        </div>
        <div>
          <dt className="font-mono text-[10px] tracking-[0.14em] text-[#83B5ED] uppercase">
            Submitted
          </dt>
          <dd className="mt-1 font-mono tabular-nums text-[#E8E1D2]/85">
            {receipt.submittedAt}
          </dd>
        </div>
      </dl>

      {/* Next Steps */}
      <div className="mt-6 space-y-3">
        <p className="font-mono text-[10.5px] tracking-[0.16em] text-[#B89A62] uppercase">
          What Happens Next
        </p>
        <ol className="grid gap-3 text-xs leading-relaxed text-[#E8E1D2]/78 sm:grid-cols-3">
          <li className="border border-[#263D59]/60 bg-[#040D1B] p-4">
            <span className="font-mono text-[10px] text-[#83B5ED] uppercase">
              01 · Department Screening
            </span>
            <p className="mt-1">
              Your dossier has been routed directly to your {receipt.teamTitle}{' '}
              directorate for initial evaluation.
            </p>
          </li>
          <li className="border border-[#263D59]/60 bg-[#040D1B] p-4">
            <span className="font-mono text-[10px] text-[#83B5ED] uppercase">
              02 · Secretariat Decision
            </span>
            <p className="mt-1">
              Final admissions are confirmed by the Secretariat and logged under
              reference <span className="font-mono text-[#D5BD8B]">{receipt.code}</span>.
            </p>
          </li>
          <li className="border border-[#263D59]/60 bg-[#040D1B] p-4">
            <span className="font-mono text-[10px] text-[#83B5ED] uppercase">
              03 · Email &amp; Onboarding
            </span>
            <p className="mt-1">
              Watch your inbox ({receipt.email}) for decision updates and Staff
              Portal invitation details.
            </p>
          </li>
        </ol>
      </div>

      {/* Actions */}
      <div className="mt-7 flex flex-wrap gap-3">
        <button
          type="button"
          onClick={onStartAnother}
          className="atlas-btn-gold min-h-[44px] bg-[#0D1E36] px-5 py-2.5 font-sans text-xs font-semibold tracking-[0.08em] text-[#F0DFB8] uppercase"
        >
          Submit Another Application
        </button>
        <button
          type="button"
          onClick={onReturnHome}
          className="min-h-[44px] border border-[#B89A62]/30 bg-[#040D1B] px-5 py-2.5 font-sans text-xs font-semibold tracking-[0.08em] text-[#E8E1D2]/85 uppercase transition-colors hover:border-[#83B5ED]/60 hover:text-[#E8E1D2]"
        >
          {embedded ? 'Back to Top' : 'Return to Atlas'}
        </button>
      </div>
    </motion.section>
  );
};
