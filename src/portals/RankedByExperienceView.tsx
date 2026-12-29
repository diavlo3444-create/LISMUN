import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { Award, RefreshCw, Search, X } from 'lucide-react';
import { SecureAttachmentGallery } from '../client/components/SecureAttachmentGallery';
import {
  EmptyState,
  LoadingSkeleton,
  MetricLedger,
  PortalPageHeader,
  StatusLabel,
} from '../client/components/UiPrimitives';
import {
  rankApplicationsByExperience,
  type ExperienceCategoryScore,
  type RankedApplicantResult,
} from '../shared/experienceRanking';
import {
  formatApplicationAnswersForReview,
  formatMedicalDisclosureSummary,
} from '../shared/intake';
import { formatDepartmentDisplayName } from '../shared/permissions';
import type { ConferenceApplication } from '../shared/types';

export interface RankedByExperienceViewProps {
  apps: ConferenceApplication[];
  loading: boolean;
  error?: string | null;
  isAdmin: boolean;
  deptSlug?: string;
  canViewMedical: boolean;
  canReviewCertificates?: boolean;
  onRefresh: () => void | Promise<void>;
  onSilentRefresh?: () => void | Promise<void>;
  onOpenFullReview?: (app: ConferenceApplication) => void;
}

const POLL_INTERVAL_MS = 30_000;

function scoreBarColor(score: number, maxScore: number): string {
  const ratio = maxScore > 0 ? score / maxScore : 0;
  if (ratio >= 0.6) return 'bg-[#86EFAC]';
  if (ratio >= 0.3) return 'bg-[#D5BD8B]';
  if (ratio > 0) return 'bg-[#83B5ED]';
  return 'bg-[#263D59]';
}

function tierBadgeClass(tier: RankedApplicantResult['experienceTier']): string {
  switch (tier) {
    case 'strong':
      return 'border-[#16A34A]/55 bg-[#05140E] text-[#86EFAC]';
    case 'moderate':
      return 'border-[#D5BD8B]/55 bg-[#1B160C] text-[#D5BD8B]';
    case 'limited':
      return 'border-[#83B5ED]/45 bg-[#081526] text-[#83B5ED]';
    default:
      return 'border-[#263D59] bg-[#030914] text-[#9EB0C5]';
  }
}

export const RankedByExperienceView: React.FC<RankedByExperienceViewProps> = ({
  apps,
  loading,
  error,
  isAdmin,
  deptSlug,
  canViewMedical,
  onRefresh,
  onSilentRefresh,
  onOpenFullReview,
}) => {
  const [search, setSearch] = useState('');
  const [deptFilter, setDeptFilter] = useState('all');
  const [typeFilter, setTypeFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [tierFilter, setTierFilter] = useState<
    'all' | 'strong' | 'moderate' | 'limited' | 'insufficient'
  >('all');
  const [certFilter, setCertFilter] = useState<'all' | 'has_certs' | 'no_certs'>('all');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    const triggerSilent = onSilentRefresh || onRefresh;
    if (!triggerSilent) return;

    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        void triggerSilent();
      }
    }, POLL_INTERVAL_MS);

    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        void triggerSilent();
      }
    };

    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [onSilentRefresh, onRefresh]);

  const rankedAll = useMemo(() => rankApplicationsByExperience(apps), [apps]);

  const rejectedCount = useMemo(
    () => apps.filter((a) => a.status === 'rejected').length,
    [apps]
  );

  const availableDepartments = useMemo(() => {
    const set = new Set<string>();
    for (const item of rankedAll) {
      const key = item.application.department_slug || item.application.application_type;
      if (key) set.add(key);
    }
    return Array.from(set).sort();
  }, [rankedAll]);

  const availableTypes = useMemo(() => {
    const set = new Set<string>();
    for (const item of rankedAll) {
      if (item.application.application_type) set.add(item.application.application_type);
    }
    return Array.from(set).sort();
  }, [rankedAll]);

  const availableStatuses = useMemo(() => {
    const set = new Set<string>();
    for (const item of rankedAll) {
      if (item.application.status) set.add(item.application.status);
    }
    return Array.from(set).sort();
  }, [rankedAll]);

  const filteredRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rankedAll.filter((entry) => {
      const app = entry.application;
      if (deptFilter !== 'all' && (app.department_slug || app.application_type) !== deptFilter) {
        return false;
      }
      if (typeFilter !== 'all' && app.application_type !== typeFilter) return false;
      if (statusFilter !== 'all' && app.status !== statusFilter) return false;
      if (tierFilter !== 'all' && entry.experienceTier !== tierFilter) return false;
      if (certFilter === 'has_certs' && entry.totalUploadedCertCount === 0) return false;
      if (certFilter === 'no_certs' && entry.totalUploadedCertCount > 0) return false;

      if (!q) return true;
      const haystack = [
        app.applicant_name,
        app.email,
        app.application_code,
        app.application_type,
        app.department_slug,
        entry.experienceSummary,
        entry.achievements.join(' '),
        entry.leadershipPositions.join(' '),
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [rankedAll, search, deptFilter, typeFilter, statusFilter, tierFilter, certFilter]);

  const selectedEntry = useMemo(
    () => (selectedId ? rankedAll.find((r) => r.application.id === selectedId) || null : null),
    [rankedAll, selectedId]
  );

  useEffect(() => {
    if (!selectedEntry) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSelectedId(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selectedEntry]);

  const handleManualRefresh = async () => {
    setRefreshing(true);
    try {
      await onRefresh();
    } finally {
      setRefreshing(false);
    }
  };

  const totalUploadedCerts = rankedAll.reduce((sum, r) => sum + r.totalUploadedCertCount, 0);
  const insufficientCount = rankedAll.filter((r) => r.insufficientInfo).length;
  const topScore = rankedAll.find((r) => !r.insufficientInfo)?.totalScore ?? 0;

  return (
    <div className="space-y-6">
      <PortalPageHeader
        kicker={
          isAdmin
            ? 'Automatic Ranking · All Departments'
            : `Department Ranking · ${(deptSlug || 'scoped').toUpperCase()}`
        }
        title="Ranked by Experience"
        subtitle={
          rejectedCount > 0
            ? `Uploaded certificates and written experience are scored automatically on submission (${rejectedCount} rejected applicant${rejectedCount === 1 ? '' : 's'} excluded). Click any applicant to view their score breakdown and full application.`
            : 'Uploaded certificates and written experience are scored automatically on submission. Click any applicant to view their score breakdown and full application.'
        }
        actions={
          <button
            type="button"
            onClick={() => void handleManualRefresh()}
            disabled={refreshing}
            className="portal-btn-secondary inline-flex items-center gap-2 whitespace-nowrap disabled:opacity-60"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? 'animate-spin' : ''}`} />
            Refresh Rankings
          </button>
        }
      />

      <MetricLedger
        items={[
          {
            label: 'Active Ranked',
            value: rankedAll.length,
            accent: 'gold',
            detail:
              rejectedCount > 0
                ? `${rejectedCount} rejected excluded`
                : 'Ranked automatically on submit',
          },
          {
            label: 'Highest Score',
            value: rankedAll.length > 0 && !rankedAll[0].insufficientInfo ? `${topScore} / 100` : '—',
            accent: 'default',
            detail: '70 pts proof · 30 pts written',
          },
          {
            label: 'Certificates',
            value: totalUploadedCerts,
            accent: 'green',
            detail: 'Uploaded across ranked applicants',
          },
          {
            label: 'Insufficient Information',
            value: insufficientCount,
            accent: insufficientCount > 0 ? 'amber' : 'default',
            detail: 'Placed last automatically',
          },
        ]}
      />

      {/* Filters */}
      <div className="portal-surface grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-6">
        <label className="relative flex items-center sm:col-span-2">
          <Search className="pointer-events-none absolute left-3 h-3.5 w-3.5 text-[#B89A62]/70" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search name, code, position, or summary..."
            className="portal-input pl-9"
          />
        </label>

        {isAdmin && availableDepartments.length > 1 && (
          <select
            value={deptFilter}
            onChange={(e) => setDeptFilter(e.target.value)}
            className="portal-select"
            aria-label="Filter by department"
          >
            <option value="all">All Departments</option>
            {availableDepartments.map((d) => (
              <option key={d} value={d}>
                {d.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase())}
              </option>
            ))}
          </select>
        )}

        {availableTypes.length > 1 && (
          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
            className="portal-select"
            aria-label="Filter by application type"
          >
            <option value="all">All Types</option>
            {availableTypes.map((t) => (
              <option key={t} value={t}>
                {t.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase())}
              </option>
            ))}
          </select>
        )}

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="portal-select"
          aria-label="Filter by application status"
        >
          <option value="all">All Active Statuses</option>
          {availableStatuses.map((st) => (
            <option key={st} value={st}>
              {st.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase())}
            </option>
          ))}
        </select>

        <select
          value={certFilter}
          onChange={(e) =>
            setCertFilter(e.target.value as 'all' | 'has_certs' | 'no_certs')
          }
          className="portal-select"
          aria-label="Filter by certificates"
        >
          <option value="all">All Certificate States</option>
          <option value="has_certs">Has Certificates</option>
          <option value="no_certs">No Certificates</option>
        </select>

        <select
          value={tierFilter}
          onChange={(e) =>
            setTierFilter(
              e.target.value as 'all' | 'strong' | 'moderate' | 'limited' | 'insufficient'
            )
          }
          className="portal-select"
          aria-label="Filter by experience level"
        >
          <option value="all">All Experience Levels</option>
          <option value="strong">Strong (60–100)</option>
          <option value="moderate">Moderate (30–59)</option>
          <option value="limited">Limited (1–29)</option>
          <option value="insufficient">Insufficient Information</option>
        </select>
      </div>

      {/* Ranking Table */}
      {loading && apps.length === 0 ? (
        <LoadingSkeleton rows={6} />
      ) : error ? (
        <EmptyState
          title="Unable to Load Applicants"
          description={`The applications request failed: ${error}`}
        />
      ) : filteredRows.length === 0 ? (
        <EmptyState
          title="No Matching Ranked Applicants"
          description={
            rankedAll.length === 0
              ? 'There are currently no active (non-rejected) applications available in your scope.'
              : 'Adjust your search or filters to view ranked applicants.'
          }
        />
      ) : (
        <div className="portal-surface overflow-x-auto">
          <table className="w-full min-w-[1080px] border-collapse text-left font-sans text-xs">
            <thead>
              <tr className="border-b border-[#263D59]/75 bg-[#030914]/75 font-mono text-[10px] tracking-[0.14em] text-[#B89A62] uppercase">
                <th className="w-16 px-4 py-3.5">Rank</th>
                <th className="px-4 py-3.5">Applicant</th>
                <th className="px-4 py-3.5">Department</th>
                <th className="w-36 px-4 py-3.5">Score</th>
                <th className="w-32 px-4 py-3.5">Certificates</th>
                <th className="min-w-[210px] px-4 py-3.5">Experience Summary</th>
                <th className="min-w-[190px] px-4 py-3.5">Leadership &amp; Achievements</th>
                <th className="px-4 py-3.5">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#263D59]/50">
              {filteredRows.map((entry) => {
                const a = entry.application;
                return (
                  <tr
                    key={a.id}
                    onClick={() => setSelectedId(a.id)}
                    className="cursor-pointer transition-colors hover:bg-[#071426]/80"
                  >
                    <td className="px-4 py-3.5 align-top">
                      <span
                        className={`inline-flex min-w-[2.25rem] items-center justify-center border px-2 py-0.5 font-mono text-[11px] tabular-nums ${
                          entry.insufficientInfo
                            ? 'border-[#263D59] bg-[#030914] text-[#9EB0C5]'
                            : entry.rank <= 3
                              ? 'border-[#D5BD8B]/70 bg-[#1B160C] text-[#F3EDE0]'
                              : 'border-[#263D59]/80 bg-[#050E1C] text-[#D5BD8B]'
                        }`}
                      >
                        #{entry.rank}
                      </span>
                    </td>
                    <td className="px-4 py-3.5 align-top">
                      <p className="font-medium text-[#F3EDE0]">{a.applicant_name}</p>
                      <p className="mt-0.5 font-mono text-[10px] tabular-nums text-[#D5BD8B]/85">
                        {a.application_code} · <span className="capitalize">{a.application_type}</span>
                      </p>
                      <p className="mt-0.5 text-[11px] text-[#E8E1D2]/55">{a.email}</p>
                    </td>
                    <td className="px-4 py-3.5 align-top text-[#E8E1D2]/85">
                      {formatDepartmentDisplayName(a.application_type, a.position)}
                    </td>
                    <td className="px-4 py-3.5 align-top">
                      {entry.insufficientInfo ? (
                        <span className="inline-flex border border-[#263D59] bg-[#030914] px-2 py-0.5 font-mono text-[10px] tracking-[0.06em] text-[#9EB0C5] uppercase">
                          N/A
                        </span>
                      ) : (
                        <div className="space-y-1.5">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-mono text-xs font-medium tabular-nums text-[#F3EDE0]">
                              {entry.totalScore} / 100
                            </span>
                            <span
                              className={`border px-1.5 py-0.5 font-mono text-[9px] tracking-[0.1em] uppercase ${tierBadgeClass(entry.experienceTier)}`}
                            >
                              {entry.experienceTier}
                            </span>
                          </div>
                          <div className="h-1.5 w-full bg-[#030914]">
                            <div
                              className={`h-full transition-all ${scoreBarColor(entry.totalScore, 100)}`}
                              style={{ width: `${Math.min(100, entry.totalScore)}%` }}
                            />
                          </div>
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3.5 align-top">
                      {entry.totalUploadedCertCount === 0 ? (
                        <span className="font-mono text-[10px] text-[#9EB0C5]">None</span>
                      ) : (
                        <span className="font-mono text-xs font-medium tabular-nums text-[#D5BD8B]">
                          {entry.totalUploadedCertCount}{' '}
                          {entry.totalUploadedCertCount === 1 ? 'certificate' : 'certificates'}
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3.5 align-top leading-relaxed">
                      {entry.insufficientInfo ? (
                        <span className="italic text-[#9EB0C5]">Insufficient Information</span>
                      ) : (
                        <span className="text-[#E8E1D2]/85">{entry.experienceSummary}</span>
                      )}
                    </td>
                    <td className="px-4 py-3.5 align-top">
                      {entry.insufficientInfo || entry.achievements.length === 0 ? (
                        <span className="italic text-[#9EB0C5]">Insufficient Information</span>
                      ) : (
                        <div className="flex flex-wrap gap-1">
                          {entry.achievements.slice(0, 3).map((item) => (
                            <span
                              key={item}
                              className="border border-[#263D59]/75 bg-[#030914]/90 px-2 py-0.5 font-mono text-[10px] text-[#E8E1D2]/80"
                            >
                              {item}
                            </span>
                          ))}
                          {entry.achievements.length > 3 && (
                            <span className="px-1 py-0.5 font-mono text-[10px] text-[#D5BD8B]">
                              +{entry.achievements.length - 3} more
                            </span>
                          )}
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3.5 align-top">
                      <StatusLabel status={a.status} />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Applicant Details Modal */}
      {selectedEntry &&
        createPortal(
          <div
            className="fixed inset-0 z-[75] flex items-center justify-center bg-[#02060D]/85 p-4 backdrop-blur-sm"
            role="dialog"
            aria-modal="true"
            aria-label={`Experience ranking details for ${selectedEntry.application.applicant_name}`}
            onClick={() => setSelectedId(null)}
          >
            <div
              className="relative max-h-[92vh] w-full max-w-5xl overflow-y-auto border border-[#263D59] bg-[#050E1C] p-6 text-[#E8E1D2] shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              {(() => {
                const app = selectedEntry.application;
                const allowMedical =
                  canViewMedical && (isAdmin || app.application_type !== 'volunteers');
                const formattedAnswers = formatApplicationAnswersForReview(app, {
                  includeMedical: allowMedical,
                });
                const categories: ExperienceCategoryScore[] = [
                  selectedEntry.breakdown.uploadedCertificates,
                  selectedEntry.breakdown.leadership,
                  selectedEntry.breakdown.additionalProof,
                  selectedEntry.breakdown.writtenExperience,
                ];

                return (
                  <div className="space-y-6">
                    {/* Header */}
                    <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#263D59]/65 pb-4">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="inline-flex items-center gap-1 border border-[#D5BD8B]/65 bg-[#1B160C] px-2.5 py-0.5 font-mono text-[11px] tabular-nums text-[#F3EDE0]">
                            <Award className="h-3 w-3 text-[#D5BD8B]" />
                            Rank #{selectedEntry.rank}
                          </span>
                          <StatusLabel status={app.status} />
                          <span
                            className={`border px-2 py-0.5 font-mono text-[10px] tracking-[0.12em] uppercase ${tierBadgeClass(selectedEntry.experienceTier)}`}
                          >
                            {selectedEntry.insufficientInfo
                              ? 'Insufficient Information'
                              : `${selectedEntry.totalScore} / 100 · ${selectedEntry.experienceTier}`}
                          </span>
                          <span className="border border-[#D5BD8B]/45 bg-[#1B160C] px-2 py-0.5 font-mono text-[10px] tabular-nums text-[#D5BD8B]">
                            {selectedEntry.totalUploadedCertCount}{' '}
                            {selectedEntry.totalUploadedCertCount === 1
                              ? 'Certificate'
                              : 'Certificates'}
                          </span>
                        </div>
                        <h3 className="mt-2 font-display text-3xl text-[#F3EDE0]">
                          {app.applicant_name}
                        </h3>
                        <p className="mt-1 font-mono text-[11px] tabular-nums text-[#D5BD8B]">
                          {app.application_code} ·{' '}
                          {formatDepartmentDisplayName(app.application_type, app.position)} ·{' '}
                          {app.email}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setSelectedId(null)}
                        className="border border-[#263D59] p-2 text-[#E8E1D2]/70 transition-colors hover:border-[#D5BD8B] hover:text-[#F3EDE0]"
                        aria-label="Close applicant details"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </div>

                    {/* Score Breakdown */}
                    <section className="space-y-3 border border-[#263D59]/65 bg-[#030914]/80 p-4">
                      <div className="flex flex-wrap items-baseline justify-between gap-2">
                        <p className="font-mono text-[10px] tracking-[0.16em] text-[#B89A62] uppercase">
                          Experience Score Breakdown
                        </p>
                        <p className="font-mono text-xs tabular-nums text-[#F3EDE0]">
                          {selectedEntry.insufficientInfo
                            ? 'Insufficient Information'
                            : `Total: ${selectedEntry.totalScore} / 100`}
                        </p>
                      </div>

                      <div className="grid gap-3 md:grid-cols-2">
                        {categories.map((cat) => (
                          <div
                            key={cat.key}
                            className="border border-[#263D59]/50 bg-[#050E1C]/85 p-3"
                          >
                            <div className="flex items-center justify-between gap-2 text-xs">
                              <span className="font-medium text-[#F3EDE0]">{cat.label}</span>
                              <span className="font-mono text-[11px] tabular-nums text-[#D5BD8B]">
                                {cat.score} / {cat.maxScore}
                              </span>
                            </div>
                            <div className="mt-2 h-1.5 w-full bg-[#030914]">
                              <div
                                className={`h-full ${scoreBarColor(cat.score, cat.maxScore)}`}
                                style={{
                                  width: `${cat.maxScore > 0 ? Math.min(100, (cat.score / cat.maxScore) * 100) : 0}%`,
                                }}
                              />
                            </div>
                            {cat.matchedEvidence.length > 0 ? (
                              <div className="mt-2 flex flex-wrap gap-1">
                                {cat.matchedEvidence.map((ev) => (
                                  <span
                                    key={ev}
                                    className="border border-[#263D59]/80 bg-[#030914] px-1.5 py-0.5 font-mono text-[10px] text-[#E8E1D2]/85"
                                  >
                                    {ev}
                                  </span>
                                ))}
                              </div>
                            ) : (
                              <p className="mt-2 text-[11px] italic text-[#9EB0C5]">
                                No matching evidence found
                              </p>
                            )}
                          </div>
                        ))}
                      </div>
                    </section>

                    {/* Why This Ranking */}
                    <section className="space-y-2 border border-[#263D59]/65 bg-[#030914]/80 p-4">
                      <p className="font-mono text-[10px] tracking-[0.16em] text-[#B89A62] uppercase">
                        Why This Ranking
                      </p>
                      <ul className="space-y-1.5 text-xs leading-relaxed text-[#E8E1D2]/90">
                        {selectedEntry.rankingReasons.map((reason, idx) => (
                          <li key={idx} className="flex gap-2">
                            <span className="mt-1.5 h-1.5 w-1.5 shrink-0 bg-[#D5BD8B]" />
                            <span>{reason}</span>
                          </li>
                        ))}
                      </ul>
                    </section>

                    {/* Complete Original Application */}
                    <section className="space-y-4 border border-[#263D59]/65 bg-[#030914]/70 p-4">
                      <p className="font-mono text-[10px] tracking-[0.16em] text-[#B89A62] uppercase">
                        Complete Original Application
                      </p>

                      <div className="grid gap-3 text-xs sm:grid-cols-2">
                        <p>
                          <span className="font-mono text-[10px] text-[#B89A62] uppercase">
                            Email:{' '}
                          </span>
                          <span>{app.email}</span>
                        </p>
                        <p>
                          <span className="font-mono text-[10px] text-[#B89A62] uppercase">
                            Phone:{' '}
                          </span>
                          <span className="font-mono">{app.phone || 'N/A'}</span>
                        </p>
                        <p>
                          <span className="font-mono text-[10px] text-[#B89A62] uppercase">
                            {app.application_type === 'security'
                              ? "Guardian's Phone: "
                              : 'Emergency Phone: '}
                          </span>
                          <span className="font-mono">{app.emergency_phone || 'N/A'}</span>
                        </p>
                        <p>
                          <span className="font-mono text-[10px] text-[#B89A62] uppercase">
                            Emergency Relationship:{' '}
                          </span>
                          <span>{app.emergency_contact_relationship || 'Not specified'}</span>
                        </p>
                        <p>
                          <span className="font-mono text-[10px] text-[#B89A62] uppercase">
                            Institution:{' '}
                          </span>
                          <span>{app.institution || 'N/A'}</span>
                        </p>
                        <p>
                          <span className="font-mono text-[10px] text-[#B89A62] uppercase">
                            Grade / Age:{' '}
                          </span>
                          <span>
                            {app.grade_or_year || 'N/A'}
                            {app.age ? ` (Age ${app.age})` : ''}
                          </span>
                        </p>
                        <p>
                          <span className="font-mono text-[10px] text-[#B89A62] uppercase">
                            Gender:{' '}
                          </span>
                          <span className="capitalize">{app.gender || 'N/A'}</span>
                        </p>
                        <p>
                          <span className="font-mono text-[10px] text-[#B89A62] uppercase">
                            Submitted:{' '}
                          </span>
                          <span className="font-mono">
                            {app.created_at ? new Date(app.created_at).toLocaleString() : 'N/A'}
                          </span>
                        </p>
                      </div>

                      {allowMedical && (() => {
                        const medical = formatMedicalDisclosureSummary(app);
                        return (
                          <div className="border border-[#DC2626]/45 bg-[#16080D]/80 p-3.5 text-xs">
                            <p className="font-mono text-[10px] tracking-[0.16em] text-[#FCA5A5] uppercase">
                              Medical Conditions &amp; Disclosures
                            </p>
                            <p className="mt-1.5 break-words whitespace-pre-wrap leading-relaxed text-[#E8E1D2]/85">
                              {medical.displayText}
                            </p>
                          </div>
                        );
                      })()}

                      {app.experience && (
                        <div className="border border-[#263D59]/50 bg-[#050E1C]/80 p-3.5 text-xs">
                          <p className="font-mono text-[10px] tracking-[0.14em] text-[#B89A62] uppercase">
                            Previous Experiences
                          </p>
                          <p className="mt-1 whitespace-pre-wrap leading-relaxed text-[#E8E1D2]/85">
                            {app.experience}
                          </p>
                        </div>
                      )}

                      {app.statement && (
                        <div className="border border-[#263D59]/50 bg-[#050E1C]/80 p-3.5 text-xs">
                          <p className="font-mono text-[10px] tracking-[0.14em] text-[#B89A62] uppercase">
                            Personal Statement
                          </p>
                          <p className="mt-1 whitespace-pre-wrap leading-relaxed text-[#E8E1D2]/85">
                            {app.statement}
                          </p>
                        </div>
                      )}

                      {formattedAnswers.length > 0 && (
                        <div className="space-y-2 border border-[#263D59]/50 bg-[#050E1C]/80 p-3.5 text-xs">
                          <p className="font-mono text-[10px] tracking-[0.14em] text-[#B89A62] uppercase">
                            Application Responses ({formattedAnswers.length})
                          </p>
                          <div className="divide-y divide-[#263D59]/40">
                            {formattedAnswers.map((item) => (
                              <div key={item.id} className="py-2 first:pt-0 last:pb-0">
                                <p className="font-medium text-[#D5BD8B]">
                                  {item.numberLabel ? `${item.numberLabel}. ` : ''}
                                  {item.questionLabel}
                                </p>
                                <p className="mt-1 whitespace-pre-wrap leading-relaxed text-[#E8E1D2]/90">
                                  {item.answerText}
                                </p>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}

                      {Array.isArray(app.attachments) && app.attachments.length > 0 && (
                        <SecureAttachmentGallery
                          applicationId={app.id}
                          attachments={app.attachments}
                        />
                      )}
                    </section>

                    <div className="flex flex-wrap items-center justify-end gap-3 border-t border-[#263D59]/65 pt-4">
                      {onOpenFullReview && (
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedId(null);
                            onOpenFullReview(app);
                          }}
                          className="portal-btn-primary"
                        >
                          Open in Applications Review
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setSelectedId(null)}
                        className="portal-btn-secondary"
                      >
                        Close
                      </button>
                    </div>
                  </div>
                );
              })()}
            </div>
          </div>,
          document.body
        )}
    </div>
  );
};
