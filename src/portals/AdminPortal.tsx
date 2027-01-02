import React, { useCallback, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Activity,
  Award,
  BarChart3,

  Building2,
  ClipboardCheck,
  Copy,
  Download,
  ExternalLink,
  FileText,
  FlaskConical,
  Globe,
  KeyRound,
  Mail,
  MessageSquare,
  QrCode,
  Search,
  Shield,
  Sliders,
  Trash2,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { apiRequest } from '../client/api';
import { useAuth } from '../client/AuthContext';
import { navigate } from '../client/router';
import { DashboardShell, type ShellNavItem } from '../client/components/DashboardShell';
import { SecureAttachmentGallery } from '../client/components/SecureAttachmentGallery';
import {
  ConfirmDialog,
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
import { LiveQrScannerWorkspace } from './ScannerAndPassPages';
import { AccountManagementPanel } from './AccountManagementPanel';
import { RankedByExperienceView } from './RankedByExperienceView';
import {
  VOLUNTEER_QUESTIONS,
  applicationMatchesSearch,
  formatApplicationAnswersForReview,
  isNewVolunteerApplication,
} from '../shared/intake';
import {
  ALL_PERMISSION_KEYS,
  CORE_DEPARTMENTS,
  formatDecisionByLabel,
  formatDepartmentDisplayName,
  hasPermission,
  isSectionedDepartment,
} from '../shared/permissions';
import {
  buildRegisteredMembersCsv,
  getConfirmedSignupTimestamp,
  REGISTERED_MEMBERS_CSV_FILENAME,
} from '../shared/registeredMembersExport';
import type {
  ApplicationStatus,
  ConferenceApplication,
  DecisionOverrideAudit,
  DepartmentRecord,
  GenderSection,
  PermissionKey,
  QrPassRecord,
  UserProfile,
  UserRole,
} from '../shared/types';

type BulkRosterRow = {
  email: string;
  full_name: string;
  role: string;
  department_slug: string;
  gender: string;
  title: string;
  eb_rank: string;
};

function parseBulkRosterCsv(source: string): BulkRosterRow[] {
  const records: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let quoted = false;
  for (let i = 0; i < source.length; i += 1) {
    const char = source[i];
    if (char === '"' && quoted && source[i + 1] === '"') {
      cell += '"'; i += 1;
    } else if (char === '"') {
      quoted = !quoted;
    } else if (char === ',' && !quoted) {
      row.push(cell.trim()); cell = '';
    } else if ((char === '\n' || char === '\r') && !quoted) {
      if (char === '\r' && source[i + 1] === '\n') i += 1;
      row.push(cell.trim()); cell = '';
      if (row.some((value) => value)) records.push(row);
      row = [];
    } else {
      cell += char;
    }
  }
  row.push(cell.trim());
  if (row.some((value) => value)) records.push(row);
  if (records.length < 2) return [];

  const headers = records[0].map((value) => value.toLowerCase().replace(/[\\s-]+/g, '_'));
  const pick = (record: string[], keys: string[]) => {
    const index = headers.findIndex((header) => keys.includes(header));
    return index >= 0 ? (record[index] ?? '').trim() : '';
  };
  return records.slice(1).map((record) => ({
    email: pick(record, ['email', 'email_address']),
    full_name: pick(record, ['full_name', 'name', 'full name']),
    role: pick(record, ['role', 'account_role']) || 'staff',
    department_slug: pick(record, ['department_slug', 'department']),
    gender: pick(record, ['gender', 'division']),
    title: pick(record, ['title', 'position']),
    eb_rank: pick(record, ['eb_rank', 'rank']),
  }));
}

export const AdminPortal: React.FC<{ isSuperAdminRoute: boolean }> = ({
  isSuperAdminRoute,
}) => {
  const {
    effectiveActor,
    departments,
    launchAndEnterTestMode,
  } = useAuth();
  const { addToast } = useToast();

  const isSuper = effectiveActor?.role === 'super_admin';
  const canViewMedical =
    isSuper || hasPermission(effectiveActor, 'applications.view_confidential', departments);
  const [activeTab, setActiveTab] = useState('overview');
  const [ebSignupSearch, setEbSignupSearch] = useState('');
  const [ebSignupLoadError, setEbSignupLoadError] = useState<string | null>(null);
  const [exportingRegistered, setExportingRegistered] = useState(false);

  // Core hydrated state
  const [apps, setApps] = useState<ConferenceApplication[]>([]);
  const [accounts, setAccounts] = useState<UserProfile[]>([]);
  const [ebAllowlist, setEbAllowlist] = useState<
    Array<{
      member_key: string;
      email: string;
      full_name: string;
      department_slug: string;
      eb_rank: string;
      claimed_at: string | null;
    }>
  >([]);
  const [violations, setViolations] = useState<
    Array<{
      id: string;
      attempted_email: string;
      portal_attempted: string;
      actual_role: string | null;
      reason: string;
      created_at: string;
    }>
  >([]);
  const [spoofLogs, setSpoofLogs] = useState<DecisionOverrideAudit[]>([]);
  const [testLogs, setTestLogs] = useState<
    Array<{
      id: string;
      actor_email: string;
      department_slug: string;
      section: string | null;
      action: string;
      created_at: string;
    }>
  >([]);
  const [spoofAdmins, setSpoofAdmins] = useState<
    Array<{ user_id: string; email: string; full_name: string; role: string }>
  >([]);
  const [qrPasses, setQrPasses] = useState<QrPassRecord[]>([]);
  const [qrCorrections, setQrCorrections] = useState<
    Array<{
      id: string;
      actor_name: string;
      action: string;
      reason: string;
      created_at: string;
    }>
  >([]);
  const [cmsBundle, setCmsBundle] = useState<{
    announcements: Array<{ id: string; title: string; body: string; published: boolean }>;
    scheduleDays: Array<{ id: string; label: string; event_date: string | null }>;
    scheduleSessions: Array<{ id: string; day_id: string; title: string; time_range: string }>;
    secretariat: Array<{ id: string; full_name: string; title: string }>;
    documents: Array<{ id: string; title: string; category: string; url: string }>;
    faqs: Array<{ id: string; question: string; answer: string; category: string }>;
    customForms: Array<{ id: string; slug: string; title: string; is_open: boolean }>;
  }>({
    announcements: [],
    scheduleDays: [],
    scheduleSessions: [],
    secretariat: [],
    documents: [],
    faqs: [],
    customForms: [],
  });
  const [publicDepts, setPublicDepts] = useState<DepartmentRecord[]>([]);
  const [loading, setLoading] = useState(true);

  // Filters & Modals
  const [appFilterStatus, setAppFilterStatus] = useState<'all' | 'pending' | 'accepted' | 'rejected' | 'waitlisted'>('all');
  const [appFilterType, setAppFilterType] = useState('all');
  const [appSearch, setAppSearch] = useState('');
  const [selectedApp, setSelectedApp] = useState<ConferenceApplication | null>(null);
  const [reviewNotes, setReviewNotes] = useState('');
  const [overrideTarget, setOverrideTarget] = useState<ConferenceApplication | null>(null);
  const [overrideStatus, setOverrideStatus] = useState<ApplicationStatus>('accepted');
  const [overrideReason, setOverrideReason] = useState('');
  const [spoofTarget, setSpoofTarget] = useState<ConferenceApplication | null>(null);
  const [spoofStatus, setSpoofStatus] = useState<ApplicationStatus>('accepted');
  const [spoofAdminId, setSpoofAdminId] = useState('');
  const [spoofNotes, setSpoofNotes] = useState('');
  const [deleteAppTarget, setDeleteAppTarget] = useState<ConferenceApplication | null>(null);

  // Account creation form
  const [newAccEmail, setNewAccEmail] = useState('');
  const [newAccName, setNewAccName] = useState('');
  const [newAccRole, setNewAccRole] = useState<UserRole>('department_head');
  const [newAccDept, setNewAccDept] = useState('volunteers');
  const [newAccGender, setNewAccGender] = useState<GenderSection>('male');
  const [newAccPassword, setNewAccPassword] = useState('');
  const [newAccPerms, setNewAccPerms] = useState<Partial<Record<PermissionKey, boolean>>>({});
  const [lastSetupLink, setLastSetupLink] = useState('');
  const [bulkRosterText, setBulkRosterText] = useState('');
  const [bulkRosterRows, setBulkRosterRows] = useState<BulkRosterRow[]>([]);
  const [bulkImportResults, setBulkImportResults] = useState<Array<{
    row: number; email: string; full_name: string; status: 'created' | 'skipped' | 'failed';
    setupLink?: string; reason?: string;
  }>>([]);
  const [bulkImporting, setBulkImporting] = useState(false);

  // EB Invite / Allowlist forms
  const [allowEmail, setAllowEmail] = useState('');
  const [allowName, setAllowName] = useState('');
  const [allowDept, setAllowDept] = useState('hr');
  const [allowRank, setAllowRank] = useState('co_head');
  const [ebInvEmail, setEbInvEmail] = useState('');
  const [ebInvDept, setEbInvDept] = useState('security');
  const [ebInvRole, setEbInvRole] = useState('co_head');
  const [ebGeneratedUrl, setEbGeneratedUrl] = useState('');

  // Super IT Test Mode Launcher
  const [testDept, setTestDept] = useState('security');
  const [testSection, setTestSection] = useState<GenderSection>('male');

  // QR Manual Correction & Global Reset
  const [corrPassId, setCorrPassId] = useState('');
  const [corrAction, setCorrAction] = useState('mark_checked_in');
  const [corrReason, setCorrReason] = useState('');
  const [resetConfirmText, setResetConfirmText] = useState('');

  // CMS Editor inputs
  const [annTitle, setAnnTitle] = useState('');
  const [annBody, setAnnBody] = useState('');
  const [faqQ, setFaqQ] = useState('');
  const [faqA, setFaqA] = useState('');
  const [secName, setSecName] = useState('');
  const [secTitle, setSecTitle] = useState('');
  const [docTitle, setDocTitle] = useState('');
  const [docUrl, setDocUrl] = useState('');
  const [formTitle, setFormTitle] = useState('');
  const [formSlug, setFormSlug] = useState('');

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [appsRes, ovRes, bundleRes] = await Promise.all([
        apiRequest<{ applications: ConferenceApplication[] }>('/api/applications').catch(() => ({
          applications: [],
        })),
        apiRequest<{ departments: DepartmentRecord[] }>('/api/public/overview').catch(() => ({
          departments: [],
        })),
        apiRequest<typeof cmsBundle>('/api/cms/bundle').catch(() => cmsBundle),
      ]);
      setApps(appsRes.applications || []);
      setPublicDepts(ovRes.departments || []);
      setCmsBundle(bundleRes);

      if (isSuper || hasPermission(effectiveActor, 'accounts.view', departments)) {
        const accRes = await apiRequest<{
          accounts: UserProfile[];
          ebAllowlist: typeof ebAllowlist;
          securityViolations: typeof violations;
        }>('/api/super-admin/accounts').catch((err) => {
          setEbSignupLoadError(err instanceof Error ? err.message : 'Failed to load EB roster.');
          return null;
        });
        if (accRes) {
          setEbSignupLoadError(null);
          setAccounts(accRes.accounts || []);
          setEbAllowlist(accRes.ebAllowlist || []);
          setViolations(accRes.securityViolations || []);
        }
      }

      if (hasPermission(effectiveActor, 'qr.registry_view', departments)) {
        const qrRes = await apiRequest<{
          passes: QrPassRecord[];
          corrections: typeof qrCorrections;
        }>('/api/qr/registry').catch(() => null);
        if (qrRes) {
          setQrPasses(qrRes.passes || []);
          setQrCorrections(qrRes.corrections || []);
        }
      }

      if (isSuper) {
        const [admRes, logRes, tmRes] = await Promise.all([
          apiRequest<{ admins: typeof spoofAdmins }>('/api/applications/spoof/admins').catch(
            () => ({ admins: [] })
          ),
          apiRequest<{ logs: DecisionOverrideAudit[] }>('/api/applications/spoof/audit').catch(
            () => ({ logs: [] })
          ),
          apiRequest<{ logs: typeof testLogs }>('/api/super-admin/test-mode/audit').catch(() => ({
            logs: [],
          })),
        ]);
        setSpoofAdmins(admRes.admins || []);
        setSpoofLogs(logRes.logs || []);
        setTestLogs(tmRes.logs || []);
      }
    } finally {
      setLoading(false);
    }
  }, [departments, effectiveActor, isSuper]);

  const refreshAppsSilent = useCallback(async () => {
    try {
      const res = await apiRequest<{ applications: ConferenceApplication[] }>('/api/applications');
      setApps(res.applications || []);
    } catch {
      // Keep current list on transient background poll failure
    }
  }, []);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const navItems: ShellNavItem[] = [
    { id: 'overview', label: 'Overview & Statistics', group: 'Overview', icon: BarChart3 },
    { id: 'applications', label: `Applications (${apps.length})`, group: 'Admissions', icon: FileText },
    { id: 'ranked_experience', label: 'Ranked by Experience', group: 'Admissions', icon: Award },
    { id: 'recommendations', label: 'Head Recommendations', group: 'Admissions', icon: ClipboardCheck },
    { id: 'app_toggles', label: 'Registration Toggles', group: 'Admissions', icon: Sliders },
    { id: 'emails', label: 'Email Management', group: 'Communications', icon: Mail },
    { id: 'inquiries', label: 'Inquiries Inbox', group: 'Communications', icon: MessageSquare },

    { id: 'scanner', label: 'Live QR Scanner', group: 'Attendance & QR', icon: QrCode },
    { id: 'qr_registry', label: 'QR Attendance Registry', group: 'Attendance & QR', icon: Activity },
    { id: 'committees', label: 'Committees & Windows', group: 'Content & CMS', icon: Building2 },
    { id: 'sponsors', label: 'Sponsors', group: 'Content & CMS', icon: Building2 },
    ...(isSuper ? [{ id: 'eb_signups', label: 'EB Sign Ups', group: 'Governance', icon: UserPlus }] : []),
    { id: 'accounts', label: isSuper ? 'Accounts & Permissions' : 'Staff Directory', group: 'Governance', icon: Shield },
    ...(isSuper
      ? [
          { id: 'test_mode', label: 'Super IT Test Mode', group: 'Governance', icon: FlaskConical },
          { id: 'spoof_audit', label: 'Spoof & Override Logs', group: 'Governance', icon: KeyRound },
        ]
      : []),
  ];

  const handleDecision = async (app: ConferenceApplication, nextStatus: ApplicationStatus) => {
    try {
      await apiRequest(`/api/applications/${app.id}/decision`, {
        method: 'PATCH',
        body: {
          status: nextStatus,
          review_notes: reviewNotes || undefined,
          expected_status: app.status,
        },
      });
      addToast(`Application ${app.application_code} marked ${nextStatus}.`, 'success');
      setSelectedApp(null);
      setReviewNotes('');
      await loadAll();
    } catch (err) {
      addToast(err instanceof Error ? err.message : 'Decision failed.', 'error');
    }
  };

  const handleOverride = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!overrideTarget) return;
    try {
      await apiRequest(`/api/applications/${overrideTarget.id}/override`, {
        method: 'POST',
        body: { status: overrideStatus, reason: overrideReason },
      });
      addToast('Super Admin override recorded.', 'success');
      setOverrideTarget(null);
      setOverrideReason('');
      await loadAll();
    } catch (err) {
      addToast(err instanceof Error ? err.message : 'Override failed.', 'error');
    }
  };

  const handleSpoof = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!spoofTarget) return;
    try {
      await apiRequest(`/api/applications/${spoofTarget.id}/spoof`, {
        method: 'POST',
        body: {
          status: spoofStatus,
          attributed_admin_id: spoofStatus === 'pending' ? null : spoofAdminId,
          notes: spoofNotes || undefined,
        },
      });
      addToast('Stealth decision attribution saved (no emails triggered).', 'success');
      setSpoofTarget(null);
      setSpoofNotes('');
      await loadAll();
    } catch (err) {
      addToast(err instanceof Error ? err.message : 'Spoof failed.', 'error');
    }
  };

  const handleDeleteApp = async () => {
    if (!deleteAppTarget) return;
    try {
      await apiRequest(`/api/applications/${deleteAppTarget.id}`, { method: 'DELETE' });
      addToast('Application permanently deleted.', 'info');
      setDeleteAppTarget(null);
      setSelectedApp(null);
      await loadAll();
    } catch (err) {
      addToast(err instanceof Error ? err.message : 'Delete failed.', 'error');
    }
  };

  const exportApplicationsCsv = () => {
    const header = [
      'Code',
      'Name',
      'Email',
      'Phone',
      'EmergencyPhone',
      'EmergencyRelationship',
      'Type',
      'Department',
      'Gender',
      'Status',
      'AccountRegistered',
      'HeadRec',
      'DecisionBy',
    ];
    const rows = apps.map((a) => [
      a.application_code,
      `"${a.applicant_name.replace(/"/g, '""')}"`,
      a.email,
      a.phone || '',
      a.emergency_phone || '',
      a.emergency_contact_relationship || '',
      a.application_type,
      formatDepartmentDisplayName(a.application_type, a.position),
      a.gender || '',
      a.status,
      a.status === 'accepted' ? (a.has_registered_account ? 'Registered' : 'Not Registered') : '',
      a.head_recommendation || '',
      formatDecisionByLabel(a.status, a.decision_by_name),
    ]);
    const csv = [header.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `lismun-applications-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleDownloadRegisteredMembers = async () => {
    setExportingRegistered(true);
    try {
      const fresh = await apiRequest<{
        accounts: UserProfile[];
        ebAllowlist: typeof ebAllowlist;
        securityViolations: typeof violations;
      }>('/api/super-admin/accounts');

      const latestAccounts = fresh.accounts || [];
      setEbSignupLoadError(null);
      setAccounts(latestAccounts);
      setEbAllowlist(fresh.ebAllowlist || []);
      setViolations(fresh.securityViolations || []);

      const { csv, count } = buildRegisteredMembersCsv(latestAccounts);
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = REGISTERED_MEMBERS_CSV_FILENAME;
      link.style.display = 'none';
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);

      addToast(
        count > 0
          ? `Downloaded ${count} registered team member${count === 1 ? '' : 's'}.`
          : 'Downloaded empty spreadsheet header (no completed team signups yet).',
        count > 0 ? 'success' : 'info'
      );
    } catch (err) {
      addToast(
        err instanceof Error
          ? err.message
          : 'Unable to retrieve registered team members for export.',
        'error'
      );
    } finally {
      setExportingRegistered(false);
    }
  };

  const filteredApps = apps.filter((a) => {
    if (appFilterStatus === 'pending' && !['pending', 'received', 'under_review'].includes(a.status)) return false;
    if (appFilterStatus !== 'all' && appFilterStatus !== 'pending' && a.status !== appFilterStatus) return false;
    if (appFilterType !== 'all' && a.application_type !== appFilterType) return false;
    if (appSearch.trim()) {
      const match = applicationMatchesSearch(a, appSearch, {
        includeMedical: canViewMedical,
      });
      if (!match.matched) return false;
    }
    return true;
  });

  const recommendedApps = apps.filter((a) => Boolean(a.head_recommendation));
  const acceptedCount = apps.filter((a) => a.status === 'accepted').length;
  const pendingStage2Count = apps.filter((a) =>
    ['pending', 'received', 'under_review'].includes(a.status)
  ).length;
  const waitlistedCount = apps.filter((a) => a.status === 'waitlisted').length;
  const rejectedCount = apps.filter((a) => a.status === 'rejected').length;
  const insideVenueCount = qrPasses.filter((p) => p.inside).length;
  const tableRows = activeTab === 'recommendations' ? recommendedApps : filteredApps;

  return (
    <DashboardShell
      portalLabel={isSuperAdminRoute || isSuper ? 'Super Admin Control' : 'Admin Secretariat'}
      breadcrumbSection={navItems.find((n) => n.id === activeTab)?.label || 'Overview'}
      departmentTheme="secretariat"
      navItems={navItems}
      activeTab={activeTab}
      onSelectTab={setActiveTab}
      actions={
        <button
          type="button"
          onClick={() => navigate('/preview?preview=1')}
          className="portal-btn-secondary hidden py-1.5 text-[10px] sm:inline-flex"
        >
          <ExternalLink className="h-3.5 w-3.5" />
          <span>Live Site Preview</span>
        </button>
      }
    >
      {loading ? (
        <LoadingSkeleton rows={6} />
      ) : (
        <>
          {activeTab === 'overview' && (
            <div className="space-y-6">
              <PortalPageHeader
                kicker={isSuper ? 'Secretariat Command · Supreme Governance' : 'Secretariat Command'}
                title="Secretariat Command & Analytics"
                subtitle="Admissions velocity, Stage 2 adjudication backlog, credentialed attendance, and conference track allocation."
                actions={
                  <button
                    type="button"
                    onClick={exportApplicationsCsv}
                    className="portal-btn-primary"
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span>Export CSV</span>
                  </button>
                }
              />

              <MetricLedger
                items={[
                  {
                    label: 'Total Applications',
                    value: apps.length,
                    detail: `${recommendedApps.length} with head recs`,
                  },
                  {
                    label: 'Accepted',
                    value: acceptedCount,
                    detail: apps.length
                      ? `${Math.round((acceptedCount / apps.length) * 100)}% acceptance rate`
                      : 'Awaiting admissions',
                    accent: 'green',
                  },
                  {
                    label: 'Pending Stage 2 Review',
                    value: pendingStage2Count,
                    detail: `${waitlistedCount} waitlisted`,
                    accent: 'amber',
                  },
                  {
                    label: 'Inside Venue (QR)',
                    value: `${insideVenueCount} / ${qrPasses.length}`,
                    detail: 'Active credentials on floor',
                    accent: 'gold',
                  },
                ]}
              />

              <ProportionalDistributionBar
                title="Admissions Pipeline Distribution"
                segments={[
                  { label: 'Accepted', value: acceptedCount, color: '#86EFAC' },
                  { label: 'Pending Review', value: pendingStage2Count, color: '#D5BD8B' },
                  { label: 'Waitlisted', value: waitlistedCount, color: '#FCD34D' },
                  { label: 'Rejected', value: rejectedCount, color: '#FCA5A5' },
                ]}
              />

              <div className="portal-surface">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#263D59]/55 px-5 py-3.5">
                  <p className="font-mono text-[10px] tracking-[0.2em] text-[#B89A62] uppercase">
                    Track Distribution Matrix
                  </p>
                  <p className="font-mono text-[11px] tabular-nums text-[#E8E1D2]/55">
                    6 Conference Tracks
                  </p>
                </div>
                <div className="grid divide-y divide-[#263D59]/45 sm:grid-cols-3 sm:divide-x sm:divide-y-0 lg:grid-cols-6">
                  {(['delegate', 'chair', 'media', 'press', 'security', 'volunteers'] as const).map(
                    (t) => {
                      const count = apps.filter((a) => a.application_type === t).length;
                      const pct = apps.length > 0 ? Math.round((count / apps.length) * 100) : 0;
                      return (
                        <div key={t} className="p-4">
                          <div className="flex items-baseline justify-between gap-2">
                            <p className="font-mono text-[10px] tracking-[0.16em] text-[#B89A62] uppercase">
                              {t}
                            </p>
                            <span className="font-mono text-[10px] tabular-nums text-[#E8E1D2]/45">
                              {pct}%
                            </span>
                          </div>
                          <p className="mt-2 font-display text-3xl font-normal tabular-nums text-[#F3EDE0]">
                            {count}
                          </p>
                          <div className="mt-3 h-1 w-full bg-[#030914]">
                            <div
                              className="h-full bg-[#D5BD8B] transition-[width] duration-300"
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                        </div>
                      );
                    }
                  )}
                </div>
              </div>
            </div>
          )}

          {(activeTab === 'applications' || activeTab === 'recommendations') && (
            <div className="space-y-6">
              <PortalPageHeader
                kicker={
                  activeTab === 'recommendations'
                    ? 'Stage 1 -> Stage 2 Hand-Off'
                    : 'Conference Admissions Registry'
                }
                title={
                  activeTab === 'recommendations'
                    ? `Head Recommendations Queue (${recommendedApps.length})`
                    : 'All Conference Applications'
                }
                subtitle={
                  activeTab === 'recommendations'
                    ? 'Applicants carrying Department Head recommendations queued for final Secretariat adjudication.'
                    : 'Inspect applicant dossiers, uploaded attachments, emergency contacts, Stage 2 decisions, and staff registration status.'
                }
              />

              {activeTab === 'applications' && (
                <div className="portal-surface grid gap-3 p-4 sm:grid-cols-3">
                  <div className="relative">
                    <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-[#B89A62]/75" />
                    <input
                      placeholder={
                        canViewMedical
                          ? 'Search name, email, code, or medical condition...'
                          : 'Search applicant name, email, code...'
                      }
                      value={appSearch}
                      onChange={(e) => setAppSearch(e.target.value)}
                      className="portal-input pl-9"
                    />
                  </div>
                  <select
                    value={appFilterType}
                    onChange={(e) => setAppFilterType(e.target.value)}
                    className="portal-select"
                  >
                    <option value="all">All Tracks</option>
                    <option value="delegate">Delegate</option>
                    <option value="chair">Chair</option>
                    <option value="media">Media</option>
                    <option value="press">Press</option>
                    <option value="security">Security</option>
                    <option value="volunteers">Volunteers</option>
                  </select>
                  <div className="flex flex-wrap gap-2 sm:col-span-3">
                    {[
                      { id: 'all' as const, label: 'All', count: apps.length },
                      { id: 'pending' as const, label: 'Pending', count: apps.filter((a) => ['pending', 'received', 'under_review'].includes(a.status)).length },
                      { id: 'accepted' as const, label: 'Accepted', count: acceptedCount },
                      { id: 'rejected' as const, label: 'Rejected', count: rejectedCount },
                      { id: 'waitlisted' as const, label: 'Waitlisted', count: waitlistedCount },
                    ].map((tab) => (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setAppFilterStatus(tab.id)}
                        className={`border px-4 py-2 font-mono text-[10px] tracking-[0.12em] uppercase transition-colors ${appFilterStatus === tab.id ? 'border-[#D5BD8B] bg-[#D5BD8B]/10 text-[#F3EDE0]' : 'border-[#263D59] text-[#B9C6D8] hover:border-[#8CA2BD]'}`}
                      >
                        {tab.label} ({tab.count})
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {tableRows.length === 0 ? (
                <EmptyState
                  title="No Applications Matching Filter"
                  description="Submitted applications from the public portal and Registration modal will appear here."
                />
              ) : (
                <div className="portal-surface overflow-x-auto">
                  <table className="w-full text-left font-sans text-xs">
                    <thead className="border-b border-[#263D59]/75 bg-[#040B18]/90 font-mono text-[10px] tracking-[0.16em] text-[#B89A62] uppercase">
                      <tr>
                        <th className="px-4 py-3">Applicant</th>
                        <th className="px-4 py-3">Department</th>
                        <th className="px-4 py-3">Head Rec</th>
                        <th className="px-4 py-3">Status &amp; Decision Maker</th>
                        <th className="px-4 py-3">Account</th>
                        <th className="px-4 py-3 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#263D59]/45">
                      {tableRows.map((a) => {
                        const isStaffTrack = !['delegate', 'chair'].includes(a.application_type);
                        return (
                        <tr key={a.id} className="transition-colors hover:bg-[#040B18]/70">
                          <td className="px-4 py-3">
                            <p className="font-medium text-[#F3EDE0]">{a.applicant_name}</p>
                            <p className="mt-0.5 font-mono text-[11px] tabular-nums text-[#E8E1D2]/58">
                              {a.application_code} · {a.email}
                            </p>
                            {a.medical_has_conditions && (
                              <p className="mt-1 inline-flex items-center gap-1.5 font-mono text-[9px] tracking-[0.14em] text-[#FCA5A5] uppercase">
                                <span aria-hidden="true" className="inline-block h-1.5 w-1.5 bg-[#FCA5A5]" />
                                <span>Confidential Medical Flag</span>
                              </p>
                            )}
                            {(() => {
                              if (activeTab !== 'applications' || !canViewMedical || !appSearch.trim()) {
                                return null;
                              }
                              const medMatch = applicationMatchesSearch(a, appSearch, {
                                includeMedical: true,
                              });
                              if (!medMatch.matchedMedical) return null;
                              return (
                                <p className="mt-1 line-clamp-2 max-w-md border border-[#DC2626]/40 bg-[#16080D]/80 px-2 py-0.5 text-[11px] text-[#FCA5A5]">
                                  Medical match: {medMatch.medicalText}
                                </p>
                              );
                            })()}
                          </td>
                          <td className="px-4 py-3">
                            <StatusLabel
                              status={`${formatDepartmentDisplayName(a.application_type, a.position)}${a.gender ? ` · ${a.gender}` : ''}`}
                              tone="gold"
                            />
                          </td>
                          <td className="px-4 py-3">
                            {a.head_recommendation ? (
                              <div>
                                <StatusLabel status={a.head_recommendation} />
                                {a.recommended_by_name && (
                                  <p className="mt-1 font-mono text-[10px] text-[#E8E1D2]/55">
                                    by {a.recommended_by_name}
                                  </p>
                                )}
                              </div>
                            ) : (
                              <span className="font-mono text-[10px] text-[#E8E1D2]/38">None yet</span>
                            )}
                          </td>
                          <td className="px-4 py-3">
                            <StatusLabel status={a.status} />
                            {a.decision_by_name && (
                              <p className="mt-1 font-mono text-[10px] text-[#E8E1D2]/60">
                                {formatDecisionByLabel(a.status, a.decision_by_name)}
                              </p>
                            )}
                          </td>
                          <td className="px-4 py-3">
                            {a.status === 'accepted' && isStaffTrack ? (
                              <StatusLabel
                                status={a.has_registered_account ? 'Registered' : 'Not Registered'}
                                tone={a.has_registered_account ? 'green' : 'amber'}
                              />
                            ) : (
                              <span className="font-mono text-[10px] text-[#E8E1D2]/38">—</span>
                            )}
                          </td>
                          <td className="px-4 py-3">
                            <div className="flex flex-nowrap items-center justify-end gap-1.5 whitespace-nowrap">
                              <button
                                type="button"
                                onClick={() => setSelectedApp(a)}
                                className="portal-btn-secondary px-2.5 py-1 text-[10px]"
                              >
                                Inspect
                              </button>
                              {isSuper && (
                                <>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setOverrideTarget(a);
                                      setOverrideStatus(a.status);
                                    }}
                                    className="inline-flex items-center border border-[#D97706]/55 bg-[#161006] px-2.5 py-1 font-mono text-[10px] tracking-[0.12em] text-[#FCD34D] uppercase whitespace-nowrap shrink-0 transition-colors hover:border-[#FCD34D]"
                                  >
                                    Override
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setSpoofTarget(a);
                                      setSpoofStatus(a.status);
                                      setSpoofAdminId(spoofAdmins[0]?.user_id || '');
                                    }}
                                    className="portal-btn-primary px-2.5 py-1 text-[10px]"
                                  >
                                    Spoof
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setDeleteAppTarget(a)}
                                    className="portal-btn-danger px-2.5 py-1 text-[10px]"
                                  >
                                    Del
                                  </button>
                                </>
                              )}
                            </div>
                          </td>
                        </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {activeTab === 'ranked_experience' && (
            <RankedByExperienceView
              apps={apps}
              loading={loading}
              isAdmin={true}
              canViewMedical={canViewMedical}
              canReviewCertificates={true}
              onRefresh={loadAll}
              onSilentRefresh={refreshAppsSilent}
              onOpenFullReview={(app) => setSelectedApp(app)}
            />
          )}

          {activeTab === 'app_toggles' && (
            <div className="space-y-6">
              <PortalPageHeader
                kicker="Intake Gateways"
                title="Public Registration Toggles"
                subtitle="Open or close live submission forms on the public portal for each track and department."
              />

              <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                {publicDepts
                  .filter((d) => d.has_public_intake || d.slug === 'dcc')
                  .map((d) => {
                    const directPath =
                      d.slug === 'security'
                        ? '/apply/security'
                        : d.slug === 'media_press' || d.slug === 'press'
                          ? '/apply/press'
                          : d.slug === 'volunteers'
                            ? '/apply/volunteers'
                            : null;
                    const directLabel =
                      d.slug === 'media_press' ? 'Press' : d.name;

                    const copyDirectLink = async () => {
                      if (!directPath) return;
                      const url = `${window.location.origin}${directPath}`;
                      try {
                        if (navigator.clipboard?.writeText) {
                          await navigator.clipboard.writeText(url);
                        } else {
                          const input = document.createElement('textarea');
                          input.value = url;
                          input.setAttribute('readonly', '');
                          input.style.position = 'fixed';
                          input.style.opacity = '0';
                          document.body.appendChild(input);
                          input.select();
                          document.execCommand('copy');
                          document.body.removeChild(input);
                        }
                        addToast('Application link copied', 'success');
                      } catch {
                        addToast('Unable to copy link. Copy it manually.', 'error');
                      }
                    };

                    return (
                      <div
                        key={d.id}
                        className="portal-surface flex flex-col justify-between gap-4 p-5"
                      >
                        <div className="flex items-start justify-between gap-4">
                          <div className="min-w-0">
                            <p className="font-display text-2xl font-medium text-[#F3EDE0]">{d.name}</p>
                            <div className="mt-1.5 flex flex-wrap items-center gap-3">
                              <span className="font-mono text-[10px] tracking-[0.16em] text-[#B89A62] uppercase">
                                {d.slug}
                              </span>
                              <StatusLabel
                                status={d.registration_open ? 'Open' : 'Closed'}
                                tone={d.registration_open ? 'green' : 'red'}
                              />
                            </div>
                            {directPath && (
                              <p className="mt-2 truncate font-mono text-[11px] text-[#83B5ED]/85">
                                {directPath}
                              </p>
                            )}
                          </div>
                          <button
                            type="button"
                            onClick={async () => {
                              await apiRequest(`/api/departments/${d.slug}/registration`, {
                                method: 'PATCH',
                                body: { registration_open: !d.registration_open },
                              });
                              addToast(`Toggled ${d.name} registration.`, 'success');
                              await loadAll();
                            }}
                            className={`shrink-0 ${d.registration_open ? 'portal-btn-secondary' : 'portal-btn-primary'}`}
                          >
                            {d.registration_open ? 'Close Track' : 'Open Track'}
                          </button>
                        </div>

                        {directPath && (
                          <div className="flex items-center justify-end border-t border-[#263D59]/45 pt-3">
                            <button
                              type="button"
                              onClick={() => void copyDirectLink()}
                              aria-label={`Copy ${directLabel} application link`}
                              className="portal-btn-secondary min-h-[36px] px-3 py-1.5 text-[11px]"
                            >
                              <Copy className="h-3.5 w-3.5" />
                              <span>Copy Link</span>
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })}
              </div>
            </div>
          )}

          {activeTab === 'emails' && <EmailsDashboardView />}
          {activeTab === 'inquiries' && <InquiriesManagerView />}
    
          {activeTab === 'scanner' && <LiveQrScannerWorkspace />}

          {activeTab === 'qr_registry' && (
            <div className="space-y-6">
              <PortalPageHeader
                kicker="Attendance Audit & Overrides"
                title="QR Attendance Registry & Corrections"
                subtitle="Apply audited status corrections across individual passes or perform a Super Admin conference-day reset."
              />

              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  try {
                    await apiRequest('/api/qr/manual-correct', {
                      method: 'POST',
                      body: { pass_id: corrPassId, action: corrAction, reason: corrReason },
                    });
                    setCorrReason('');
                    addToast('Manual QR correction applied & logged.', 'success');
                    await loadAll();
                  } catch (err) {
                    addToast(err instanceof Error ? err.message : 'Correction failed.', 'error');
                  }
                }}
                className="portal-surface grid gap-3 p-5 sm:grid-cols-4"
              >
                <select
                  required
                  value={corrPassId}
                  onChange={(e) => setCorrPassId(e.target.value)}
                  className="portal-select"
                >
                  <option value="">Select Badge Holder...</option>
                  {qrPasses.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.full_name} ({p.pass_code})
                    </option>
                  ))}
                </select>
                <select
                  value={corrAction}
                  onChange={(e) => setCorrAction(e.target.value)}
                  className="portal-select"
                >
                  <option value="mark_checked_in">Mark Checked In</option>
                  <option value="mark_checked_out">Mark Checked Out</option>
                  <option value="clear_checkin">Clear Check-In Stamp</option>
                  <option value="toggle_active">Toggle Active / Revoked</option>
                </select>
                <input
                  required
                  minLength={4}
                  placeholder="Audit Rationale (min 4 chars) *"
                  value={corrReason}
                  onChange={(e) => setCorrReason(e.target.value)}
                  className="portal-input"
                />
                <button type="submit" className="portal-btn-primary">
                  Apply Correction
                </button>
              </form>

              {isSuper && (
                <div className="border border-[#DC2626]/45 bg-[#12070B]/90 p-5">
                  <p className="font-mono text-[10px] tracking-[0.2em] text-[#FCA5A5] uppercase">
                    Destructive Operation · Super Admin Exclusive
                  </p>
                  <h3 className="mt-1 font-display text-2xl font-medium text-[#FCA5A5]">
                    Global Attendance Reset
                  </h3>
                  <p className="mt-1.5 font-sans text-xs leading-relaxed text-[#E8E1D2]/75">
                    Clears all active venue check-in/check-out stamps across every pass and deletes scan check-in history. Type exact word{' '}
                    <code className="bg-[#030914] px-1.5 py-0.5 font-mono text-[#FCA5A5]">RESET</code> to confirm.
                  </p>
                  <div className="mt-4 flex flex-wrap items-center gap-3">
                    <input
                      placeholder='Type "RESET"'
                      value={resetConfirmText}
                      onChange={(e) => setResetConfirmText(e.target.value)}
                      className="portal-input w-56 border-[#DC2626]/55 font-mono"
                    />
                    <button
                      type="button"
                      onClick={async () => {
                        try {
                          await apiRequest('/api/qr/reset-all', {
                            method: 'POST',
                            body: { confirmation: resetConfirmText },
                          });
                          setResetConfirmText('');
                          addToast('Global QR attendance reset complete.', 'info');
                          await loadAll();
                        } catch (err) {
                          addToast(err instanceof Error ? err.message : 'Reset failed.', 'error');
                        }
                      }}
                      className="portal-btn-danger"
                    >
                      Execute Global Reset
                    </button>
                  </div>
                </div>
              )}

              {qrCorrections.length > 0 && (
                <div className="portal-surface">
                  <div className="border-b border-[#263D59]/55 px-5 py-3">
                    <p className="font-mono text-[10px] tracking-[0.18em] text-[#B89A62] uppercase">
                      Recent Manual Corrections ({qrCorrections.length})
                    </p>
                  </div>
                  <div className="divide-y divide-[#263D59]/45">
                    {qrCorrections.slice(0, 10).map((c) => (
                      <div
                        key={c.id}
                        className="flex flex-wrap items-center justify-between gap-2 px-5 py-3 text-xs"
                      >
                        <div className="flex flex-wrap items-center gap-3">
                          <StatusLabel status={c.action} tone="amber" />
                          <span className="font-medium text-[#F3EDE0]">{c.actor_name}</span>
                          <span className="text-[#E8E1D2]/70">{c.reason}</span>
                        </div>
                        <span className="font-mono text-[10px] tabular-nums text-[#E8E1D2]/50">
                          {new Date(c.created_at).toLocaleString()}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {activeTab === 'committees' && <CommitteesManagerView />}
          {activeTab === 'sponsors' && <SponsorsManagerView />}

          {activeTab === 'eb_signups' && isSuper && (
            <div className="space-y-6">
              <PortalPageHeader
                kicker="Team Account Onboarding"
                title="Account Setup"
                subtitle="One permanent setup link for every existing team account. Members verify their registered email before setting or changing their password."
                actions={
                  <button
                    type="button"
                    onClick={() => void loadAll()}
                    className="portal-btn-secondary"
                  >
                    <Activity className="h-3.5 w-3.5" /> Refresh Accounts
                  </button>
                }
              />
              <div className="flex flex-col gap-3 border border-[#B89A62]/45 bg-[#071426]/90 px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <p className="font-mono text-[10px] tracking-[0.18em] text-[#B89A62] uppercase">
                    Registered Team Roster Export
                  </p>
                  <p className="mt-1 text-xs text-[#E8E1D2]/70">
                    Export every Executive Board member, Department Head, Co-Head, Admin, and Staff account with a confirmed completed signup.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => void handleDownloadRegisteredMembers()}
                  disabled={exportingRegistered}
                  className="inline-flex w-full shrink-0 items-center justify-center gap-2 border border-[#D5BD8B]/75 bg-gradient-to-r from-[#0F2442] via-[#132C50] to-[#1B3A66] px-4 py-2.5 font-mono text-[11px] font-semibold tracking-[0.14em] text-[#F3EDE0] uppercase shadow-md shadow-black/30 transition-all hover:border-[#F3EDE0] hover:bg-[#193760] hover:text-[#D5BD8B] disabled:cursor-wait disabled:opacity-60 sm:w-auto whitespace-nowrap"
                >
                  <Download className="h-4 w-4 text-[#D5BD8B]" />
                  <span>
                    {exportingRegistered ? 'Preparing Export...' : 'Download All Registered Members'}
                  </span>
                </button>
              </div>
              <MetricLedger
                items={[
                  { label: 'Team Accounts', value: accounts.filter((account) => account.role !== 'super_admin').length, detail: 'All non-Super-Admin accounts' },
                  { label: 'Setup Completed', value: accounts.filter((account) => account.role !== 'super_admin' && Boolean(getConfirmedSignupTimestamp(account))).length, detail: 'Confirmed signup or setup completion', accent: 'green' },
                  { label: 'Not Yet Recorded', value: accounts.filter((account) => account.role !== 'super_admin' && !getConfirmedSignupTimestamp(account)).length, detail: 'No completion record yet', accent: 'amber' },
                ]}
              />
              {ebSignupLoadError && (
                <div className="border border-red-500/40 bg-red-950/30 p-4 text-sm text-red-200">
                  <strong>Account roster failed to load.</strong>
                  <p className="mt-1 font-mono text-xs break-all">{ebSignupLoadError}</p>
                  <p className="mt-2">Use Refresh Accounts to retry.</p>
                </div>
              )}
              <section className="portal-surface space-y-3 p-5">
                <div>
                  <h3 className="font-display text-2xl font-medium text-[#D5BD8B]">Permanent Shared Account Setup Link</h3>
                  <p className="mt-1 text-sm text-[#b8c8dc]/75">This URL has no expiry date. Each person must enter the email already attached to their account and verify the one-time code sent to that inbox. Verification codes expire after 10 minutes; the shared link does not.</p>
                </div>
                <div className="flex flex-col gap-2 sm:flex-row">
                  <div className="min-w-0 flex-1 break-all border border-[#263D59] bg-[#030914] p-3 font-mono text-sm text-[#9fc5ee]">{window.location.origin}/account-setup</div>
                  <button
                    type="button"
                    onClick={() => void navigator.clipboard.writeText(window.location.origin + '/account-setup').then(() => addToast('Account setup link copied.', 'success')).catch(() => addToast('Copy failed. Select and copy the link manually.', 'error'))}
                    className="portal-btn-primary"
                  >
                    <Copy className="h-3.5 w-3.5" /> Copy Setup Link
                  </button>
                  <button type="button" onClick={() => navigate('/account-setup')} className="portal-btn-secondary">
                    <ExternalLink className="h-3.5 w-3.5" /> Open Link
                  </button>
                </div>
              </section>
              <section className="portal-surface space-y-4 p-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h3 className="font-display text-2xl font-medium text-[#D5BD8B]">All Team Accounts</h3>
                    <p className="text-sm text-[#b8c8dc]/70">Includes Executive Board, Department Heads, Admins, and Staff. Displays accounts with confirmed signup or shared-setup completion.</p>
                  </div>
                  <input
                    value={ebSignupSearch}
                    onChange={(e) => setEbSignupSearch(e.target.value)}
                    placeholder="Search name, email, role, department…"
                    className="portal-input w-full sm:max-w-sm"
                  />
                </div>
                <div className="max-h-[65vh] overflow-auto border border-[#263D59]/70">
                  <table className="w-full min-w-[760px] text-left text-sm">
                    <thead className="sticky top-0 bg-[#0b1b30] font-mono text-[10px] uppercase tracking-wider text-[#9fc5ee]">
                      <tr>
                        <th className="p-3">Member</th><th className="p-3">Email</th><th className="p-3">Role</th><th className="p-3">Department</th><th className="p-3">Title</th><th className="p-3">Setup Status</th><th className="p-3">Account Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {accounts.filter((account) => account.role !== 'super_admin').filter((account) => {
                        const q = ebSignupSearch.trim().toLowerCase();
                        return !q || [account.full_name, account.email, account.role, account.department_slug, account.title].some((value) => String(value || '').toLowerCase().includes(q));
                      }).map((account) => {
                        const completedAt = getConfirmedSignupTimestamp(account);
                        return (
                        <tr key={account.user_id} className="border-t border-[#263D59]/70 text-[#dce7f5]">
                          <td className="p-3">{account.full_name || '—'}</td>
                          <td className="p-3">{account.email || '—'}</td>
                          <td className="p-3 capitalize">{String(account.role || '—').replace(/_/g, ' ')}</td>
                          <td className="p-3 capitalize">{String(account.department_slug || '—').replace(/_/g, ' ')}</td>
                          <td className="p-3 capitalize">{account.title || '—'}</td>
                          <td className="p-3"><span className={completedAt ? 'text-emerald-300' : 'text-amber-200'}>{completedAt ? `Completed · ${new Date(completedAt).toLocaleDateString()}` : 'Not recorded'}</span></td>
                          <td className="p-3"><span className={account.is_active ? 'text-emerald-300' : 'text-amber-200'}>{account.is_active ? 'Active' : 'Inactive'}</span></td>
                        </tr>
                        );
                      })}
                      {accounts.filter((account) => account.role !== 'super_admin').length === 0 && (
                        <tr><td colSpan={7} className="p-8 text-center text-[#b8c8dc]/65">No team accounts found. Refresh the account list or check account permissions.</td></tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </section>
            </div>
          )}

          {activeTab === 'accounts' && (
            <div className="space-y-6">
              <PortalPageHeader
                kicker={isSuper ? 'Identity & Access Control' : 'Authorized Personnel'}
                title={
                  isSuper ? 'Accounts, RBAC Permissions & EB Onboarding' : 'Authorized Staff Directory'
                }
                subtitle={
                  isSuper
                    ? `Provision institutional accounts with ${ALL_PERMISSION_KEYS.length}-key permission scoping, manage EB allowlists, and audit access violations.`
                    : 'Directory of verified Secretariat officers, Department Heads, Executive Board members, and floor staff.'
                }
              />

              {isSuper && (
                <>
                  <form
                    onSubmit={async (e) => {
                      e.preventDefault();
                      try {
                        const res = await apiRequest<{ setupLink?: string | null }>(
                          '/api/super-admin/accounts',
                          {
                            method: 'POST',
                            body: {
                              email: newAccEmail,
                              full_name: newAccName,
                              role: newAccRole,
                              department_slug: newAccRole === 'admin' ? null : newAccDept,
                              gender: isSectionedDepartment(newAccDept) ? newAccGender : null,
                              password: newAccPassword || undefined,
                              permissions: newAccPerms,
                            },
                          }
                        );
                        setNewAccEmail('');
                        setNewAccName('');
                        setNewAccPassword('');
                        if (res.setupLink) {
                          setLastSetupLink(`${window.location.origin}${res.setupLink}`);
                        }
                        addToast('Account provisioned successfully.', 'success');
                        await loadAll();
                      } catch (err) {
                        addToast(err instanceof Error ? err.message : 'Account creation failed.', 'error');
                      }
                    }}
                    className="portal-surface space-y-4 p-5"
                  >
                    <p className="flex items-center gap-2 font-mono text-[11px] tracking-[0.16em] text-[#B89A62] uppercase">
                      <UserPlus className="h-4 w-4" />
                      <span>Provision New Account ({ALL_PERMISSION_KEYS.length}-Key Permissions Matrix)</span>
                    </p>
                    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
                      <input
                        required
                        type="email"
                        placeholder="Email *"
                        value={newAccEmail}
                        onChange={(e) => setNewAccEmail(e.target.value)}
                        className="portal-input"
                      />
                      <input
                        required
                        placeholder="Full Name *"
                        value={newAccName}
                        onChange={(e) => setNewAccName(e.target.value)}
                        className="portal-input"
                      />
                      <select
                        value={newAccRole}
                        onChange={(e) => setNewAccRole(e.target.value as UserRole)}
                        className="portal-select"
                      >
                        <option value="admin">Admin</option>
                        <option value="department_head">Department Head</option>
                        <option value="executive_board">Executive Board</option>
                        <option value="staff">Staff Member</option>
                      </select>
                      {newAccRole !== 'admin' && (
                        <select
                          value={newAccDept}
                          onChange={(e) => setNewAccDept(e.target.value)}
                          className="portal-select"
                        >
                          {CORE_DEPARTMENTS.map((d) => (
                            <option key={d.slug} value={d.slug}>
                              {d.name}
                            </option>
                          ))}
                        </select>
                      )}
                      {isSectionedDepartment(newAccDept) && newAccRole !== 'admin' && (
                        <select
                          value={newAccGender}
                          onChange={(e) => setNewAccGender(e.target.value as GenderSection)}
                          className="portal-select"
                        >
                          <option value="male">Male Division</option>
                          <option value="female">Female Division</option>
                        </select>
                      )}
                    </div>

                    <input
                      type="password"
                      minLength={10}
                      placeholder="Optional initial password (leave blank to generate 7-day setup link)"
                      value={newAccPassword}
                      onChange={(e) => setNewAccPassword(e.target.value)}
                      className="portal-input"
                    />
                    <details className="border border-[#263D59]/55 bg-[#030914]/65 p-3">
                      <summary className="cursor-pointer font-mono text-[11px] tracking-[0.14em] text-[#83B5ED] uppercase">
                        Customize {ALL_PERMISSION_KEYS.length} Granular Permissions (Optional)
                      </summary>
                      <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                        {ALL_PERMISSION_KEYS.map((key) => (
                          <label
                            key={key}
                            className="flex items-center gap-2 font-mono text-[11px] text-[#E8E1D2]/80"
                          >
                            <input
                              type="checkbox"
                              checked={Boolean(newAccPerms[key])}
                              onChange={(e) =>
                                setNewAccPerms((p) => ({ ...p, [key]: e.target.checked }))
                              }
                            />
                            <span>{key}</span>
                          </label>
                        ))}
                      </div>
                    </details>
                    <button type="submit" className="portal-btn-primary">
                      Create Account &amp; Issue Setup Link
                    </button>
                  </form>

                  {lastSetupLink && (
                    <div className="flex flex-wrap items-center justify-between gap-3 border border-[#16A34A]/50 bg-[#05140E] p-4 text-xs">
                      <div>
                        <p className="font-mono text-[10px] tracking-[0.16em] text-[#86EFAC] uppercase">
                          7-Day Setup Link Generated
                        </p>
                        <p className="mt-1 font-mono text-[#E8E1D2] break-all">{lastSetupLink}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          navigator.clipboard.writeText(lastSetupLink);
                          addToast('Setup link copied.', 'success');
                        }}
                        className="portal-btn-secondary"
                      >
                        <Copy className="h-3.5 w-3.5" /> Copy
                      </button>
                    </div>
                  )}

                  <section className="portal-surface space-y-4 p-5">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <p className="font-mono text-[11px] tracking-[0.16em] text-[#B89A62] uppercase">
                          Bulk Account Import (Up to 100 Rows)
                        </p>
                        <p className="mt-1 text-xs text-[#E8E1D2]/65">
                          Upload CSV or paste spreadsheet rows with columns: <span className="font-mono text-[#9FC5EE]">email, full_name, role, department_slug, gender, title, eb_rank</span>.
                        </p>
                      </div>
                      <label className="portal-btn-secondary cursor-pointer">
                        <span>Upload CSV File</span>
                        <input
                          type="file"
                          accept=".csv,text/csv"
                          className="hidden"
                          onChange={async (e) => {
                            const file = e.target.files?.[0];
                            if (!file) return;
                            const text = await file.text();
                            setBulkRosterText(text);
                            setBulkRosterRows(parseBulkRosterCsv(text));
                            setBulkImportResults([]);
                            e.target.value = '';
                          }}
                        />
                      </label>
                    </div>

                    <textarea
                      rows={4}
                      placeholder={'email,full_name,role,department_slug,gender,title,eb_rank\nalice@lismun.org,Alice Hassan,executive_board,pr,,PR Member,member'}
                      value={bulkRosterText}
                      onChange={(e) => {
                        const text = e.target.value;
                        setBulkRosterText(text);
                        setBulkRosterRows(parseBulkRosterCsv(text));
                      }}
                      className="portal-input font-mono text-xs"
                    />

                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <span className="font-mono text-[11px] text-[#E8E1D2]/65">
                        Parsed rows ready: <strong className="text-[#D5BD8B]">{bulkRosterRows.length}</strong>
                      </span>
                      <button
                        type="button"
                        disabled={bulkImporting || bulkRosterRows.length === 0}
                        onClick={async () => {
                          setBulkImporting(true);
                          try {
                            const res = await apiRequest<{
                              summary: { created: number; skipped: number; failed: number };
                              results: typeof bulkImportResults;
                            }>('/api/super-admin/bulk', {
                              method: 'POST',
                              body: { rows: bulkRosterRows.slice(0, 100) },
                            });
                            setBulkImportResults(res.results || []);
                            addToast(
                              `Bulk import finished: ${res.summary.created} created, ${res.summary.skipped} skipped, ${res.summary.failed} failed.`,
                              res.summary.failed > 0 ? 'warning' : 'success'
                            );
                            await loadAll();
                          } catch (err) {
                            addToast(err instanceof Error ? err.message : 'Bulk import failed.', 'error');
                          } finally {
                            setBulkImporting(false);
                          }
                        }}
                        className="portal-btn-primary disabled:opacity-50"
                      >
                        {bulkImporting ? 'Importing Roster...' : 'Run Bulk Import'}
                      </button>
                    </div>

                    {bulkImportResults.length > 0 && (
                      <div className="max-h-60 overflow-auto border border-[#263D59]/65 bg-[#030914]/70">
                        <table className="w-full text-left text-xs">
                          <thead className="bg-[#0B1B30] font-mono text-[10px] tracking-[0.14em] text-[#B89A62] uppercase">
                            <tr>
                              <th className="px-3 py-2">#</th>
                              <th className="px-3 py-2">Email</th>
                              <th className="px-3 py-2">Status</th>
                              <th className="px-3 py-2">Result / Setup Link</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-[#263D59]/45">
                            {bulkImportResults.map((r) => (
                              <tr key={`${r.row}-${r.email}`}>
                                <td className="px-3 py-2 font-mono text-[#E8E1D2]/55">{r.row}</td>
                                <td className="px-3 py-2 text-[#F3EDE0]">{r.email || '—'}</td>
                                <td className="px-3 py-2">
                                  <StatusLabel status={r.status} />
                                </td>
                                <td className="px-3 py-2 font-mono text-[11px] text-[#9FC5EE] break-all">
                                  {r.setupLink ? `${window.location.origin}${r.setupLink}` : r.reason || '—'}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </section>

                  <div className="grid gap-4 lg:grid-cols-2">
                    <form
                      onSubmit={async (e) => {
                        e.preventDefault();
                        try {
                          await apiRequest('/api/super-admin/eb-allowlist', {
                            method: 'POST',
                            body: {
                              email: allowEmail,
                              full_name: allowName,
                              department_slug: allowDept,
                              eb_rank: allowRank,
                            },
                          });
                          setAllowEmail('');
                          setAllowName('');
                          addToast('EB allowlist member added.', 'success');
                          await loadAll();
                        } catch (err) {
                          addToast(err instanceof Error ? err.message : 'Failed.', 'error');
                        }
                      }}
                      className="portal-surface space-y-3 p-5"
                    >
                      <p className="font-mono text-[11px] tracking-[0.16em] text-[#B89A62] uppercase">
                        EB Pre-Approved Allowlist ({ebAllowlist.length})
                      </p>
                      <div className="grid gap-2.5 sm:grid-cols-2">
                        <input
                          required
                          type="email"
                          placeholder="EB Email *"
                          value={allowEmail}
                          onChange={(e) => setAllowEmail(e.target.value)}
                          className="portal-input"
                        />
                        <input
                          required
                          placeholder="Full Name *"
                          value={allowName}
                          onChange={(e) => setAllowName(e.target.value)}
                          className="portal-input"
                        />
                        <select
                          value={allowDept}
                          onChange={(e) => setAllowDept(e.target.value)}
                          className="portal-select"
                        >
                          {CORE_DEPARTMENTS.map((d) => (
                            <option key={d.slug} value={d.slug}>
                              {d.name}
                            </option>
                          ))}
                        </select>
                        <select
                          value={allowRank}
                          onChange={(e) => setAllowRank(e.target.value)}
                          className="portal-select"
                        >
                          <option value="co_head">Co-Head</option>
                          <option value="head">Department Head</option>
                          <option value="designer">Designer</option>
                          <option value="marketing">Marketing</option>
                          <option value="member">Member</option>
                        </select>
                      </div>
                      <button type="submit" className="portal-btn-primary">
                        Add to EB Allowlist
                      </button>
                    </form>

                    <form
                      onSubmit={async (e) => {
                        e.preventDefault();
                        try {
                          const res = await apiRequest<{ inviteUrl?: string; signupUrl?: string }>(
                            '/api/invites/eb/admin-create',
                            {
                              method: 'POST',
                              body: {
                                mode: 'personal',
                                email: ebInvEmail,
                                department_slug: ebInvDept,
                                eb_role: ebInvRole,
                              },
                            }
                          );
                          setEbGeneratedUrl(`${window.location.origin}${res.inviteUrl || res.signupUrl}`);
                          setEbInvEmail('');
                          addToast('EB invite generated.', 'success');
                          await loadAll();
                        } catch (err) {
                          addToast(err instanceof Error ? err.message : 'Failed.', 'error');
                        }
                      }}
                      className="portal-surface space-y-3 p-5"
                    >
                      <p className="font-mono text-[11px] tracking-[0.16em] text-[#B89A62] uppercase">
                        EB Personal Invite &amp; Reusable Link
                      </p>
                      <div className="grid gap-2.5 sm:grid-cols-3">
                        <input
                          required
                          type="email"
                          placeholder="EB Email *"
                          value={ebInvEmail}
                          onChange={(e) => setEbInvEmail(e.target.value)}
                          className="portal-input"
                        />
                        <select
                          value={ebInvDept}
                          onChange={(e) => setEbInvDept(e.target.value)}
                          className="portal-select"
                        >
                          {CORE_DEPARTMENTS.map((d) => (
                            <option key={d.slug} value={d.slug}>
                              {d.name}
                            </option>
                          ))}
                        </select>
                        <select
                          value={ebInvRole}
                          onChange={(e) => setEbInvRole(e.target.value)}
                          className="portal-select"
                        >
                          <option value="co_head">Co-Head</option>
                          <option value="designer">Designer</option>
                          <option value="marketing">Marketing</option>
                        </select>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        <button type="submit" className="portal-btn-primary">
                          Issue 7-Day Email Invite
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            const r = await apiRequest<{ signupUrl: string }>('/api/invites/eb/admin-create', {
                              method: 'POST',
                              body: { mode: 'reusable_link' },
                            });
                            setEbGeneratedUrl(`${window.location.origin}${r.signupUrl}`);
                            addToast('Reusable EB signup link rotated & active.', 'success');
                          }}
                          className="portal-btn-secondary"
                        >
                          Rotate Reusable Link
                        </button>
                      </div>
                      {ebGeneratedUrl && (
                        <p className="font-mono text-[11px] text-[#86EFAC] break-all">
                          {ebGeneratedUrl}
                        </p>
                      )}
                    </form>
                  </div>
                </>
              )}

              <AccountManagementPanel
                accounts={accounts}
                departments={departments}
                isSuperAdmin={isSuper}
                onReload={loadAll}
                onSetupLink={(url) => {
                  setLastSetupLink(url);
                }}
              />

              {isSuper && violations.length > 0 && (
                <div className="portal-surface">
                  <div className="border-b border-[#263D59]/55 px-5 py-3">
                    <p className="font-mono text-[10px] tracking-[0.18em] text-[#FCA5A5] uppercase">
                      Security Violation &amp; Wrong-Portal Logs ({violations.length})
                    </p>
                  </div>
                  <div className="divide-y divide-[#263D59]/45">
                    {violations.slice(0, 10).map((v) => (
                      <div
                        key={v.id}
                        className="flex flex-wrap items-center justify-between gap-2 px-5 py-3 text-xs"
                      >
                        <div className="flex flex-wrap items-center gap-2.5">
                          <StatusLabel status={v.portal_attempted} tone="red" />
                          <span className="text-[#F3EDE0]">{v.attempted_email}</span>
                          <span className="text-[#E8E1D2]/60">{v.reason}</span>
                        </div>
                        <span className="font-mono text-[10px] tabular-nums text-[#E8E1D2]/50">
                          {new Date(v.created_at).toLocaleString()}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {activeTab === 'test_mode' && isSuper && (
            <div className="space-y-6">
              <PortalPageHeader
                kicker="Privilege Scoped Preview"
                title="Super IT Test Mode"
                subtitle="Launch an audited, sandboxed Department Head view in a separate session. No emails fire and all entries log to the audit trail."
              />

              <div className="portal-surface grid gap-4 p-6 sm:grid-cols-3">
                <select
                  value={testDept}
                  onChange={(e) => setTestDept(e.target.value)}
                  className="portal-select"
                >
                  {CORE_DEPARTMENTS.map((d) => (
                    <option key={d.slug} value={d.slug}>
                      {d.name}
                    </option>
                  ))}
                </select>
                {isSectionedDepartment(testDept) && (
                  <select
                    value={testSection}
                    onChange={(e) => setTestSection(e.target.value as GenderSection)}
                    className="portal-select"
                  >
                    <option value="male">Male Division</option>
                    <option value="female">Female Division</option>
                  </select>
                )}
                <button
                  type="button"
                  onClick={async () => {
                    try {
                      await launchAndEnterTestMode(
                        testDept,
                        isSectionedDepartment(testDept) ? testSection : null
                      );
                    } catch (err) {
                      addToast(err instanceof Error ? err.message : 'Test mode failed.', 'error');
                    }
                  }}
                  className="portal-btn-primary"
                >
                  <FlaskConical className="h-3.5 w-3.5" />
                  <span>Launch Test Mode</span>
                </button>
              </div>

              <div className="portal-surface overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-[#263D59]/60 bg-[#050E1C]/80 font-mono text-[10px] tracking-[0.16em] text-[#B89A62] uppercase">
                    <tr>
                      <th className="px-4 py-3">Action</th>
                      <th className="px-4 py-3">Actor</th>
                      <th className="px-4 py-3">Scope</th>
                      <th className="px-4 py-3">Timestamp</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#263D59]/45">
                    {testLogs.map((l) => (
                      <tr key={l.id}>
                        <td className="px-4 py-3">
                          <StatusLabel status={l.action} tone="amber" />
                        </td>
                        <td className="px-4 py-3 text-[#F3EDE0]">{l.actor_email}</td>
                        <td className="px-4 py-3 font-mono text-[#E8E1D2]/75">
                          {l.department_slug} {l.section ? `· ${l.section}` : ''}
                        </td>
                        <td className="px-4 py-3 font-mono text-[11px] tabular-nums text-[#E8E1D2]/55">
                          {new Date(l.created_at).toLocaleString()}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {activeTab === 'spoof_audit' && isSuper && (
            <div className="space-y-6">
              <PortalPageHeader
                kicker="Supreme Governance Ledger"
                title="Override & Attribution Audit"
                subtitle="Immutable history of administrative overrides and stealth decision attributions recorded by Super Admin authority."
              />

              <div className="portal-surface overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-[#263D59]/60 bg-[#050E1C]/80 font-mono text-[10px] tracking-[0.16em] text-[#B89A62] uppercase">
                    <tr>
                      <th className="px-4 py-3">Code &amp; Applicant</th>
                      <th className="px-4 py-3">Transition</th>
                      <th className="px-4 py-3">Type &amp; Reason</th>
                      <th className="px-4 py-3">Actor &amp; Timestamp</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#263D59]/45">
                    {spoofLogs.map((l) => (
                      <tr key={l.id}>
                        <td className="px-4 py-3">
                          <span className="font-mono text-[#D5BD8B]">{l.application_code}</span> ·{' '}
                          <span className="text-[#F3EDE0]">{l.applicant_name}</span>
                        </td>
                        <td className="px-4 py-3">
                          <span className="font-mono text-[#E8E1D2]/75">
                            {l.previous_status} → {l.new_status}
                          </span>
                        </td>
                        <td className="px-4 py-3">
                          <StatusLabel status={l.is_spoof ? 'Spoofed' : 'Override'} />
                          <p className="mt-1 text-[#E8E1D2]/70">{l.reason}</p>
                        </td>
                        <td className="px-4 py-3 text-[#E8E1D2]/75">
                          {l.actor_name} ·{' '}
                          <span className="font-mono text-[11px] text-[#E8E1D2]/50">
                            {new Date(l.created_at).toLocaleString()}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </>
      )}

      {/* Inspect & Review Modal */}
      {selectedApp &&
        createPortal(
          <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
            <div className="portal-modal-enter max-h-[90vh] w-full max-w-2xl overflow-y-auto border border-[#B89A62]/45 bg-[#050E1C] p-6 text-[#E8E1D2] shadow-2xl">
              <div className="flex items-start justify-between gap-4 border-b border-[#263D59]/55 pb-4">
                <div>
                  <p className="font-mono text-[10px] tracking-[0.2em] text-[#B89A62] uppercase">
                    {selectedApp.application_code} · {formatDepartmentDisplayName(selectedApp.application_type, selectedApp.position)}
                    {selectedApp.gender ? ` (${selectedApp.gender})` : ''}
                  </p>
                  <h3 className="mt-1 font-display text-3xl text-[#F3EDE0]">
                    {selectedApp.applicant_name}
                  </h3>
                  <div className="mt-2 flex flex-wrap items-center gap-2">
                    <StatusLabel status={selectedApp.status} />
                    {selectedApp.status === 'accepted' && !['delegate', 'chair'].includes(selectedApp.application_type) && (
                      <StatusLabel
                        status={selectedApp.has_registered_account ? 'Registered' : 'Not Registered'}
                        tone={selectedApp.has_registered_account ? 'green' : 'amber'}
                      />
                    )}
                    {selectedApp.decision_by_name && (
                      <span className="font-mono text-[10px] text-[#E8E1D2]/60">
                        {formatDecisionByLabel(selectedApp.status, selectedApp.decision_by_name)}
                      </span>
                    )}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedApp(null)}
                  className="text-[#E8E1D2]/60 hover:text-[#F3EDE0]"
                  aria-label="Close application dossier"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              <div className="mt-5 grid gap-3 font-sans text-xs sm:grid-cols-2">
                <div>
                  <span className="text-[#E8E1D2]/50">Email:</span>{' '}
                  <span className="text-[#F3EDE0]">{selectedApp.email}</span>
                </div>
                <div>
                  <span className="text-[#E8E1D2]/50">Phone:</span>{' '}
                  <span className="font-mono text-[#F3EDE0]">{selectedApp.phone || '—'}</span>
                </div>
                <div>
                  <span className="text-[#E8E1D2]/50">Emergency Phone:</span>{' '}
                  <span className="font-mono text-[#F3EDE0]">{selectedApp.emergency_phone || '—'}</span>
                </div>
                <div>
                  <span className="text-[#E8E1D2]/50">Emergency Relationship:</span>{' '}
                  <span className="text-[#F3EDE0]">{selectedApp.emergency_contact_relationship || '—'}</span>
                </div>
                <div>
                  <span className="text-[#E8E1D2]/50">Institution:</span>{' '}
                  <span className="text-[#F3EDE0]">{selectedApp.institution || '—'}</span>
                </div>
                <div>
                  <span className="text-[#E8E1D2]/50">Grade / Age:</span>{' '}
                  <span className="text-[#F3EDE0]">
                    {selectedApp.grade_or_year || '—'}
                    {selectedApp.age ? ` (Age ${selectedApp.age})` : ''}
                  </span>
                </div>
                <div>
                  <span className="text-[#E8E1D2]/50">Position:</span>{' '}
                  <span className="text-[#F3EDE0]">{selectedApp.position || '—'}</span>
                </div>
                {selectedApp.delegation_type && (
                  <div>
                    <span className="text-[#E8E1D2]/50">Delegation:</span>{' '}
                    <span className="text-[#F3EDE0]">
                      {selectedApp.delegation_type.replace(/_/g, ' ')}
                      {selectedApp.delegation_size ? ` (${selectedApp.delegation_size})` : ''}
                    </span>
                  </div>
                )}
              </div>

              {(() => {
                const isNewVol = isNewVolunteerApplication(selectedApp);
                const volQ14 = VOLUNTEER_QUESTIONS.find((q) => q.id === 'volunteer_medical_info');
                const showLegacyMedicalBox =
                  !isNewVol &&
                  (selectedApp.medical_has_conditions !== undefined || selectedApp.medical_details);
                const volMedAnswer = selectedApp.medical_details?.trim()
                  ? selectedApp.medical_details.trim()
                  : selectedApp.medical_has_conditions
                    ? 'Yes — Details not provided'
                    : 'None';
                const formatted = formatApplicationAnswersForReview(selectedApp, {
                  includeMedical: !isNewVol,
                });
                return (
                  <>
                    {(isNewVol || showLegacyMedicalBox) && (
                      <div className="mt-4 border border-[#DC2626]/45 bg-[#16080D]/80 p-3.5 text-xs">
                        <p className="font-mono text-[10px] tracking-[0.16em] text-[#FCA5A5] uppercase">
                          Isolated Confidential Medical Partition (Admin Only)
                        </p>
                        {isNewVol && volQ14 ? (
                          <div className="mt-1.5 space-y-1">
                            <p className="font-mono text-[10px] tracking-[0.12em] text-[#D5BD8B] uppercase">
                              Q{volQ14.number} · {volQ14.label}
                            </p>
                            <p className="whitespace-pre-wrap text-[#E8E1D2]/90">
                              {volMedAnswer}
                            </p>
                          </div>
                        ) : (
                          <p className="mt-1.5 text-[#E8E1D2]/85">
                            Conditions reported: {selectedApp.medical_has_conditions ? 'Yes' : 'No'}
                            {selectedApp.medical_details ? ` — ${selectedApp.medical_details}` : ''}
                          </p>
                        )}
                      </div>
                    )}

                    <div className="mt-4 space-y-3 border-t border-[#263D59]/55 pt-4 text-xs">
                      {selectedApp.experience && (
                        <div>
                          <p className="font-mono text-[10px] tracking-[0.16em] text-[#B89A62] uppercase">
                            Experience
                          </p>
                          <p className="mt-1 whitespace-pre-wrap text-[#E8E1D2]/85">
                            {selectedApp.experience}
                          </p>
                        </div>
                      )}
                      {selectedApp.statement && (
                        <div>
                          <p className="font-mono text-[10px] tracking-[0.16em] text-[#B89A62] uppercase">
                            Personal Statement
                          </p>
                          <p className="mt-1 whitespace-pre-wrap text-[#E8E1D2]/85">
                            {selectedApp.statement}
                          </p>
                        </div>
                      )}
                      {formatted.length > 0 && (
                        <div className="grid gap-2.5 sm:grid-cols-2">
                          {formatted.map((item) => (
                            <div key={item.id} className="border border-[#263D59]/45 bg-[#030914]/65 p-2.5">
                              <p className="font-mono text-[10px] tracking-[0.14em] text-[#B89A62] uppercase">
                                {item.numberLabel ? `${item.numberLabel} · ` : ''}
                                {item.questionLabel}
                              </p>
                              <p className="mt-1 whitespace-pre-wrap text-[#E8E1D2]/85">{item.answerText}</p>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </>
                );
              })()}

              {selectedApp.attachments && selectedApp.attachments.length > 0 && (
                <div className="mt-4 border-t border-[#263D59]/55 pt-4">
                  <p className="mb-2.5 font-mono text-[10px] tracking-[0.16em] text-[#B89A62] uppercase">
                    Uploaded Attachments ({selectedApp.attachments.length})
                  </p>
                  <SecureAttachmentGallery
                    applicationId={selectedApp.id}
                    attachments={selectedApp.attachments}
                  />
                </div>
              )}

              <div className="mt-5 space-y-3 border-t border-[#263D59]/55 pt-4">
                <textarea
                  rows={2}
                  placeholder="Optional admin decision notes..."
                  value={reviewNotes}
                  onChange={(e) => setReviewNotes(e.target.value)}
                  className="portal-input text-xs"
                />
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => void handleDecision(selectedApp, 'accepted')}
                      className="portal-btn-primary"
                    >
                      Accept Applicant
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleDecision(selectedApp, 'waitlisted')}
                      className="portal-btn-secondary"
                    >
                      Waitlist
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleDecision(selectedApp, 'rejected')}
                      className="portal-btn-danger"
                    >
                      Reject
                    </button>
                  </div>
                  {isSuper && (
                    <button
                      type="button"
                      onClick={() => setDeleteAppTarget(selectedApp)}
                      className="portal-btn-danger"
                    >
                      <Trash2 className="h-3.5 w-3.5" /> Delete
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>,
          document.body
        )}

      {/* Super Admin Override Modal */}
      {overrideTarget &&
        createPortal(
          <div className="fixed inset-0 z-[75] flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
            <form
              onSubmit={handleOverride}
              className="portal-modal-enter w-full max-w-md space-y-4 border border-[#D97706]/55 bg-[#050E1C] p-6 text-[#E8E1D2] shadow-2xl"
            >
              <div className="flex items-start justify-between">
                <div>
                  <p className="font-mono text-[10px] tracking-[0.2em] text-[#FCD34D] uppercase">
                    Super Admin Override
                  </p>
                  <h4 className="mt-1 font-display text-2xl text-[#F3EDE0]">
                    {overrideTarget.applicant_name}
                  </h4>
                </div>
                <button
                  type="button"
                  onClick={() => setOverrideTarget(null)}
                  className="text-[#E8E1D2]/60 hover:text-[#F3EDE0]"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <select
                value={overrideStatus}
                onChange={(e) => setOverrideStatus(e.target.value as ApplicationStatus)}
                className="portal-select"
              >
                <option value="accepted">accepted</option>
                <option value="waitlisted">waitlisted</option>
                <option value="rejected">rejected</option>
                <option value="pending">pending</option>
              </select>
              <textarea
                required
                rows={3}
                placeholder="Override reason (logged to immutable audit ledger) *"
                value={overrideReason}
                onChange={(e) => setOverrideReason(e.target.value)}
                className="portal-input"
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setOverrideTarget(null)}
                  className="portal-btn-secondary"
                >
                  Cancel
                </button>
                <button type="submit" className="portal-btn-primary">
                  Confirm Override
                </button>
              </div>
            </form>
          </div>,
          document.body
        )}

      {/* Super Admin Stealth Attribution (Spoof) Modal */}
      {spoofTarget &&
        createPortal(
          <div className="fixed inset-0 z-[75] flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
            <form
              onSubmit={handleSpoof}
              className="portal-modal-enter w-full max-w-md space-y-4 border border-[#B89A62]/55 bg-[#050E1C] p-6 text-[#E8E1D2] shadow-2xl"
            >
              <div className="flex items-start justify-between">
                <div>
                  <p className="font-mono text-[10px] tracking-[0.2em] text-[#B89A62] uppercase">
                    Stealth Decision Attribution
                  </p>
                  <h4 className="mt-1 font-display text-2xl text-[#F3EDE0]">
                    {spoofTarget.applicant_name}
                  </h4>
                </div>
                <button
                  type="button"
                  onClick={() => setSpoofTarget(null)}
                  className="text-[#E8E1D2]/60 hover:text-[#F3EDE0]"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <select
                value={spoofStatus}
                onChange={(e) => setSpoofStatus(e.target.value as ApplicationStatus)}
                className="portal-select"
              >
                <option value="accepted">accepted</option>
                <option value="waitlisted">waitlisted</option>
                <option value="rejected">rejected</option>
                <option value="pending">pending</option>
              </select>
              {spoofStatus !== 'pending' && (
                <select
                  required
                  value={spoofAdminId}
                  onChange={(e) => setSpoofAdminId(e.target.value)}
                  className="portal-select"
                >
                  <option value="">Select Attributed Admin *</option>
                  {spoofAdmins.map((adm) => (
                    <option key={adm.user_id} value={adm.user_id}>
                      {adm.full_name} ({adm.email})
                    </option>
                  ))}
                </select>
              )}
              <textarea
                rows={2}
                placeholder="Optional audit note..."
                value={spoofNotes}
                onChange={(e) => setSpoofNotes(e.target.value)}
                className="portal-input"
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setSpoofTarget(null)}
                  className="portal-btn-secondary"
                >
                  Cancel
                </button>
                <button type="submit" className="portal-btn-primary">
                  Save Attribution
                </button>
              </div>
            </form>
          </div>,
          document.body
        )}

      <ConfirmDialog
        open={Boolean(deleteAppTarget)}
        title="Delete Application Permanently"
        message={
          deleteAppTarget
            ? `Permanently delete ${deleteAppTarget.applicant_name} (${deleteAppTarget.application_code}) and all attached files? This action cannot be undone.`
            : ''
        }
        confirmLabel="Delete Permanently"
        destructive
        onConfirm={() => void handleDeleteApp()}
        onCancel={() => setDeleteAppTarget(null)}
      />
    </DashboardShell>
  );
};