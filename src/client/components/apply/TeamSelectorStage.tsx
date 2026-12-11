import React from 'react';
import { motion } from 'motion/react';
import {
  ArrowRight,
  Camera,
  Check,
  Clock,
  Feather,
  FileQuestion,
  Lock,
  ShieldCheck,
  UsersRound,
} from 'lucide-react';
import {
  TEAM_EXPERIENCES,
  countCompletedQuestions,
  isTrackOpen,
  type TeamExperienceMeta,
  type TeamTrack,
} from './trackCatalog';
import type { DepartmentRecord } from '../../../shared/types';

interface TeamSelectorStageProps {
  departments: DepartmentRecord[];
  settings: Record<string, unknown>;
  activeTrack: TeamTrack | null;
  answersByTrack: Record<TeamTrack, Record<string, string>>;
  onSelectTeam: (track: TeamTrack) => void;
}

const TRACK_ICONS: Record<TeamTrack, React.FC<{ className?: string }>> = {
  media: Camera,
  volunteers: UsersRound,
  press: Feather,
  security: ShieldCheck,
};

const containerVariants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: {
      staggerChildren: 0.06,
      delayChildren: 0.04,
    },
  },
};

const cardVariants = {
  hidden: { opacity: 0, y: 14 },
  visible: {
    opacity: 1,
    y: 0,
    transition: {
      duration: 0.34,
      ease: [0.16, 1, 0.3, 1] as const,
    },
  },
};

export const TeamSelectorStage: React.FC<TeamSelectorStageProps> = ({
  departments,
  settings,
  activeTrack,
  answersByTrack,
  onSelectTeam,
}) => {
  const openCount = TEAM_EXPERIENCES.filter((t) =>
    isTrackOpen(t.id, departments, settings)
  ).length;

  return (
    <div className="space-y-6">
      {/* Step 0 Masthead */}
      <div className="flex flex-col justify-between gap-4 border-b border-[#B89A62]/25 pb-5 sm:flex-row sm:items-end">
        <div>
          <p className="font-mono text-[11px] tracking-[0.22em] text-[#83B5ED] uppercase">
            Step 0 · Select Your Team
          </p>
          <h2 className="mt-2 font-display text-3xl font-medium text-[#E8E1D2] sm:text-4xl">
            Choose Your Organizing Directorate
          </h2>
          <p className="mt-1.5 max-w-2xl font-sans text-sm leading-relaxed text-[#E8E1D2]/72">
            Each organizing team operates its own dedicated application,
            qualifications, and department review. Select one open team below to
            begin your step-by-step application.
          </p>
        </div>

        <div className="shrink-0 border border-[#B89A62]/25 bg-[#040D1B] px-4 py-2.5">
          <p className="font-mono text-[10px] tracking-[0.18em] text-[#B89A62] uppercase">
            Intake Availability
          </p>
          <p className="mt-0.5 font-mono text-xs tabular-nums text-[#E8E1D2]">
            {openCount} of {TEAM_EXPERIENCES.length} teams open
          </p>
        </div>
      </div>

      {/* 4 Dedicated Team Cards */}
      <motion.div
        variants={containerVariants}
        initial="hidden"
        animate="visible"
        className="grid gap-5 md:grid-cols-2"
      >
        {TEAM_EXPERIENCES.map((item: TeamExperienceMeta) => {
          const Icon = TRACK_ICONS[item.id];
          const open = isTrackOpen(item.id, departments, settings);
          const isLastActive = activeTrack === item.id;
          const progress = countCompletedQuestions(
            item.id,
            answersByTrack[item.id] ?? {}
          );
          const hasSavedAnswers = Object.values(
            answersByTrack[item.id] ?? {}
          ).some((v) => String(v ?? '').trim().length > 0);

          return (
            <motion.article
              key={item.id}
              variants={cardVariants}
              whileHover={open ? { y: -3 } : undefined}
              transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
              className={`group relative flex flex-col justify-between border transition-colors duration-200 ${
                !open
                  ? 'border-[#263D59]/60 bg-[#040B16]/85 opacity-80'
                  : isLastActive
                    ? 'border-[#D5BD8B] bg-[radial-gradient(ellipse_85%_55%_at_90%_0%,rgba(131,181,237,0.11),transparent_62%),linear-gradient(165deg,rgba(13,30,54,0.96)_0%,rgba(6,17,34,0.98)_100%)] shadow-[0_20px_50px_-28px_rgba(0,0,0,0.85)]'
                    : 'border-[#B89A62]/30 bg-[radial-gradient(ellipse_85%_55%_at_90%_0%,rgba(131,181,237,0.065),transparent_62%),linear-gradient(165deg,rgba(10,24,46,0.94)_0%,rgba(5,14,28,0.97)_100%)] hover:border-[#D5BD8B]/70'
              }`}
            >
              {/* Top precision accent rule */}
              <div
                aria-hidden="true"
                className={`h-[2px] w-full transition-opacity duration-200 ${
                  !open
                    ? 'bg-[#263D59]/50'
                    : isLastActive
                      ? 'bg-gradient-to-r from-[#D5BD8B] via-[#83B5ED] to-transparent'
                      : 'bg-gradient-to-r from-[#B89A62]/65 to-transparent opacity-60 group-hover:opacity-100'
                }`}
              />

              <div className="flex flex-1 flex-col p-6 sm:p-7">
                {/* Card Header: Icon, Kicker, Status */}
                <div className="flex items-start justify-between gap-4">
                  <div className="flex items-start gap-3.5">
                    <div
                      className={`flex h-11 w-11 shrink-0 items-center justify-center border transition-colors duration-200 ${
                        open
                          ? 'border-[#B89A62]/45 bg-[#071426] text-[#D5BD8B] group-hover:border-[#D5BD8B]'
                          : 'border-[#263D59]/60 bg-[#030914] text-[#E8E1D2]/40'
                      }`}
                    >
                      <Icon className="h-5 w-5" aria-hidden="true" />
                    </div>
                    <div>
                      <p className="font-mono text-[10px] tracking-[0.18em] text-[#83B5ED] uppercase">
                        {item.index} · {item.roleScope}
                      </p>
                      <h3 className="mt-1 font-display text-3xl font-medium tracking-tight text-[#E8E1D2]">
                        {item.title}
                      </h3>
                    </div>
                  </div>

                  <div
                    className={`shrink-0 border px-2.5 py-1 font-mono text-[10px] tracking-[0.14em] uppercase ${
                      open
                        ? 'border-[#86EFAC]/35 bg-[#071F17]/75 text-[#86EFAC]'
                        : 'border-[#EF4444]/40 bg-[#250D12]/80 text-[#FCA5A5]'
                    }`}
                  >
                    {open ? 'Open' : 'Closed'}
                  </div>
                </div>

                {/* Short Tagline & Intro */}
                <p className="mt-4 font-sans text-sm font-medium text-[#F0DFB8]">
                  {item.tagline}
                </p>
                <p className="mt-1.5 font-sans text-xs leading-relaxed text-[#E8E1D2]/72">
                  {item.intro}
                </p>

                {/* Responsibilities & Requirements Preview */}
                <div className="mt-5 grid gap-4 border-t border-[#B89A62]/18 pt-4 sm:grid-cols-2">
                  <div>
                    <p className="font-mono text-[10px] tracking-[0.15em] text-[#B89A62] uppercase">
                      Responsibilities
                    </p>
                    <ul className="mt-2 space-y-1.5 text-xs leading-snug text-[#E8E1D2]/75">
                      {item.responsibilities.slice(0, 2).map((resp) => (
                        <li key={resp} className="flex items-start gap-2">
                          <span
                            aria-hidden="true"
                            className="mt-1.5 h-1 w-1 shrink-0 bg-[#D5BD8B]"
                          />
                          <span>{resp}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div>
                    <p className="font-mono text-[10px] tracking-[0.15em] text-[#83B5ED] uppercase">
                      Requirements
                    </p>
                    <ul className="mt-2 space-y-1.5 text-xs leading-snug text-[#E8E1D2]/75">
                      {item.requirements.slice(0, 2).map((req) => (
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
                </div>

                {/* Footer Metadata & Action CTA */}
                <div className="mt-6 flex flex-col gap-4 border-t border-[#B89A62]/20 pt-4 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex flex-wrap items-center gap-4 font-mono text-[11px] tabular-nums text-[#E8E1D2]/65">
                    <span className="inline-flex items-center gap-1.5">
                      <FileQuestion
                        className="h-3.5 w-3.5 text-[#D5BD8B]"
                        aria-hidden="true"
                      />
                      {item.questionCount} team{' '}
                      {item.questionCount === 1 ? 'question' : 'questions'}
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <Clock
                        className="h-3.5 w-3.5 text-[#83B5ED]"
                        aria-hidden="true"
                      />
                      {item.estimatedMinutes}
                    </span>
                  </div>

                  <button
                    type="button"
                    disabled={!open}
                    onClick={() => open && onSelectTeam(item.id)}
                    className={
                      open
                        ? 'atlas-btn-gold inline-flex min-h-[44px] w-full items-center justify-center gap-2.5 bg-[#0D1E36] px-5 py-2.5 font-sans text-xs font-semibold tracking-[0.1em] text-[#F0DFB8] uppercase sm:w-auto'
                        : 'inline-flex min-h-[44px] w-full cursor-not-allowed items-center justify-center gap-2 border border-[#263D59]/60 bg-[#030914] px-5 py-2.5 font-mono text-[11px] tracking-[0.1em] text-[#E8E1D2]/40 uppercase sm:w-auto'
                    }
                  >
                    {open ? (
                      <>
                        <span>
                          {hasSavedAnswers
                            ? `Continue ${item.title}`
                            : `Apply to ${item.title}`}
                        </span>
                        <ArrowRight
                          className="atlas-btn-arrow h-4 w-4 text-[#D5BD8B]"
                          aria-hidden="true"
                        />
                      </>
                    ) : (
                      <>
                        <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Applications Closed</span>
                      </>
                    )}
                  </button>
                </div>

                {hasSavedAnswers && (
                  <p className="mt-3 font-mono text-[10.5px] tabular-nums text-[#86EFAC]">
                    Draft saved for {item.title}: {progress.done} /{' '}
                    {progress.total} team questions answered
                  </p>
                )}
              </div>
            </motion.article>
          );
        })}
      </motion.div>
    </div>
  );
};
