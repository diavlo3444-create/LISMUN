import React, { useCallback, useEffect, useState } from 'react';
import {
  Award,
  ClipboardCheck,
  QrCode,
  Search,
  Shield,
} from 'lucide-react';
import { apiRequest } from '../client/api';
import { useAuth } from '../client/AuthContext';
import { DashboardShell, type ShellNavItem } from '../client/components/DashboardShell';
import { SecureAttachmentGallery } from '../client/components/SecureAttachmentGallery';
import {
  EmptyState,
  LoadingSkeleton,
  MetricLedger,
  PortalPageHeader,
  ProportionalDistributionBar,
  StatusLabel,
  useToast,
} from '../client/components/UiPrimitives';
import { EmailsDashboardView } from './EmailsDashboardView';
import {
  CommitteesManagerView,
  InquiriesManagerView,
  SponsorsManagerView,
} from './OperationalHubComponents';
import { LiveQrScannerWorkspace, MyQrPassView } from './ScannerAndPassPages';
import { RankedByExperienceView } from './RankedByExperienceView';
import {
  applicationMatchesSearch,
  formatApplicationAnswersForReview,
  formatMedicalDisclosureSummary,
} from '../shared/intake';
import {
  canonicalDepartmentForStorage,
  formatDepartmentDisplayName,
  hasPermission,
  isEbHeadActor,
} from '../shared/permissions';
import type { ConferenceApplication } from '../shared/types';

function getDepartmentBrief(deptSlug: string): { kicker: string; subtitle: string } {
  if (deptSlug === 'security') {
    return {
      kicker: 'Security & Protocol Directorate',
      subtitle:
        'High-contrast gate operations, screening of security personnel applicants, shift deployments, and live QR credential checkpoints.',
    };
  }
  if (deptSlug === 'hr') {
    return {
      kicker: 'Human Resources Directorate',
      subtitle:
        'Manage accepted personnel rosters, issue non-expiring onboarding links, dispatch bulk communications, and resolve inquiries.',
    };
  }
  if (deptSlug === 'media_press') {
    return {
      kicker: 'Media & Press Directorate',
      subtitle:
        'Editorial production coordination, portfolio-backed Stage 1 screening, shift coverage, and press pass distribution.',
    };
  }
  if (deptSlug === 'volunteers') {
    return {
      kicker: 'Volunteers & Floor Logistics',
      subtitle:
        'Coordinate runner squads, Stage 1 screening, floor shift rotations, and division credential oversight.',
    };
  }
  if (deptSlug === 'pr') {
    return {
      kicker: 'Public Relations Directorate',
      subtitle:
        'Govern institutional sponsors, partner visibility tiers, and external outreach records.',
    };
  }
  if (deptSlug === 'dcc') {
    return {
      kicker: 'Delegate & Chair Councils',
      subtitle:
        'Review Delegate and Chair cohorts, govern council availability, and publish committees to the Living Atlas.',
    };
  }
  return {
    kicker: 'Department Directorate',
    subtitle: 'Scoped operations, team roster coordination, and departmental milestones.',
  };
}

export const HeadPortal: React.FC = () => {
  const { effectiveActor, departments } = useAuth();
  const { addToast } = useToast();

  const deptSlug = canonicalDepartmentForStorage(effectiveActor?.department_slug);
  const isOperational = ['volunteers', 'media_press', 'security'].includes(deptSlug);
  const isHr = deptSlug === 'hr';
  const isPr = deptSlug === 'pr';
  const isDcc = deptSlug === 'dcc';
  const isCoHead = effectiveActor?.eb_rank === 'co_head';
  const canScan = deptSlug === 'security' || hasPermission(effectiveActor, 'qr.scan', departments);
  const canViewMedical = Boolean(
    effectiveActor &&
      !isHr &&
      isEbHeadActor(effectiveActor) &&
      hasPermission(effectiveActor, 'applications.view_confidential', departments)
  );

  const [activeTab, setActiveTab] = useState(isCoHead ? 'my_qr' : 'registrations');
  const [apps, setApps] = useState<ConferenceApplication[]>([]);
  const [applicantStatusTab, setApplicantStatusTab] = useState<'pending' | 'accepted' | 'rejected' | 'waitlisted'>('pending');
  const [headSearch, setHeadSearch] = useState('');
  const [headNotes, setHeadNotes] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [appsError, setAppsError] = useState<string | null>(null);

  const loadApps = useCallback(async () => {
    setLoading(true);
    try {
      const q = isHr ? '?scope=hr_roster' : '';
      const res = await apiRequest<{ applications: ConferenceApplication[] }>(
        `/api/applications${q}`
      );
      setApps(res.applications || []);
      setAppsError(null);
    } catch (err) {
      setApps([]);
      setAppsError(err instanceof Error ? err.message : 'Unable to load applications.');
    } finally {
      setLoading(false);
    }
  }, [isHr]);

  const refreshAppsSilent = useCallback(async () => {
    try {
      const q = isHr ? '?scope=hr_roster' : '';
      const res = await apiRequest<{ applications: ConferenceApplication[] }>(
        `/api/applications${q}`
      );
      setApps(res.applications || []);
      setAppsError(null);
    } catch {
      // Preserve current view on transient background poll failure
    }
  }, [isHr]);

  useEffect(() => {
    void loadApps();
  }, [loadApps]);

  const navItems: ShellNavItem[] = isCoHead
    ? [
        { id: 'registrations', label: 'Applications & Decisions', group: 'Department', icon: ClipboardCheck },
        { id: 'ranked_experience', label: 'Ranked by Experience', group: 'Department', icon: Award },
        { id: 'my_qr', label: 'My QR Code', group: 'Credential', icon: QrCode },
      ]
    : [
        { id: 'registrations', label: 'Applications & Decisions', group: 'Department', icon: ClipboardCheck },
        { id: 'ranked_experience', label: 'Ranked by Experience', group: 'Department', icon: Award },
        { id: 'my_qr', label: 'My QR Code', group: 'Credential', icon: QrCode },
        ...(canScan && deptSlug === 'security'
          ? [{ id: 'scanner', label: 'QR Scanner', group: 'Security', icon: Shield }]
          : []),
      ];

  const handleRecommend = async (appId: string, rec: 'recommend_accept' | 'recommend_reject') => {
    try {
      await apiRequest(`/api/applications/${appId}/recommend`, {
        method: 'POST',
        body: { head_recommendation: rec, head_notes: headNotes[appId] || '' },
      });
      addToast('Recommendation submitted to Secretariat.', 'success');
      await loadApps();
    } catch (err) {
      addToast(err instanceof Error ? err.message : 'Unable to submit recommendation.', 'error');
    }
  };

  const brief = getDepartmentBrief(deptSlug);
  const recAcceptCount = apps.filter((a) => a.head_recommendation === 'recommend_accept').length;
  const recRejectCount = apps.filter((a) => a.head_recommendation === 'recommend_reject').length;
  const unreviewedCount = apps.length - recAcceptCount - recRejectCount;
  const headSearchFilteredApps = headSearch.trim()
    ? apps.filter((a) =>
        applicationMatchesSearch(a, headSearch, {
          includeMedical: canViewMedical && a.application_type !== 'volunteers',
        }).matched
      )
    : apps;
  const statusTabs = [
    { id: 'pending' as const, label: 'Pending', count: headSearchFilteredApps.filter((a) => ['pending', 'received', 'under_review'].includes(a.status)).length },
    { id: 'accepted' as const, label: 'Accepted', count: headSearchFilteredApps.filter((a) => a.status === 'accepted').length },
    { id: 'rejected' as const, label: 'Rejected', count: headSearchFilteredApps.filter((a) => a.status === 'rejected').length },
    { id: 'waitlisted' as const, label: 'Waitlisted', count: headSearchFilteredApps.filter((a) => a.status === 'waitlisted').length },
  ];
  const headFilteredApps = headSearchFilteredApps.filter((a) => applicantStatusTab === 'pending'
    ? ['pending', 'received', 'under_review'].includes(a.status)
    : a.status === applicantStatusTab);

  return (
    <DashboardShell
      portalLabel={`${deptSlug.toUpperCase()} Head Portal`}
      breadcrumbSection={navItems.find((n) => n.id === activeTab)?.label || 'Overview'}
      departmentTheme={deptSlug}
      navItems={navItems}
      activeTab={activeTab}
      onSelectTab={setActiveTab}
    >
      {activeTab === 'my_qr' && isCoHead && <MyQrPassView />}

      {!isCoHead && activeTab === 'overview' && (
        <div className="space-y-6">
          <PortalPageHeader
            kicker={`${brief.kicker} · Department: ${deptSlug}`}
            title={
              effectiveActor?.department_name ||
              brief.kicker
            }
            subtitle={brief.subtitle}
          />

          <MetricLedger
            items={[
              { label: 'Department Queue', value: apps.length, accent: 'gold', detail: isHr ? 'Secretariat-accepted roster' : deptSlug === 'media_press' ? 'Media & Press applications combined' : 'All applicants in department' },
              canViewMedical
                ? { label: 'Departmental Medical Access', value: 'Scoped', accent: 'gold', detail: 'Read-only within department scope' }
                : { label: 'Confidential Medical Isolation', value: 'Active', accent: 'green', detail: 'Medical fields stripped server-side' },
              { label: 'Applicant Visibility', value: 'All Genders', accent: 'default', detail: `Department: ${deptSlug}` },
            ]}
          />

          {isOperational && (
            <ProportionalDistributionBar
              title="Stage 1 Screening Progress"
              segments={[
                { label: 'Recommended Accept', value: recAcceptCount, color: '#86EFAC' },
                { label: 'Recommended Reject', value: recRejectCount, color: '#FCA5A5' },
                { label: 'Awaiting Head Screening', value: Math.max(0, unreviewedCount), color: '#D5BD8B' },
              ]}
            />
          )}

          {isDcc && (
            <ProportionalDistributionBar
              title="Delegate & Chair Cohort Status"
              segments={[
                { label: 'Accepted', value: apps.filter((a) => a.status === 'accepted').length, color: '#86EFAC' },
                { label: 'Pending Review', value: apps.filter((a) => ['pending', 'received', 'under_review'].includes(a.status)).length, color: '#FCD34D' },
                { label: 'Waitlisted', value: apps.filter((a) => a.status === 'waitlisted').length, color: '#D5BD8B' },
                { label: 'Rejected', value: apps.filter((a) => a.status === 'rejected').length, color: '#FCA5A5' },
              ]}
            />
          )}
        </div>
      )}

      {activeTab === 'registrations' && (
        <div className="space-y-6">
          <PortalPageHeader
            kicker="Stage 1 Departmental Screening"
            title={deptSlug === 'media_press' ? 'Media & Press Applicant Screening' : 'Department Applicant Screening'}
            subtitle={
              deptSlug === 'media_press'
                ? 'Showing both Media and Press applications across male and female applicants. Medical disclosures are read-only; final admission decisions remain with Secretariat Admins.'
                : 'Showing all applications in your department across male and female applicants. Medical disclosures are read-only; final admission decisions remain with Secretariat Admins.'
            }
          />

          <div className="portal-surface p-4">
            <div className="relative">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-[#B89A62]/75" />
              <input
                value={headSearch}
                onChange={(e) => setHeadSearch(e.target.value)}
                placeholder={
                  canViewMedical && deptSlug !== 'volunteers'
                    ? 'Search name, email, code, or medical condition...'
                    : 'Search applicant name, email, code...'
                }
                className="portal-input pl-9"
              />
            </div>
          </div>

          <div className="flex flex-wrap gap-2 border-b border-[#263D59]/50 pb-3">
            {statusTabs.map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setApplicantStatusTab(tab.id)}
                className={`border px-4 py-2 font-mono text-[10px] tracking-[0.12em] uppercase transition-colors ${applicantStatusTab === tab.id ? 'border-[#D5BD8B] bg-[#D5BD8B]/10 text-[#F3EDE0]' : 'border-[#263D59] text-[#B9C6D8] hover:border-[#8CA2BD]'}`}
              >
                {tab.label} ({tab.count})
              </button>
            ))}
          </div>
          {loading ? (
            <LoadingSkeleton rows={4} />
          ) : appsError ? (
            <EmptyState
              title="Unable to Load Applicants"
              description={`The applications request failed: ${appsError}`}
            />
          ) : headFilteredApps.length === 0 ? (
            <EmptyState
              title={`No ${applicantStatusTab} Applicants`}
              description={`There are currently no ${applicantStatusTab} applications in your department.`}
            />
          ) : (
            <div className="divide-y divide-[#263D59]/60 border border-[#263D59]/65 bg-[#050E1C]/85">
              {headFilteredApps.map((a) => (
                <div key={a.id} className="space-y-4 p-6">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <p className="font-display text-2xl text-[#F3EDE0]">{a.applicant_name}</p>
                      <p className="mt-0.5 font-mono text-[11px] tabular-nums text-[#D5BD8B]">
                        {a.application_code} · {a.email} · {a.institution}
                      </p>
                      {canViewMedical && a.application_type !== 'volunteers' && headSearch.trim() && (() => {
                        const medMatch = applicationMatchesSearch(a, headSearch, { includeMedical: true });
                        if (!medMatch.matchedMedical) return null;
                        return (
                          <p className="mt-1.5 inline-block border border-[#DC2626]/40 bg-[#16080D]/80 px-2 py-0.5 text-[11px] text-[#FCA5A5]">
                            Medical match: {medMatch.medicalText}
                          </p>
                        );
                      })()}
                    </div>
                    <div className="flex flex-col items-end gap-1">
                      <StatusLabel status={a.status} />
                      <StatusLabel status={a.head_recommendation || 'Needs Stage 1 Review'} />
                    </div>
                  </div>
                  {['accepted', 'rejected', 'waitlisted'].includes(a.status) && (
                    <div className="border border-[#263D59]/45 bg-[#030914]/70 px-3 py-2 font-mono text-[10px] text-[#B9C6D8]">
                      <span className="text-[#B89A62]">ADMIN DECISION:</span> {a.status.toUpperCase()}
                      {a.decision_by_name ? ` · BY ${a.decision_by_name}` : ''}
                      {a.decision_at ? ` · ${new Date(a.decision_at).toLocaleString()}` : ''}
                      {a.admin_decision_notes ? <p className="mt-1 whitespace-pre-wrap font-sans text-xs">{a.admin_decision_notes}</p> : null}
                    </div>
                  )}

                  <div className="grid gap-3 border border-[#263D59]/50 bg-[#030914]/80 p-3.5 text-xs sm:grid-cols-2">
                    <div className="space-y-1">
                      <p>
                        <span className="font-mono text-[10px] text-[#B89A62] uppercase">Gender: </span>
                        <span className="capitalize">{a.gender || 'N/A'}</span>
                      </p>
                      <p>
                        <span className="font-mono text-[10px] text-[#B89A62] uppercase">Birth Date / Age: </span>
                        <span className="font-mono">
                          {a.birth_date ? String(a.birth_date).slice(0, 10) : 'N/A'}
                          {a.age ? ` (${a.age})` : ''}
                        </span>
                      </p>
                      <p>
                        <span className="font-mono text-[10px] text-[#B89A62] uppercase">Grade: </span>
                        {a.grade_or_year || 'N/A'}
                      </p>
                    </div>
                    <div className="space-y-1">
                      <p>
                        <span className="font-mono text-[10px] text-[#B89A62] uppercase">Phone: </span>
                        <span className="font-mono">{a.phone || 'N/A'}</span>
                      </p>
                      <p>
                        <span className="font-mono text-[10px] text-[#B89A62] uppercase">
                          {a.application_type === 'security'
                            ? "Guardian's Phone: "
                            : 'Emergency Phone: '}
                        </span>
                        <span className="font-mono">{a.emergency_phone || 'N/A'}</span>
                      </p>
                      <p>
                        <span className="font-mono text-[10px] text-[#B89A62] uppercase">
                          Emergency Relationship:{' '}
                        </span>
                        <span>{a.emergency_contact_relationship || 'Not specified'}</span>
                      </p>
                      <p>
                        <span className="font-mono text-[10px] text-[#B89A62] uppercase">Department: </span>
                        {formatDepartmentDisplayName(a.application_type, a.position)}
                      </p>
                    </div>
                  </div>

                  {canViewMedical && a.application_type !== 'volunteers' && (() => {
                    const medical = formatMedicalDisclosureSummary(a);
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

                  {a.experience && (
                    <div className="border border-[#263D59]/50 bg-[#030914]/80 p-3.5 font-sans text-xs">
                      <p className="font-mono text-[10px] tracking-[0.14em] text-[#B89A62] uppercase">
                        Previous Experiences
                      </p>
                      <p className="mt-1 whitespace-pre-wrap leading-relaxed text-[#E8E1D2]/85">
                        {a.experience}
                      </p>
                    </div>
                  )}

                  {a.statement && (
                    <div className="border border-[#263D59]/50 bg-[#030914]/80 p-3.5 font-sans text-xs leading-relaxed text-[#E8E1D2]/80">
                      {a.statement}
                    </div>
                  )}

                  {(() => {
                    const formatted = formatApplicationAnswersForReview(a, {
                      includeMedical: canViewMedical && a.application_type !== 'volunteers',
                    });
                    if (formatted.length === 0) return null;
                    return (
                      <div className="space-y-2.5 border border-[#263D59]/50 bg-[#030914]/80 p-3.5 text-xs">
                        <p className="font-mono text-[10px] tracking-[0.14em] text-[#B89A62] uppercase">
                          Department Responses ({formatted.length})
                        </p>
                        <div className="divide-y divide-[#263D59]/40">
                          {formatted.map((item) => (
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
                    );
                  })()}

                  {Array.isArray(a.attachments) && a.attachments.length > 0 && (
                    <SecureAttachmentGallery
                      applicationId={a.id}
                      attachments={a.attachments}
                    />
                  )}

                  {isCoHead ? (
                    <div className="border border-[#263D59]/45 bg-[#030914]/70 px-3 py-2 font-mono text-[10px] text-[#B9C6D8]">
                      <span className="text-[#B89A62]">HEAD RECOMMENDATION:</span>{' '}
                      {(a.head_recommendation || 'Not submitted').replace(/_/g, ' ').toUpperCase()}
                      {a.head_notes ? <p className="mt-1 whitespace-pre-wrap font-sans text-xs">{a.head_notes}</p> : null}
                    </div>
                  ) : ['pending', 'received', 'under_review'].includes(a.status) ? (
                    <>
                      <textarea
                        rows={2}
                        placeholder="Head review notes..."
                        value={headNotes[a.id] ?? a.head_notes ?? ''}
                        onChange={(e) => setHeadNotes((p) => ({ ...p, [a.id]: e.target.value }))}
                        className="portal-textarea"
                      />
                      <div className="flex flex-wrap gap-2.5">
                        <button
                          type="button"
                          onClick={() => void handleRecommend(a.id, 'recommend_accept')}
                          className="inline-flex items-center border border-[#16A34A]/70 bg-[#05140E] px-4 py-2 font-mono text-[11px] tracking-[0.13em] text-[#86EFAC] uppercase whitespace-nowrap hover:border-[#22C55E]"
                        >
                          Recommend Accept
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleRecommend(a.id, 'recommend_reject')}
                          className="portal-btn-danger"
                        >
                          Recommend Reject
                        </button>
                      </div>
                    </>
                  ) : (
                    <p className="border border-[#263D59]/45 bg-[#030914]/70 px-3 py-2 font-mono text-[10px] tracking-[0.08em] text-[#B9C6D8] uppercase">
                      Final status: {a.status.replace(/_/g, ' ')} · Read-only
                    </p>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {activeTab === 'ranked_experience' && (
        <RankedByExperienceView
          apps={apps}
          loading={loading}
          error={appsError}
          isAdmin={false}
          deptSlug={deptSlug}
          canViewMedical={canViewMedical}
          canReviewCertificates={!isCoHead && !isHr}
          onRefresh={loadApps}
          onSilentRefresh={refreshAppsSilent}
        />
      )}

      {!isCoHead && activeTab === 'hr_accepted' && (
        <div className="space-y-6">
          <PortalPageHeader
            kicker="Personnel Onboarding"
            title="Personnel Applicant Roster"
            subtitle="Track pending, accepted, rejected, and waitlisted team applicants and whether accepted staff have registered their accounts."
          />
          <div className="flex flex-wrap gap-2 border-b border-[#263D59]/50 pb-3">
            {statusTabs.map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setApplicantStatusTab(tab.id)}
                className={`border px-4 py-2 font-mono text-[10px] tracking-[0.12em] uppercase transition-colors ${applicantStatusTab === tab.id ? 'border-[#D5BD8B] bg-[#D5BD8B]/10 text-[#F3EDE0]' : 'border-[#263D59] text-[#B9C6D8] hover:border-[#8CA2BD]'}`}
              >
                {tab.label} ({tab.count})
              </button>
            ))}
          </div>
          {headFilteredApps.length === 0 ? (
            <EmptyState
              title={`No ${applicantStatusTab} Applicants`}
              description={`There are no ${applicantStatusTab} personnel applications across the conference.`}
            />
          ) : (
            <div className="divide-y divide-[#263D59]/55 border border-[#263D59]/65 bg-[#050E1C]/85">
              {headFilteredApps.map((a) => (
                <div key={a.id} className="p-5">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <p className="font-sans text-sm font-medium text-[#F3EDE0]">
                        {a.applicant_name} ({a.email})
                      </p>
                      <p className="mt-0.5 font-mono text-[10px] tracking-[0.12em] text-[#B89A62] uppercase">
                        {formatDepartmentDisplayName(a.application_type, a.position)}{a.gender ? ` · ${a.gender}` : ''}
                      </p>
                    </div>
                    {a.status === 'accepted' && !['delegate', 'chair'].includes(a.application_type) && (
                      <StatusLabel
                        status={a.has_registered_account ? 'Registered' : 'Not Registered'}
                        tone={a.has_registered_account ? 'green' : 'amber'}
                      />
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {!isCoHead && activeTab === 'dcc_apps' && (
        <div className="space-y-6">
          <PortalPageHeader
            kicker="Council Admissions"
            title="Delegate & Chair Applications"
            subtitle="Review delegate and chair submissions scoped to the Delegate & Chair Councils directorate."
          />
          <div className="flex flex-wrap gap-2 border-b border-[#263D59]/50 pb-3">
            {statusTabs.map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setApplicantStatusTab(tab.id)}
                className={`border px-4 py-2 font-mono text-[10px] tracking-[0.12em] uppercase transition-colors ${applicantStatusTab === tab.id ? 'border-[#D5BD8B] bg-[#D5BD8B]/10 text-[#F3EDE0]' : 'border-[#263D59] text-[#B9C6D8] hover:border-[#8CA2BD]'}`}
              >
                {tab.label} ({tab.count})
              </button>
            ))}
          </div>
          {headFilteredApps.length === 0 ? (
            <EmptyState
              title={`No ${applicantStatusTab} Applicants`}
              description={`There are no ${applicantStatusTab} delegate or chair applications.`}
            />
          ) : (
            <div className="divide-y divide-[#263D59]/55 border border-[#263D59]/65 bg-[#050E1C]/85">
              {headFilteredApps.map((a) => (
                <div
                  key={a.id}
                  className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 transition-colors hover:bg-[#071426]/65"
                >
                  <div>
                    <p className="font-sans text-sm font-medium text-[#F3EDE0]">
                      {a.applicant_name} ({a.institution})
                    </p>
                    <p className="mt-0.5 font-mono text-[11px] tabular-nums text-[#D5BD8B]">
                      {a.application_code} · {a.application_type} · {a.tier || 'standard'}
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    <StatusLabel status={a.status} />
                    {a.application_type === 'delegate' && ['pending', 'received', 'under_review'].includes(a.status) && (
                      <button
                        type="button"
                        onClick={async () => {
                          await apiRequest(`/api/applications/${a.id}/decision`, {
                            method: 'PATCH',
                            body: { status: 'accepted', expected_status: a.status },
                          });
                          addToast('Delegate accepted.', 'success');
                          await loadApps();
                        }}
                        className="inline-flex items-center border border-[#16A34A]/70 bg-[#05140E] px-3 py-1.5 font-mono text-[10px] text-[#86EFAC] uppercase whitespace-nowrap hover:border-[#22C55E]"
                      >
                        Approve
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {activeTab === 'my_qr' && <MyQrPassView />}
      {!isCoHead && activeTab === 'scanner' && canScan && deptSlug === 'security' && <LiveQrScannerWorkspace />}
      {!isCoHead && activeTab === 'emails' && <EmailsDashboardView />}
      {!isCoHead && activeTab === 'inquiries' && <InquiriesManagerView />}
      {!isCoHead && activeTab === 'sponsors' && <SponsorsManagerView />}
      {!isCoHead && activeTab === 'committees' && <CommitteesManagerView />}


    </DashboardShell>
  );
};
