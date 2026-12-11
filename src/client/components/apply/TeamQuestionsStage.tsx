import React from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { AlertCircle, ArrowLeft, ArrowRight, Check, Lock } from 'lucide-react';
import {
  parseYesNo,
  wordCount,
  type IntakeQuestion,
} from '../../../shared/intake';
import {
  countCompletedQuestions,
  getTrackQuestions,
  type TeamTrack,
} from './trackCatalog';

interface TeamQuestionsStageProps {
  track: TeamTrack;
  trackTitle: string;
  trackOpen: boolean;
  answers: Record<string, string>;
  fieldErrors: Record<string, string>;
  onUpdateAnswer: (qId: string, val: string) => void;
  onBack: () => void;
  onContinue: () => void;
}

const INPUT_CLS =
  'mt-2 w-full border border-[#B89A62]/30 bg-[#030914] px-3.5 py-2.5 text-sm text-[#E8E1D2] placeholder-[#E8E1D2]/35 transition-colors duration-150 focus:border-[#D5BD8B] focus:outline-none focus:ring-1 focus:ring-[#83B5ED]/35';

export const TeamQuestionsStage: React.FC<TeamQuestionsStageProps> = ({
  track,
  trackTitle,
  trackOpen,
  answers,
  fieldErrors,
  onUpdateAnswer,
  onBack,
  onContinue,
}) => {
  const questions = getTrackQuestions(track);
  const progress = countCompletedQuestions(track, answers);
  const mediaScheduleNeedsExplanation =
    track === 'media' &&
    (parseYesNo(answers.media_attend_conference) === 'No' ||
      parseYesNo(answers.media_attend_orientation) === 'No');

  const renderQuestionCard = (q: IntakeQuestion, idx: number) => {
    const qNum = q.number ?? 11 + idx;
    const val = answers[q.id] ?? '';
    const wc = wordCount(val);
    const hasWordMinimum = q.kind !== 'yes_no' && q.minWords > 1;
    const wordRatio = hasWordMinimum ? Math.min(1, wc / q.minWords) : 0;
    const isMet =
      q.kind === 'yes_no'
        ? Boolean(parseYesNo(val))
        : q.id === 'media_anything_else' && mediaScheduleNeedsExplanation
          ? wc >= 3
          : wc >= q.minWords;

    const needsMediaScheduleExplanation =
      q.id === 'media_anything_else' && mediaScheduleNeedsExplanation;

    const detailFieldId =
      q.id === 'security_allergies_has'
        ? 'security_allergies_details'
        : q.id === 'security_additional_info_has'
          ? 'security_additional_info_details'
          : null;
    const detailVal = detailFieldId ? answers[detailFieldId] ?? '' : '';
    const showConditionalDetail =
      detailFieldId !== null && parseYesNo(val) === 'Yes';

    const inputId = `q-${q.id}`;

    return (
      <article
        key={q.id}
        className={`border p-5 transition-colors duration-150 sm:p-6 ${
          fieldErrors[q.id]
            ? 'border-[#EF4444]/65 bg-[#190B10]/85'
            : isMet
              ? 'border-[#B89A62]/35 bg-[#040D1B]/85'
              : 'border-[#B89A62]/20 bg-[#040D1B]/70'
        }`}
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          <label
            htmlFor={q.kind === 'yes_no' ? undefined : inputId}
            className="block flex-1 font-sans text-sm font-medium leading-snug text-[#E8E1D2]"
          >
            <span className="mr-2 font-mono text-xs tabular-nums text-[#D5BD8B]">
              {track === 'security'
                ? `${qNum}.`
                : `${String(qNum).padStart(2, '0')}.`}
            </span>
            {q.label}{' '}
            <span className="text-[#83B5ED]" aria-hidden="true">
              *
            </span>
          </label>

          <div className="flex items-center gap-2.5">
            {q.confidentialMedical && (
              <span className="inline-flex items-center gap-1 border border-[#83B5ED]/35 bg-[#071426] px-2 py-0.5 font-mono text-[10px] tracking-[0.1em] text-[#83B5ED] uppercase">
                <Lock className="h-3 w-3" aria-hidden="true" />
                <span>Admin-Only</span>
              </span>
            )}

            {hasWordMinimum ? (
              <span
                className={`inline-flex items-center gap-1 font-mono text-[11px] tabular-nums ${
                  wc >= q.minWords ? 'text-[#86EFAC]' : 'text-[#D5BD8B]'
                }`}
              >
                {wc >= q.minWords && (
                  <Check className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                <span>
                  {wc} / {q.minWords} words
                </span>
              </span>
            ) : (
              isMet && (
                <span className="inline-flex items-center gap-1 font-mono text-[10.5px] text-[#86EFAC] uppercase">
                  <Check className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Answered</span>
                </span>
              )
            )}
          </div>
        </div>

        {q.hint && (
          <p className="mt-1.5 font-sans text-xs leading-relaxed text-[#E8E1D2]/62">
            {q.hint}
          </p>
        )}

        {q.confidentialMedical && (
          <p className="mt-1.5 font-mono text-[10.5px] text-[#83B5ED]/80">
            Privacy notice: Medical responses stay in memory for this session and
            are never stored in browser storage.
          </p>
        )}

        <AnimatePresence initial={false}>
          {needsMediaScheduleExplanation && (
            <motion.div
              initial={{ opacity: 0, y: -4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.2 }}
              className="mt-3 flex items-start gap-2 border border-[#FCD34D]/45 bg-[#1B1406] px-3.5 py-2.5 text-xs text-[#FCD34D]"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>
                You indicated you may miss part of the conference or
                orientation. Please explain your scheduling details below.
              </span>
            </motion.div>
          )}
        </AnimatePresence>

        {q.kind === 'yes_no' ? (
          <>
            <div className="mt-3.5 grid max-w-xs grid-cols-2 gap-2.5">
              {(['Yes', 'No'] as const).map((opt) => {
                const selected = parseYesNo(val) === opt;
                return (
                  <button
                    key={opt}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => onUpdateAnswer(q.id, opt)}
                    className={`atlas-tactile flex min-h-[44px] items-center justify-center gap-2 border px-4 py-2 text-center font-sans text-xs font-semibold tracking-[0.08em] uppercase transition-colors duration-150 ${
                      selected
                        ? 'border-[#D5BD8B] bg-[#132949] text-[#F0DFB8]'
                        : 'border-[#B89A62]/25 bg-[#030914] text-[#E8E1D2]/75 hover:border-[#83B5ED]/60 hover:text-[#E8E1D2]'
                    }`}
                  >
                    {selected && (
                      <Check className="h-3.5 w-3.5 text-[#D5BD8B]" aria-hidden="true" />
                    )}
                    <span>{opt}</span>
                  </button>
                );
              })}
            </div>

            {showConditionalDetail && detailFieldId && (
              <div className="mt-4 border-t border-[#B89A62]/20 pt-4">
                <label
                  htmlFor={`q-${detailFieldId}`}
                  className="block font-mono text-[11px] tracking-[0.14em] text-[#83B5ED] uppercase"
                >
                  {detailFieldId === 'security_allergies_details'
                    ? 'Please explain your allergies or accommodations *'
                    : 'Please share your inquiry or additional information *'}
                </label>
                <textarea
                  id={`q-${detailFieldId}`}
                  rows={3}
                  value={detailVal}
                  onChange={(e) => onUpdateAnswer(detailFieldId, e.target.value)}
                  placeholder={
                    detailFieldId === 'security_allergies_details'
                      ? 'List any food, environmental, or medication allergies...'
                      : 'Enter your question or any additional details for the Security Directorate...'
                  }
                  className={INPUT_CLS}
                />
                {fieldErrors[detailFieldId] && (
                  <p role="alert" className="mt-1.5 text-xs text-[#FCA5A5]">
                    {fieldErrors[detailFieldId]}
                  </p>
                )}
              </div>
            )}
          </>
        ) : (
          <>
            <textarea
              id={inputId}
              rows={track === 'security' ? 4 : q.minWords >= 40 ? 5 : 3}
              required
              aria-required="true"
              value={val}
              onChange={(e) => onUpdateAnswer(q.id, e.target.value)}
              placeholder={q.placeholder}
              className={INPUT_CLS}
            />
            {hasWordMinimum && (
              <div
                aria-hidden="true"
                className="mt-2 h-[2px] w-full overflow-hidden bg-[#263D59]/55"
              >
                <div
                  className={`h-full origin-left transition-transform duration-200 ${
                    wc >= q.minWords ? 'bg-[#86EFAC]' : 'bg-[#D5BD8B]'
                  }`}
                  style={{ transform: `scaleX(${wordRatio})` }}
                />
              </div>
            )}
          </>
        )}

        {fieldErrors[q.id] && (
          <p role="alert" className="mt-2 text-xs text-[#FCA5A5]">
            {fieldErrors[q.id]}
          </p>
        )}
      </article>
    );
  };

  return (
    <div className="space-y-6">
      {/* Stage Header */}
      <div className="flex flex-wrap items-end justify-between gap-3 border-b border-[#B89A62]/20 pb-4">
        <div>
          <p className="font-mono text-[10.5px] tracking-[0.18em] text-[#83B5ED] uppercase">
            Step 2 of 5 · {trackTitle} Application
          </p>
          <h3 className="mt-1 font-display text-2xl font-medium text-[#E8E1D2] sm:text-3xl">
            {trackTitle} Department Questions
          </h3>
        </div>

        <span
          className={`font-mono text-[11px] tabular-nums ${
            progress.done === progress.total ? 'text-[#86EFAC]' : 'text-[#D5BD8B]'
          }`}
        >
          {progress.done} / {progress.total} completed
        </span>
      </div>

      {/* Team-Specific Prompts */}
      <div className="space-y-4">
        {questions.map((q, idx) => renderQuestionCard(q, idx))}
      </div>

      {/* Bottom Step Navigation */}
      <div className="sticky bottom-0 z-20 -mx-1 flex flex-wrap items-center justify-between gap-3 border-t border-[#B89A62]/25 bg-[#050E1C]/95 px-1 pt-4 pb-2 backdrop-blur-sm sm:static sm:mx-0 sm:bg-transparent sm:px-0 sm:pt-5 sm:pb-0 sm:backdrop-blur-none safe-pb">
        <button
          type="button"
          onClick={onBack}
          className="atlas-tactile inline-flex min-h-[44px] items-center gap-2 border border-[#B89A62]/30 bg-[#040D1B] px-4 py-2.5 font-sans text-xs font-semibold tracking-[0.08em] text-[#E8E1D2]/85 uppercase hover:border-[#83B5ED]/60 hover:text-white"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Personal Info</span>
        </button>

        <button
          type="button"
          disabled={!trackOpen}
          onClick={onContinue}
          className="atlas-btn-gold inline-flex min-h-[44px] flex-1 items-center justify-center gap-2.5 bg-[#0D1E36] px-6 py-3 font-sans text-xs font-semibold tracking-[0.1em] text-[#F0DFB8] uppercase disabled:cursor-not-allowed disabled:opacity-40 sm:flex-initial"
        >
          <span>Continue to Supporting Info</span>
          <ArrowRight className="atlas-btn-arrow h-4 w-4 text-[#D5BD8B]" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
};
