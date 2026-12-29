import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  AlertTriangle,
  Award,
  CheckCircle2,
  Clock,
  Download,
  ExternalLink,
  Eye,
  FileSearch,
  FileText,
  Loader2,
  RefreshCw,
  RotateCcw,
  Search,
  ShieldAlert,
  Sparkles,
  X,
  XCircle,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { apiRequest, getAuthTokens } from '../client/api';
import { SecureAttachmentGallery } from '../client/components/SecureAttachmentGallery';
import {
  EmptyState,
  LoadingSkeleton,
  MetricLedger,
  PortalPageHeader,
  StatusLabel,
  useToast,
} from '../client/components/UiPrimitives';
import {
  rankApplicationsByExperience,
  type EvaluatedCertificateItem,
  type ExperienceCategoryScore,
  type RankedApplicantResult,
} from '../shared/experienceRanking';
import {
  formatApplicationAnswersForReview,
  formatMedicalDisclosureSummary,
} from '../shared/intake';
import { formatDepartmentDisplayName } from '../shared/permissions';
import type {
  CertificateDepartmentRelevance,
  CertificateReviewRecord,
  CertificateReviewStatus,
  ConferenceApplication,
} from '../shared/types';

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

function certStatusBadge(status: CertificateReviewStatus): { label: string; className: string } {
  switch (status) {
    case 'verified':
      return {
        label: 'Verified',
        className: 'border-[#16A34A]/65 bg-[#05140E] text-[#86EFAC]',
      };
    case 'rejected':
      return {
        label: 'Rejected',
        className: 'border-[#DC2626]/65 bg-[#1A080C] text-[#FCA5A5]',
      };
    case 'needs_review':
      return {
        label: 'Needs Review',
        className: 'border-[#D97706]/65 bg-[#1C1205] text-[#FCD34D]',
      };
    default:
      return {
        label: 'Unverified',
        className: 'border-[#263D59] bg-[#030914] text-[#B9C6D8]',
      };
  }
}

function relevanceBadge(rel: CertificateDepartmentRelevance | null | undefined): {
  label: string;
  className: string;
} {
  switch (rel) {
    case 'high':
      return { label: 'High Relevance', className: 'border-[#16A34A]/50 bg-[#05140E] text-[#86EFAC]' };
    case 'medium':
      return { label: 'Medium Relevance', className: 'border-[#D5BD8B]/50 bg-[#1B160C] text-[#D5BD8B]' };
    case 'low':
      return { label: 'Low Relevance', className: 'border-[#83B5ED]/45 bg-[#081526] text-[#83B5ED]' };
    case 'none':
      return { label: 'Not Relevant', className: 'border-[#DC2626]/45 bg-[#16080D] text-[#FCA5A5]' };
    default:
      return { label: 'Not Scanned', className: 'border-[#263D59] bg-[#030914] text-[#9EB0C5]' };
  }
}

function formatFlagLabel(flag: string): string {
  return flag.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
}

export const RankedByExperienceView: React.FC<RankedByExperienceViewProps> = ({
  apps,
  loading,
  error,
  isAdmin,
  deptSlug,
  canViewMedical,
  canReviewCertificates = false,
  onRefresh,
  onSilentRefresh,
  onOpenFullReview,
}) => {
  const { addToast } = useToast();

  const [search, setSearch] = useState('');
  const [deptFilter, setDeptFilter] = useState('all');
  const [typeFilter, setTypeFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [tierFilter, setTierFilter] = useState<'all' | 'strong' | 'moderate' | 'limited' | 'insufficient'>('all');
  const [certFilter, setCertFilter] = useState<'all' | 'has_verified' | 'has_unverified' | 'has_flagged' | 'no_certs'>('all');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  // Local immediate overlay of certificate reviews so UI recalculates instantaneously on review/analyze
  const [reviewOverrides, setReviewOverrides] = useState<Record<string, CertificateReviewRecord[]>>({});
  const [analyzingKey, setAnalyzingKey] = useState<string | null>(null); // storage_key or '__all__'
  const [savingReviewKey, setSavingReviewKey] = useState<string | null>(null);
  const [noteDrafts, setNoteDrafts] = useState<Record<string, string>>({});
  const [analysisError, setAnalysisError] = useState<string | null>(null);

  // Single-file authenticated preview lightbox
  const [previewTarget, setPreviewTarget] = useState<{
    applicationId: string;
    fileName: string;
    mimeType: string;
    blobUrl?: string;
    kind: 'image' | 'pdf' | 'unsupported';
    loading: boolean;
    error?: string;
  } | null>(null);
  const [previewZoom, setPreviewZoom] = useState(1);
  const previewUrlRef = useRef<string | null>(null);

  const closePreview = () => {
    if (previewUrlRef.current) {
      URL.revokeObjectURL(previewUrlRef.current);
      previewUrlRef.current = null;
    }
    setPreviewTarget(null);
    setPreviewZoom(1);
  };

  useEffect(() => {
    return () => {
      if (previewUrlRef.current) {
        URL.revokeObjectURL(previewUrlRef.current);
      }
    };
  }, []);

  // Silent background refresh so newly submitted or updated applications & reviews re-rank automatically.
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

  // Merge fresh server reviews with optimistic/latest mutation overrides
  const hydratedApps = useMemo(() => {
    return apps.map((app) => {
      const override = reviewOverrides[app.id];
      if (!override) return app;
      return { ...app, certificate_reviews: override };
    });
  }, [apps, reviewOverrides]);

  const rankedAll = useMemo(() => rankApplicationsByExperience(hydratedApps), [hydratedApps]);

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
      if (typeFilter !== 'all' && app.application_type !== typeFilter) {
        return false;
      }
      if (statusFilter !== 'all' && app.status !== statusFilter) {
        return false;
      }
      if (tierFilter !== 'all' && entry.experienceTier !== tierFilter) {
        return false;
      }
      if (certFilter === 'has_verified' && entry.verifiedCertCount === 0) return false;
      if (certFilter === 'has_unverified' && entry.unverifiedCertCount === 0 && entry.needsReviewCertCount === 0) return false;
      if (certFilter === 'has_flagged' && entry.flaggedCertCount === 0 && entry.duplicateCertCount === 0) return false;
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
        entry.verifiedLeadershipPositions.join(' '),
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

  // Close modals on Escape
  useEffect(() => {
    if (!selectedEntry && !previewTarget) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (previewTarget) closePreview();
        else setSelectedId(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selectedEntry, previewTarget]);

  const handleManualRefresh = async () => {
    setRefreshing(true);
    try {
      await onRefresh();
    } finally {
      setRefreshing(false);
    }
  };

  const openDocumentPreview = async (appId: string, item: EvaluatedCertificateItem) => {
    if (previewUrlRef.current) {
      URL.revokeObjectURL(previewUrlRef.current);
      previewUrlRef.current = null;
    }
    const ext = item.attachment.file_name.split('.').pop()?.toLowerCase() ?? '';
    const initialMime = (item.attachment.mime_type || '').toLowerCase();
    const initialKind =
      initialMime === 'application/pdf' || ext === 'pdf'
        ? 'pdf'
        : ['image/png', 'image/jpeg', 'image/jpg'].includes(initialMime) ||
            ['png', 'jpg', 'jpeg'].includes(ext)
          ? 'image'
          : 'unsupported';

    setPreviewZoom(1);
    setPreviewTarget({
      applicationId: appId,
      fileName: item.attachment.file_name,
      mimeType: initialMime,
      kind: initialKind,
      loading: true,
    });

    try {
      const { bearerToken, testSessionToken } = getAuthTokens();
      const headers: Record<string, string> = {};
      if (bearerToken) headers.Authorization = `Bearer ${bearerToken}`;
      if (testSessionToken) headers['X-Test-Session'] = testSessionToken;

      const url = `/api/applications/${encodeURIComponent(appId)}/attachment?storage_key=${encodeURIComponent(item.attachment.storage_key)}`;
      const resp = await fetch(url, { method: 'GET', headers, credentials: 'include' });
      if (!resp.ok) {
        const errJson = (await resp.json().catch(() => ({}))) as { message?: string };
        throw new Error(errJson.message || `Unable to open certificate (${resp.status}).`);
      }
      const blob = await resp.blob();
      if (!blob || blob.size === 0) {
        throw new Error('Uploaded file appears empty or unreadable.');
      }
      const resolvedMime = (blob.type || initialMime).toLowerCase();
      const resolvedKind =
        resolvedMime === 'application/pdf' || ext === 'pdf'
          ? 'pdf'
          : ['image/png', 'image/jpeg', 'image/jpg'].includes(resolvedMime) ||
              ['png', 'jpg', 'jpeg'].includes(ext)
            ? 'image'
            : 'unsupported';
      const blobUrl = URL.createObjectURL(blob);
      previewUrlRef.current = blobUrl;
      setPreviewTarget({
        applicationId: appId,
        fileName: item.attachment.file_name,
        mimeType: resolvedMime,
        blobUrl,
        kind: resolvedKind,
        loading: false,
      });
    } catch (err) {
      setPreviewTarget({
        applicationId: appId,
        fileName: item.attachment.file_name,
        mimeType: initialMime,
        kind: initialKind,
        loading: false,
        error: err instanceof Error ? err.message : 'Unable to open document.',
      });
    }
  };

  const handleAnalyzeCertificates = async (appId: string, storageKey?: string) => {
    setAnalysisError(null);
    setAnalyzingKey(storageKey || '__all__');
    try {
      const res = await apiRequest<{
        ok: boolean;
        certificate_reviews: CertificateReviewRecord[];
      }>(`/api/applications/${encodeURIComponent(appId)}/certificates/analyze`, {
        method: 'POST',
        body: storageKey ? { storage_key: storageKey } : {},
      });
      setReviewOverrides((prev) => ({ ...prev, [appId]: res.certificate_reviews || [] }));
      addToast(
        storageKey
          ? 'Certificate inspected. Review and mark Verified if authentic.'
          : 'Uploaded certificates inspected. Rankings updated.',
        'success'
      );
      if (onSilentRefresh) void onSilentRefresh();
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Unable to analyze uploaded certificates.';
      setAnalysisError(msg);
      addToast(msg, 'error');
    } finally {
      setAnalyzingKey(null);
    }
  };

  const handleReviewCertificate = async (
    appId: string,
    storageKey: string,
    reviewStatus: CertificateReviewStatus
  ) => {
    setSavingReviewKey(storageKey);
    try {
      const noteValue = noteDrafts[storageKey];
      const res = await apiRequest<{
        ok: boolean;
        certificate_reviews: CertificateReviewRecord[];
      }>(`/api/applications/${encodeURIComponent(appId)}/certificates/review`, {
        method: 'PATCH',
        body: {
          storage_key: storageKey,
          review_status: reviewStatus,
          ...(noteValue !== undefined ? { reviewer_notes: noteValue } : {}),
        },
      });
      setReviewOverrides((prev) => ({ ...prev, [appId]: res.certificate_reviews || [] }));
      addToast(
        `Document marked ${reviewStatus.replace(/_/g, ' ')}. Rankings recalculated.`,
        'success'
      );
      if (onSilentRefresh) void onSilentRefresh();
    } catch (err) {
      addToast(
        err instanceof Error ? err.message : 'Unable to save certificate review.',
        'error'
      );
    } finally {
      setSavingReviewKey(null);
    }
  };

  const totalVerifiedCerts = rankedAll.reduce((sum, r) => sum + r.verifiedCertCount, 0);
  const totalUnverifiedCerts = rankedAll.reduce(
    (sum, r) => sum + r.unverifiedCertCount + r.needsReviewCertCount,
    0
  );
  const insufficientCount = rankedAll.filter((r) => r.insufficientInfo).length;
  const topScore = rankedAll.find((r) => !r.insufficientInfo)?.totalScore ?? 0;

  return (
    <div className="space-y-6">
      <PortalPageHeader
        kicker={
          isAdmin
            ? 'Evidence-Based Admissions · All Departments'
            : `Department Evidence Ranking · ${(deptSlug || 'scoped').toUpperCase()}`
        }
        title="Ranked by Experience"
        subtitle={
          rejectedCount > 0
            ? `Prioritizes verified certificates, awards, and documented leadership over self-reported answers (${rejectedCount} rejected applicant${rejectedCount === 1 ? '' : 's'} excluded). Unverified uploads are not counted until reviewed.`
            : 'Prioritizes verified certificates, awards, and documented leadership over self-reported answers. Click any applicant to inspect files, run document analysis, and mark certificates Verified, Needs Review, or Rejected.'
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
            detail: rejectedCount > 0 ? `${rejectedCount} rejected excluded` : 'Highest verified proof first',
          },
          {
            label: 'Highest Score',
            value: rankedAll.length > 0 && !rankedAll[0].insufficientInfo ? `${topScore} / 100` : '—',
            accent: 'default',
            detail: '70% verified proof · 30% self-reported',
          },
          {
            label: 'Verified Certificates',
            value: totalVerifiedCerts,
            accent: 'green',
            detail: 'Duplicates excluded',
          },
          {
            label: 'Pending Verification',
            value: totalUnverifiedCerts,
            accent: totalUnverifiedCerts > 0 ? 'amber' : 'default',
            detail: `${insufficientCount} insufficient info`,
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
            setCertFilter(
              e.target.value as 'all' | 'has_verified' | 'has_unverified' | 'has_flagged' | 'no_certs'
            )
          }
          className="portal-select"
          aria-label="Filter by certificate status"
        >
          <option value="all">All Certificate States</option>
          <option value="has_verified">Has Verified Certs</option>
          <option value="has_unverified">Pending Review / Unverified</option>
          <option value="has_flagged">Flagged / Duplicates</option>
          <option value="no_certs">No Certificates Uploaded</option>
        </select>

        <select
          value={tierFilter}
          onChange={(e) =>
            setTierFilter(e.target.value as 'all' | 'strong' | 'moderate' | 'limited' | 'insufficient')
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
          <table className="w-full min-w-[1120px] border-collapse text-left font-sans text-xs">
            <thead>
              <tr className="border-b border-[#263D59]/75 bg-[#030914]/75 font-mono text-[10px] tracking-[0.14em] text-[#B89A62] uppercase">
                <th className="w-16 px-4 py-3.5">Rank</th>
                <th className="px-4 py-3.5">Applicant</th>
                <th className="px-4 py-3.5">Department</th>
                <th className="w-36 px-4 py-3.5">Score</th>
                <th className="w-40 px-4 py-3.5">Certificates</th>
                <th className="min-w-[210px] px-4 py-3.5">Evidence-Based Summary</th>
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
                    onClick={() => {
                      setAnalysisError(null);
                      setSelectedId(a.id);
                    }}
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
                        <span className="font-mono text-[10px] text-[#9EB0C5]">None uploaded</span>
                      ) : (
                        <div className="space-y-1">
                          <p className="font-mono text-[10px] tabular-nums text-[#86EFAC]">
                            {entry.verifiedCertCount} Verified
                          </p>
                          <p className="font-mono text-[10px] tabular-nums text-[#FCD34D]">
                            {entry.unverifiedCertCount} Unverified
                            {entry.needsReviewCertCount > 0 ? ` · ${entry.needsReviewCertCount} Review` : ''}
                          </p>
                          {(entry.duplicateCertCount > 0 || entry.rejectedCertCount > 0 || entry.flaggedCertCount > 0) && (
                            <p className="flex items-center gap-1 font-mono text-[10px] text-[#FCA5A5]">
                              <AlertTriangle className="h-3 w-3 shrink-0" />
                              {[
                                entry.duplicateCertCount > 0 ? `${entry.duplicateCertCount} dup` : '',
                                entry.rejectedCertCount > 0 ? `${entry.rejectedCertCount} rej` : '',
                                entry.flaggedCertCount > entry.duplicateCertCount ? 'flagged' : '',
                              ]
                                .filter(Boolean)
                                .join(' · ')}
                            </p>
                          )}
                        </div>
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
                          {entry.achievements.slice(0, 3).map((item) => {
                            const isVer = item.startsWith('Verified:');
                            return (
                              <span
                                key={item}
                                className={`border px-2 py-0.5 font-mono text-[10px] ${
                                  isVer
                                    ? 'border-[#16A34A]/50 bg-[#05140E] text-[#86EFAC]'
                                    : 'border-[#263D59]/75 bg-[#030914]/90 text-[#E8E1D2]/80'
                                }`}
                              >
                                {item}
                              </span>
                            );
                          })}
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

      {/* Applicant Details & Certificate Verification Modal */}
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
                  selectedEntry.breakdown.verifiedCertificates,
                  selectedEntry.breakdown.leadership,
                  selectedEntry.breakdown.otherVerifiedDocs,
                  selectedEntry.breakdown.selfReported,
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
                          <span className="border border-[#16A34A]/50 bg-[#05140E] px-2 py-0.5 font-mono text-[10px] text-[#86EFAC]">
                            {selectedEntry.verifiedCertCount} Verified
                          </span>
                          <span className="border border-[#D97706]/50 bg-[#1C1205] px-2 py-0.5 font-mono text-[10px] text-[#FCD34D]">
                            {selectedEntry.unverifiedCertCount} Unverified
                          </span>
                        </div>
                        <h3 className="mt-2 font-display text-3xl text-[#F3EDE0]">
                          {app.applicant_name}
                        </h3>
                        <p className="mt-1 font-mono text-[11px] tabular-nums text-[#D5BD8B]">
                          {app.application_code} · {formatDepartmentDisplayName(app.application_type, app.position)} · {app.email}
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

                    {/* Certificate Analysis & Verification Workbench */}
                    <section className="space-y-4 border border-[#B89A62]/45 bg-[#030914]/90 p-4">
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div>
                          <p className="font-mono text-[10px] tracking-[0.16em] text-[#D5BD8B] uppercase">
                            Uploaded Certificates &amp; Document Verification ({selectedEntry.totalUploadedCertCount})
                          </p>
                          <p className="mt-0.5 text-[11px] text-[#E8E1D2]/65">
                            Documents stay Unverified until reviewed. Only unique, Verified documents count toward verified experience scores.
                          </p>
                        </div>

                        {canReviewCertificates && selectedEntry.totalUploadedCertCount > 0 && (
                          <button
                            type="button"
                            disabled={analyzingKey !== null}
                            onClick={() => void handleAnalyzeCertificates(app.id)}
                            className="portal-btn-primary inline-flex items-center gap-2 whitespace-nowrap text-[10px] disabled:opacity-60"
                          >
                            {analyzingKey === '__all__' ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            ) : (
                              <Sparkles className="h-3.5 w-3.5" />
                            )}
                            {analyzingKey === '__all__'
                              ? 'Inspecting Files...'
                              : 'Analyze All Certificates'}
                          </button>
                        )}
                      </div>

                      {analysisError && (
                        <div className="flex items-start gap-2 border border-[#DC2626]/55 bg-[#1A080C] p-3 text-xs text-[#FCA5A5]">
                          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                          <span>{analysisError}</span>
                        </div>
                      )}

                      {selectedEntry.certificateItems.length === 0 ? (
                        <p className="border border-[#263D59]/60 bg-[#050E1C]/60 px-3.5 py-4 text-xs italic text-[#9EB0C5]">
                          No certificates or supporting proof files were uploaded with this application.
                        </p>
                      ) : (
                        <div className="space-y-3">
                          {selectedEntry.certificateItems.map((item) => {
                            const rev = item.review;
                            const status: CertificateReviewStatus = rev?.review_status || 'unverified';
                            const badge = certStatusBadge(status);
                            const rel = relevanceBadge(rev?.department_relevance);
                            const isBusy = savingReviewKey === item.attachment.storage_key;
                            const isScanning =
                              analyzingKey === item.attachment.storage_key ||
                              analyzingKey === '__all__';
                            const draftNote =
                              noteDrafts[item.attachment.storage_key] ?? rev?.reviewer_notes ?? '';

                            return (
                              <div
                                key={item.attachment.storage_key}
                                className="space-y-3 border border-[#263D59]/75 bg-[#050E1C] p-4"
                              >
                                <div className="flex flex-wrap items-start justify-between gap-3">
                                  <div className="min-w-0 space-y-1">
                                    <div className="flex flex-wrap items-center gap-1.5">
                                      <FileText className="h-4 w-4 shrink-0 text-[#D5BD8B]" />
                                      <span className="break-all font-sans text-sm font-medium text-[#F3EDE0]">
                                        {item.attachment.file_name}
                                      </span>
                                      <span className={`border px-2 py-0.5 font-mono text-[9px] tracking-[0.12em] uppercase ${badge.className}`}>
                                        {badge.label}
                                      </span>
                                      {item.effectiveDuplicate && (
                                        <span className="border border-[#DC2626]/65 bg-[#1A080C] px-2 py-0.5 font-mono text-[9px] tracking-[0.1em] text-[#FCA5A5] uppercase">
                                          Duplicate (0 pts)
                                        </span>
                                      )}
                                      {item.countedAsVerified && (
                                        <span className="border border-[#16A34A]/50 bg-[#05140E] px-2 py-0.5 font-mono text-[9px] tabular-nums text-[#86EFAC]">
                                          +{Math.round(item.scoreContribution)} pts
                                        </span>
                                      )}
                                    </div>
                                    <p className="font-mono text-[10px] text-[#9EB0C5]">
                                      {item.attachment.mime_type} · {Math.max(1, Math.round((item.attachment.size_bytes || 0) / 1024))} KB
                                      {rev?.reviewed_by_name && rev.reviewed_at
                                        ? ` · Reviewed by ${rev.reviewed_by_name} on ${new Date(rev.reviewed_at).toLocaleDateString()}`
                                        : ''}
                                    </p>
                                  </div>

                                  <div className="flex flex-wrap items-center gap-2">
                                    <button
                                      type="button"
                                      onClick={() => void openDocumentPreview(app.id, item)}
                                      className="inline-flex items-center gap-1.5 border border-[#83B5ED]/55 bg-[#081526] px-2.5 py-1.5 font-mono text-[10px] tracking-[0.1em] text-[#83B5ED] uppercase hover:border-[#83B5ED]"
                                    >
                                      <Eye className="h-3.5 w-3.5" />
                                      View File
                                    </button>
                                    {canReviewCertificates && (
                                      <button
                                        type="button"
                                        disabled={analyzingKey !== null}
                                        onClick={() =>
                                          void handleAnalyzeCertificates(
                                            app.id,
                                            item.attachment.storage_key
                                          )
                                        }
                                        className="inline-flex items-center gap-1.5 border border-[#B89A62]/55 bg-[#1B160C] px-2.5 py-1.5 font-mono text-[10px] tracking-[0.1em] text-[#D5BD8B] uppercase hover:border-[#D5BD8B] disabled:opacity-60"
                                      >
                                        {isScanning ? (
                                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                        ) : (
                                          <FileSearch className="h-3.5 w-3.5" />
                                        )}
                                        {rev?.analysis_status === 'analyzed' || rev?.analysis_status === 'unreadable'
                                          ? 'Re-Analyze'
                                          : 'Analyze'}
                                      </button>
                                    )}
                                  </div>
                                </div>

                                {/* Extracted Metadata */}
                                {rev && (rev.analysis_status === 'analyzed' || rev.analysis_status === 'unreadable') ? (
                                  <div className="space-y-2.5 border border-[#263D59]/55 bg-[#030914]/85 p-3 text-xs">
                                    <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
                                      <div>
                                        <p className="font-mono text-[9px] tracking-[0.12em] text-[#B89A62] uppercase">
                                          Certificate Type
                                        </p>
                                        <p className="mt-0.5 text-[#F3EDE0]">{item.typeLabel}</p>
                                      </div>
                                      <div>
                                        <p className="font-mono text-[9px] tracking-[0.12em] text-[#B89A62] uppercase">
                                          Event / Organization
                                        </p>
                                        <p className="mt-0.5 text-[#F3EDE0]">
                                          {rev.event_or_org || 'Not stated'}
                                        </p>
                                      </div>
                                      <div>
                                        <p className="font-mono text-[9px] tracking-[0.12em] text-[#B89A62] uppercase">
                                          Achievement / Position
                                        </p>
                                        <p className="mt-0.5 text-[#F3EDE0]">
                                          {rev.achievement_or_position || 'Not stated'}
                                        </p>
                                      </div>
                                      <div>
                                        <p className="font-mono text-[9px] tracking-[0.12em] text-[#B89A62] uppercase">
                                          Date
                                        </p>
                                        <p className="mt-0.5 font-mono text-[#F3EDE0]">
                                          {rev.event_date || 'Not stated'}
                                        </p>
                                      </div>
                                    </div>

                                    <div className="flex flex-wrap items-center gap-2 pt-1">
                                      <span className={`border px-2 py-0.5 font-mono text-[9px] tracking-[0.1em] uppercase ${rel.className}`}>
                                        {rel.label}
                                      </span>
                                      {rev.relevance_reason && (
                                        <span className="text-[11px] text-[#E8E1D2]/80">
                                          {rev.relevance_reason}
                                        </span>
                                      )}
                                    </div>

                                    {rev.extracted_summary && (
                                      <p className="text-[11px] leading-relaxed text-[#E8E1D2]/85">
                                        {rev.extracted_summary}
                                      </p>
                                    )}

                                    {rev.authenticity_indicators.length > 0 && (
                                      <div className="flex flex-wrap items-center gap-1.5">
                                        <span className="font-mono text-[9px] tracking-[0.1em] text-[#9EB0C5] uppercase">
                                          Visible Indicators:
                                        </span>
                                        {rev.authenticity_indicators.map((ind) => (
                                          <span
                                            key={ind}
                                            className="border border-[#263D59] bg-[#050E1C] px-1.5 py-0.5 font-mono text-[9px] text-[#E8E1D2]/85"
                                          >
                                            {ind}
                                          </span>
                                        ))}
                                      </div>
                                    )}

                                    {rev.flags.length > 0 && (
                                      <div className="flex flex-wrap items-center gap-1.5">
                                        <ShieldAlert className="h-3.5 w-3.5 text-[#FCD34D]" />
                                        {rev.flags.map((flag) => (
                                          <span
                                            key={flag}
                                            className="border border-[#D97706]/55 bg-[#1C1205] px-1.5 py-0.5 font-mono text-[9px] text-[#FCD34D] uppercase"
                                          >
                                            {formatFlagLabel(flag)}
                                          </span>
                                        ))}
                                      </div>
                                    )}
                                  </div>
                                ) : (
                                  <p className="border border-[#263D59]/50 bg-[#030914]/60 px-3 py-2 text-[11px] italic text-[#9EB0C5]">
                                    Not yet inspected automatically. Click Analyze to extract certificate details, or View File to verify manually.
                                  </p>
                                )}

                                {/* Review Controls */}
                                {canReviewCertificates ? (
                                  <div className="flex flex-col gap-2.5 border-t border-[#263D59]/50 pt-3 sm:flex-row sm:items-center">
                                    <input
                                      type="text"
                                      value={draftNote}
                                      onChange={(e) =>
                                        setNoteDrafts((prev) => ({
                                          ...prev,
                                          [item.attachment.storage_key]: e.target.value,
                                        }))
                                      }
                                      placeholder="Optional reviewer note (e.g., confirmed with organizing committee)..."
                                      className="portal-input flex-1 text-xs"
                                    />
                                    <div className="flex flex-wrap gap-1.5">
                                      <button
                                        type="button"
                                        disabled={isBusy}
                                        onClick={() =>
                                          void handleReviewCertificate(
                                            app.id,
                                            item.attachment.storage_key,
                                            'verified'
                                          )
                                        }
                                        className={`inline-flex items-center gap-1 border px-2.5 py-1.5 font-mono text-[10px] tracking-[0.08em] uppercase transition-colors disabled:opacity-60 ${
                                          status === 'verified'
                                            ? 'border-[#22C55E] bg-[#0B2D1A] text-[#86EFAC]'
                                            : 'border-[#16A34A]/60 bg-[#05140E] text-[#86EFAC] hover:border-[#22C55E]'
                                        }`}
                                      >
                                        <CheckCircle2 className="h-3.5 w-3.5" />
                                        Verified
                                      </button>
                                      <button
                                        type="button"
                                        disabled={isBusy}
                                        onClick={() =>
                                          void handleReviewCertificate(
                                            app.id,
                                            item.attachment.storage_key,
                                            'needs_review'
                                          )
                                        }
                                        className={`inline-flex items-center gap-1 border px-2.5 py-1.5 font-mono text-[10px] tracking-[0.08em] uppercase transition-colors disabled:opacity-60 ${
                                          status === 'needs_review'
                                            ? 'border-[#F59E0B] bg-[#2D1D06] text-[#FCD34D]'
                                            : 'border-[#D97706]/60 bg-[#1C1205] text-[#FCD34D] hover:border-[#F59E0B]'
                                        }`}
                                      >
                                        <Clock className="h-3.5 w-3.5" />
                                        Needs Review
                                      </button>
                                      <button
                                        type="button"
                                        disabled={isBusy}
                                        onClick={() =>
                                          void handleReviewCertificate(
                                            app.id,
                                            item.attachment.storage_key,
                                            'rejected'
                                          )
                                        }
                                        className={`inline-flex items-center gap-1 border px-2.5 py-1.5 font-mono text-[10px] tracking-[0.08em] uppercase transition-colors disabled:opacity-60 ${
                                          status === 'rejected'
                                            ? 'border-[#EF4444] bg-[#2B0A0F] text-[#FCA5A5]'
                                            : 'border-[#DC2626]/60 bg-[#1A080C] text-[#FCA5A5] hover:border-[#EF4444]'
                                        }`}
                                      >
                                        <XCircle className="h-3.5 w-3.5" />
                                        Rejected
                                      </button>
                                    </div>
                                  </div>
                                ) : (
                                  rev?.reviewer_notes && (
                                    <p className="border-t border-[#263D59]/50 pt-2 text-[11px] text-[#E8E1D2]/80">
                                      <span className="font-mono text-[10px] text-[#B89A62] uppercase">
                                        Reviewer Note:{' '}
                                      </span>
                                      {rev.reviewer_notes}
                                    </p>
                                  )
                                )}
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </section>

                    {/* Evidence-Priority Score Breakdown */}
                    <section className="space-y-3 border border-[#263D59]/65 bg-[#030914]/80 p-4">
                      <div className="flex flex-wrap items-baseline justify-between gap-2">
                        <p className="font-mono text-[10px] tracking-[0.16em] text-[#B89A62] uppercase">
                          Evidence-Based Score Breakdown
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
                                No matching evidence counted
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
                          <span className="font-mono text-[10px] text-[#B89A62] uppercase">Email: </span>
                          <span>{app.email}</span>
                        </p>
                        <p>
                          <span className="font-mono text-[10px] text-[#B89A62] uppercase">Phone: </span>
                          <span className="font-mono">{app.phone || 'N/A'}</span>
                        </p>
                        <p>
                          <span className="font-mono text-[10px] text-[#B89A62] uppercase">
                            {app.application_type === 'security' ? "Guardian's Phone: " : 'Emergency Phone: '}
                          </span>
                          <span className="font-mono">{app.emergency_phone || 'N/A'}</span>
                        </p>
                        <p>
                          <span className="font-mono text-[10px] text-[#B89A62] uppercase">Emergency Relationship: </span>
                          <span>{app.emergency_contact_relationship || 'Not specified'}</span>
                        </p>
                        <p>
                          <span className="font-mono text-[10px] text-[#B89A62] uppercase">Institution: </span>
                          <span>{app.institution || 'N/A'}</span>
                        </p>
                        <p>
                          <span className="font-mono text-[10px] text-[#B89A62] uppercase">Grade / Age: </span>
                          <span>
                            {app.grade_or_year || 'N/A'}
                            {app.age ? ` (Age ${app.age})` : ''}
                          </span>
                        </p>
                        <p>
                          <span className="font-mono text-[10px] text-[#B89A62] uppercase">Gender: </span>
                          <span className="capitalize">{app.gender || 'N/A'}</span>
                        </p>
                        <p>
                          <span className="font-mono text-[10px] text-[#B89A62] uppercase">Submitted: </span>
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
                            Previous Experiences (Self-Reported)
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

      {/* Authenticated Single-Certificate Preview Lightbox */}
      {previewTarget &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-label={`Certificate preview: ${previewTarget.fileName}`}
            className="fixed inset-0 z-[95] flex items-center justify-center bg-[#02060E]/92 p-3 backdrop-blur-sm sm:p-6"
            onClick={closePreview}
          >
            <div
              className="flex h-[90vh] w-full max-w-5xl flex-col border border-[#B89A62]/45 bg-[#061020] shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#263D59]/70 bg-[#040B18] px-4 py-3">
                <div className="min-w-0">
                  <p className="font-mono text-[10px] tracking-[0.16em] text-[#B89A62] uppercase">
                    Uploaded Certificate Preview
                  </p>
                  <p className="truncate font-sans text-sm font-semibold text-[#F3EDE0]">
                    {previewTarget.fileName}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  {previewTarget.kind === 'image' && !previewTarget.loading && !previewTarget.error && (
                    <div className="flex items-center border border-[#263D59] bg-[#030914]">
                      <button
                        type="button"
                        onClick={() => setPreviewZoom((z) => Math.max(0.5, +(z - 0.25).toFixed(2)))}
                        aria-label="Zoom out"
                        className="p-2 text-[#E8E1D2]/80 hover:bg-[#0B1C34]"
                      >
                        <ZoomOut className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setPreviewZoom(1)}
                        className="border-x border-[#263D59] px-2.5 py-1.5 font-mono text-[11px] tabular-nums text-[#D5BD8B]"
                      >
                        {Math.round(previewZoom * 100)}%
                      </button>
                      <button
                        type="button"
                        onClick={() => setPreviewZoom((z) => Math.min(4, +(z + 0.25).toFixed(2)))}
                        aria-label="Zoom in"
                        className="p-2 text-[#E8E1D2]/80 hover:bg-[#0B1C34]"
                      >
                        <ZoomIn className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setPreviewZoom(1)}
                        aria-label="Reset zoom"
                        className="border-l border-[#263D59] p-2 text-[#E8E1D2]/70 hover:bg-[#0B1C34]"
                      >
                        <RotateCcw className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  )}

                  {previewTarget.blobUrl && previewTarget.kind === 'pdf' && (
                    <a
                      href={previewTarget.blobUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="portal-btn-secondary inline-flex items-center gap-1 py-1.5 text-[10px]"
                    >
                      <ExternalLink className="h-3 w-3" />
                      Open Tab
                    </a>
                  )}
                  {previewTarget.blobUrl && (
                    <a
                      href={previewTarget.blobUrl}
                      download={previewTarget.fileName}
                      className="portal-btn-primary inline-flex items-center gap-1 py-1.5 text-[10px]"
                    >
                      <Download className="h-3 w-3" />
                      Download
                    </a>
                  )}
                  <button
                    type="button"
                    onClick={closePreview}
                    className="inline-flex items-center gap-1 border border-[#263D59] bg-[#040D1B] px-3 py-1.5 font-mono text-[10px] text-[#E8E1D2] uppercase hover:border-[#D5BD8B]"
                  >
                    <X className="h-3.5 w-3.5" />
                    Close
                  </button>
                </div>
              </div>

              <div className="flex-1 overflow-auto bg-[#020710] p-4">
                {previewTarget.loading ? (
                  <div className="flex h-full items-center justify-center">
                    <Loader2 className="h-7 w-7 animate-spin text-[#D5BD8B]" />
                  </div>
                ) : previewTarget.error ? (
                  <div className="flex h-full flex-col items-center justify-center gap-2 text-center">
                    <AlertTriangle className="h-9 w-9 text-[#FCA5A5]" />
                    <p className="font-display text-2xl text-[#F3EDE0]">Preview Unavailable</p>
                    <p className="max-w-md text-xs text-[#E8E1D2]/70">{previewTarget.error}</p>
                  </div>
                ) : previewTarget.kind === 'image' && previewTarget.blobUrl ? (
                  <div className="flex min-h-full min-w-full items-center justify-center">
                    <img
                      src={previewTarget.blobUrl}
                      alt={previewTarget.fileName}
                      style={{
                        width: previewZoom === 1 ? 'auto' : `${previewZoom * 100}%`,
                        maxWidth: previewZoom === 1 ? '100%' : 'none',
                        maxHeight: previewZoom === 1 ? '76vh' : 'none',
                      }}
                      className="object-contain select-none"
                    />
                  </div>
                ) : previewTarget.kind === 'pdf' && previewTarget.blobUrl ? (
                  <iframe
                    title={previewTarget.fileName}
                    src={previewTarget.blobUrl}
                    className="h-full min-h-[72vh] w-full border-0 bg-white"
                  />
                ) : (
                  <div className="flex h-full flex-col items-center justify-center gap-2 text-center">
                    <AlertTriangle className="h-9 w-9 text-[#FCD34D]" />
                    <p className="font-display text-2xl text-[#F3EDE0]">Unsupported Preview</p>
                    <p className="max-w-md text-xs text-[#E8E1D2]/70">
                      Download this file to inspect it locally.
                    </p>
                  </div>
                )}
              </div>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
};
