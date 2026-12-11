import React, { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowLeft,
  Camera,
  Check,
  ChevronDown,
  Feather,
  RotateCcw,
  ShieldCheck,
  UsersRound,
} from 'lucide-react';
import {
  STEP_DEFINITIONS,
  type ApplicationStep,
  type TeamExperienceMeta,
  type TeamTrack,
} from './trackCatalog';

interface ApplicationProgressHeaderProps {
  meta: TeamExperienceMeta;
  step: Exclude<ApplicationStep, 0>;
  trackOpen: boolean;
  savedLabel: string | null;
  completedSteps: Record<Exclude<ApplicationStep, 0>, boolean>;
  onChangeTeam: () => void;
  onSelectStep: (target: Exclude<ApplicationStep, 0>) => void;
  onResetDraft: () => void;
}

const TRACK_ICONS: Record<TeamTrack, React.FC<{ className?: string }>> = {
  media: Camera,
  volunteers: UsersRound,
  press: Feather,
  security: ShieldCheck,
};

export const ApplicationProgressHeader: React.FC<
  ApplicationProgressHeaderProps
> = ({
  meta,
  step,
  trackOpen,
  savedLabel,
  completedSteps,
  onChangeTeam,
  onSelectStep,
  onResetDraft,
}) => {
  const [showBrief, setShowBrief] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);

  const Icon = TRACK_ICONS[meta.id];
  const progressRatio = step / STEP_DEFINITIONS.length;

  return (
    <div className="space-y-5">
      {/* Team Identity Masthead */}
      <div className="border border-[#B89A62]/30 bg-[radial-gradient(ellipse_90%_60%_at_88%_0%,rgba(131,181,237,0.08),transparent_62%),linear-gradient(165deg,rgba(11,27,51,0.95)_0%,rgba(6,17,34,0.98)_100%)] p-5 sm:p-6">
        <div className="flex flex-col justify-between gap-4 border-b border-[#B89A62]/20 pb-5 lg:flex-row lg:items-center">
          <div className="flex items-start gap-4">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center border border-[#D5BD8B]/45 bg-[#071426] text-[#D5BD8B]">
              <Icon className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-3">
                <span className="font-mono text-[10.5px] tracking-[0.18em] text-[#83B5ED] uppercase">
                  {meta.index} · {meta.roleScope}
                </span>
                <span
                  className={`border px-2 py-0.5 font-mono text-[10px] tracking-[0.14em] uppercase ${
                    trackOpen
                      ? 'border-[#86EFAC]/35 bg-[#071F17]/75 text-[#86EFAC]'
                      : 'border-[#EF4444]/40 bg-[#250D12]/80 text-[#FCA5A5]'
                  }`}
                >
                  {trackOpen ? 'Applications Open' : 'Applications Closed'}
                </span>
              </div>
              <h2 className="mt-1 font-display text-2xl font-medium text-[#E8E1D2] sm:text-3xl">
                {meta.fullTitle} Application
              </h2>
              <p className="mt-1 max-w-2xl font-sans text-xs leading-relaxed text-[#E8E1D2]/75">
                {meta.intro}
              </p>
            </div>
          </div>

          {/* Utility Actions: Saved indicator, Switch Team, Reset */}
          <div className="flex flex-wrap items-center gap-2.5">
            {savedLabel && (
              <span
                aria-live="polite"
                className="inline-flex min-h-[38px] items-center gap-1.5 border border-[#263D59]/75 bg-[#030914] px-3 py-1.5 font-mono text-[10.5px] tabular-nums text-[#86EFAC]"
              >
                <Check className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Saved {savedLabel}</span>
              </span>
            )}

            <button
              type="button"
              onClick={onChangeTeam}
              className="atlas-tactile inline-flex min-h-[40px] items-center gap-1.5 border border-[#B89A62]/30 bg-[#040D1B] px-3.5 py-2 font-mono text-[11px] tracking-[0.1em] text-[#D5BD8B] uppercase hover:border-[#D5BD8B] hover:text-[#F0DFB8]"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              <span>All Teams</span>
            </button>

            {confirmReset ? (
              <div className="flex items-center gap-1.5 border border-[#EF4444]/50 bg-[#250D12] px-2 py-1">
                <button
                  type="button"
                  onClick={() => {
                    setConfirmReset(false);
                    onResetDraft();
                  }}
                  className="min-h-[32px] px-2 font-mono text-[10.5px] text-[#FCA5A5] uppercase hover:text-white"
                >
                  Confirm Reset
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmReset(false)}
                  className="min-h-[32px] px-2 font-mono text-[10.5px] text-[#E8E1D2]/70 uppercase hover:text-white"
                >
                  Cancel
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmReset(true)}
                className="atlas-tactile inline-flex min-h-[40px] items-center gap-1.5 border border-[#263D59]/75 bg-[#040D1B] px-3 py-2 font-mono text-[10.5px] tracking-[0.1em] text-[#E8E1D2]/70 uppercase hover:border-[#B89A62]/55 hover:text-[#E8E1D2]"
              >
                <RotateCcw className="h-3.5 w-3.5 text-[#D5BD8B]" aria-hidden="true" />
                <span>Reset</span>
              </button>
            )}
          </div>
        </div>

        {/* Collapsible Responsibilities & Requirements Brief */}
        <div className="pt-3.5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-x-5 gap-y-1 font-mono text-[11px] tabular-nums text-[#E8E1D2]/68">
              <span>{meta.profileCountLabel}</span>
              <span>
                {meta.questionCount} {meta.title} Questions
              </span>
              <span>Estimated {meta.estimatedMinutes}</span>
            </div>

            <button
              type="button"
              aria-expanded={showBrief}
              onClick={() => setShowBrief((v) => !v)}
              className="inline-flex min-h-[36px] items-center gap-1.5 font-mono text-[10.5px] tracking-[0.12em] text-[#83B5ED] uppercase transition-colors hover:text-[#D5BD8B]"
            >
              <span>
                {showBrief
                  ? 'Hide Role Brief'
                  : 'View Responsibilities & Requirements'}
              </span>
              <ChevronDown
                className={`h-3.5 w-3.5 transition-transform duration-200 ${
                  showBrief ? 'rotate-180' : ''
                }`}
                aria-hidden="true"
              />
            </button>
          </div>

          <AnimatePresence initial={false}>
            {showBrief && (
              <motion.div
                initial={{ opacity: 0, y: -6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
                className="mt-4 grid gap-5 border-t border-[#B89A62]/20 pt-4 sm:grid-cols-2"
              >
                <div>
                  <p className="font-mono text-[10.5px] tracking-[0.16em] text-[#B89A62] uppercase">
                    Key Responsibilities
                  </p>
                  <ul className="mt-2 space-y-1.5 text-xs leading-relaxed text-[#E8E1D2]/80">
                    {meta.responsibilities.map((resp) => (
                      <li key={resp} className="flex items-start gap-2">
                        <span
                          aria-hidden="true"
                          className="mt-2 h-1 w-1 shrink-0 bg-[#D5BD8B]"
                        />
                        <span>{resp}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div>
                  <p className="font-mono text-[10.5px] tracking-[0.16em] text-[#83B5ED] uppercase">
                    Eligibility &amp; Requirements
                  </p>
                  <ul className="mt-2 space-y-1.5 text-xs leading-relaxed text-[#E8E1D2]/80">
                    {meta.requirements.map((req) => (
                      <li key={req} className="flex items-start gap-2">
                        <Check
                          aria-hidden="true"
                          className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#83B5ED]"
                        />
                        <span>{req}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>

      {/* Multi-Step Progress Rail */}
      <nav
        aria-label="Application progress"
        className="border border-[#B89A62]/25 bg-[#040D1B]/95 p-3.5 sm:p-4"
      >
        <div className="mb-3 flex items-center justify-between sm:hidden">
          <span className="font-mono text-[11px] tracking-[0.14em] text-[#D5BD8B] tabular-nums uppercase">
            Step {step} of {STEP_DEFINITIONS.length} ·{' '}
            {STEP_DEFINITIONS.find((s) => s.step === step)?.label}
          </span>
          <span className="font-mono text-[11px] tabular-nums text-[#83B5ED]">
            {Math.round(progressRatio * 100)}%
          </span>
        </div>

        <div
          aria-hidden="true"
          className="mb-3.5 h-[2px] w-full overflow-hidden bg-[#263D59]/55"
        >
          <motion.div
            className="h-full origin-left bg-gradient-to-r from-[#B89A62] via-[#D5BD8B] to-[#83B5ED]"
            initial={false}
            animate={{ scaleX: progressRatio }}
            transition={{ duration: 0.32, ease: [0.16, 1, 0.3, 1] }}
          />
        </div>

        <ol className="grid grid-cols-5 gap-1.5 sm:gap-2.5">
          {STEP_DEFINITIONS.map((item) => {
            const isCurrent = item.step === step;
            const isDone = completedSteps[item.step] && !isCurrent;
            const isPast = item.step < step;
            const clickable = item.step <= step || isDone;

            return (
              <li key={item.step} className="min-w-0">
                <button
                  type="button"
                  disabled={!clickable}
                  aria-current={isCurrent ? 'step' : undefined}
                  onClick={() => clickable && onSelectStep(item.step)}
                  className={`relative flex min-h-[44px] w-full flex-col justify-center border px-2 py-2 text-left transition-colors duration-150 sm:px-3 ${
                    isCurrent
                      ? 'border-[#D5BD8B] bg-[#102442] text-[#F0DFB8]'
                      : isDone || isPast
                        ? 'border-[#B89A62]/35 bg-[#071426] text-[#E8E1D2] hover:border-[#D5BD8B]/70'
                        : 'cursor-not-allowed border-[#263D59]/50 bg-[#030914]/80 text-[#E8E1D2]/40'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1">
                    <span
                      className={`font-mono text-[10px] tabular-nums ${
                        isCurrent
                          ? 'text-[#D5BD8B]'
                          : isDone
                            ? 'text-[#86EFAC]'
                            : 'text-[#83B5ED]/75'
                      }`}
                    >
                      {item.code}
                    </span>

                    {isDone && (
                      <motion.span
                        initial={{ scale: 0.6, opacity: 0 }}
                        animate={{ scale: 1, opacity: 1 }}
                        transition={{ duration: 0.2, ease: [0.34, 1.45, 0.64, 1] }}
                        className="text-[#86EFAC]"
                      >
                        <Check className="h-3 w-3" aria-hidden="true" />
                      </motion.span>
                    )}
                  </div>

                  <span className="mt-0.5 truncate font-sans text-[11px] font-semibold sm:hidden">
                    {item.shortLabel}
                  </span>
                  <span className="mt-0.5 hidden truncate font-sans text-xs font-semibold sm:block">
                    {item.step === 2 ? `${meta.title} Qs` : item.label}
                  </span>
                </button>
              </li>
            );
          })}
        </ol>
      </nav>
    </div>
  );
};
