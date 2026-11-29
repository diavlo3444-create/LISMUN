import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { AlertTriangle, CheckCircle2, Loader2, Mail, RefreshCw, Send } from 'lucide-react';
import { apiRequest } from '../client/api';
import {
  EmptyState,
  LoadingSkeleton,
  PortalPageHeader,
  StatusLabel,
  useToast,
} from '../client/components/UiPrimitives';
import type {
  EmailTargetDepartment,
  SimpleEmailOverviewResponse,
} from '../shared/types';

export const EmailsDashboardView: React.FC = () => {
  const { addToast } = useToast();
  const [overview, setOverview] = useState<SimpleEmailOverviewResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [selectedDept, setSelectedDept] = useState<EmailTargetDepartment>('all');
  const [sending, setSending] = useState(false);
  const [sendSummary, setSendSummary] = useState<{
    sent: number;
    failed: number;
    skipped: number;
    quotaReached: boolean;
    quotaError?: string;
  } | null>(null);

  const loadOverview = useCallback(async () => {
    setLoading(true);
    try {
      const data = await apiRequest<SimpleEmailOverviewResponse>('/api/emails/simple-overview');
      setOverview(data);
    } catch (err) {
      addToast(err instanceof Error ? err.message : 'Unable to load email dashboard.', 'error');
    } finally {
      setLoading(false);
    }
  }, [addToast]);

  useEffect(() => {
    void loadOverview();
  }, [loadOverview]);

  const activeGroup = useMemo(
    () =>
      overview?.groups.find((g) => g.key === selectedDept) ??
      overview?.groups[0] ??
      null,
    [overview, selectedDept]
  );

  const recipientsInGroup = useMemo(() => {
    if (!overview) return [];
    if (selectedDept === 'all') return overview.readyRecipients;
    return overview.readyRecipients.filter((r) => r.departmentKey === selectedDept);
  }, [overview, selectedDept]);

  const handleSendEmails = async () => {
    if (!activeGroup || recipientsInGroup.length === 0) return;
    setSending(true);
    setSendSummary(null);
    try {
      const resp = await apiRequest<{
        ok: boolean;
        sent: number;
        failed: number;
        skipped: number;
        quotaReached: boolean;
        quotaError?: string;
      }>('/api/emails/send-accepted', {
        method: 'POST',
        body: {
          department: selectedDept,
          recipientIds: recipientsInGroup.map((r) => r.id),
        },
      });
      setSendSummary({
        sent: resp.sent,
        failed: resp.failed,
        skipped: resp.skipped,
        quotaReached: resp.quotaReached,
        quotaError: resp.quotaError,
      });
      if (resp.quotaReached) {
        addToast(
          `Resend quota/rate limit reached after ${resp.sent} sent (${resp.failed} failed).`,
          'error'
        );
      } else if (resp.failed > 0) {
        addToast(`Dispatched ${resp.sent} emails; ${resp.failed} failed.`, 'error');
      } else {
        addToast(`Dispatched ${resp.sent} registration emails individually via Resend.`, 'success');
      }
      await loadOverview();
    } catch (err) {
      addToast(err instanceof Error ? err.message : 'Email dispatch failed.', 'error');
    } finally {
      setSending(false);
    }
  };

  if (loading && !overview) return <LoadingSkeleton rows={6} />;

  const readyCount = recipientsInGroup.length;
  const resendReady = Boolean(overview?.resendConfigured && overview?.senderFromConfigured);

  return (
    <div className="space-y-6">
      <PortalPageHeader
        kicker="Resend Individual Dispatch"
        title="Send Emails"
        subtitle="Send LISMUN staff registration emails to accepted Security, Volunteers, Media, and Press applicants. Already-registered and previously emailed recipients are excluded automatically."
        actions={
          <button
            type="button"
            onClick={() => void loadOverview()}
            disabled={loading || sending}
            className="portal-btn-secondary"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
        }
      />

      {overview && !resendReady && (
        <div className="flex items-start gap-3 border border-[#D97706]/55 bg-[#161006] px-4 py-3.5 text-xs text-[#FCD34D]">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <div>
            <p className="font-semibold">Resend API Not Fully Configured</p>
            <p className="mt-0.5 text-[#E8E1D2]/80">
              Set <code className="font-mono">RESEND_API_KEY</code> and{' '}
              <code className="font-mono">EMAIL_FROM</code> in server secrets before sending emails.
            </p>
          </div>
        </div>
      )}

      {/* Department Groups */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        {(overview?.groups ?? []).map((group) => {
          const isSelected = selectedDept === group.key;
          return (
            <button
              key={group.key}
              type="button"
              onClick={() => setSelectedDept(group.key)}
              className={`border p-4 text-left transition-colors ${
                isSelected
                  ? 'border-[#D5BD8B] bg-[#0B1C34]'
                  : 'border-[#263D59]/65 bg-[#050E1C]/85 hover:border-[#8CA2BD]'
              }`}
            >
              <p className="font-mono text-[10px] tracking-[0.16em] text-[#B89A62] uppercase">
                {group.label}
              </p>
              <p className="mt-1.5 font-display text-3xl tabular-nums text-[#F3EDE0]">
                {group.readyToSend}
              </p>
              <p className="mt-0.5 font-mono text-[10px] text-[#86EFAC] uppercase">
                Ready to send
              </p>
              <div className="mt-2.5 flex flex-wrap gap-x-3 gap-y-1 border-t border-[#263D59]/45 pt-2 font-mono text-[10px] tabular-nums text-[#E8E1D2]/60">
                <span>Accepted: {group.totalAccepted}</span>
                <span>Sent: {group.alreadySent}</span>
                <span>Registered: {group.alreadyRegistered}</span>
              </div>
            </button>
          );
        })}
      </div>

      {/* Primary Send Action & Template Preview */}
      <div className="grid gap-5 lg:grid-cols-12">
        <div className="portal-surface space-y-4 p-5 lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#263D59]/55 pb-4">
            <div>
              <p className="font-mono text-[10px] tracking-[0.16em] text-[#B89A62] uppercase">
                Target Group · {activeGroup?.label ?? 'Accepted Staff'}
              </p>
              <h2 className="mt-1 font-display text-2xl font-medium text-[#F3EDE0]">
                {readyCount} Eligible Recipient{readyCount === 1 ? '' : 's'}
              </h2>
            </div>

            <button
              type="button"
              disabled={sending || readyCount === 0 || !resendReady}
              onClick={() => void handleSendEmails()}
              className="portal-btn-primary px-5 py-2.5 disabled:cursor-not-allowed disabled:opacity-45"
            >
              {sending ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  <span>Sending Individually...</span>
                </>
              ) : (
                <>
                  <Send className="h-3.5 w-3.5" />
                  <span>Send Emails ({readyCount})</span>
                </>
              )}
            </button>
          </div>

          {sendSummary && (
            <div
              className={`border px-4 py-3 text-xs ${
                sendSummary.quotaReached || sendSummary.failed > 0
                  ? 'border-[#DC2626]/55 bg-[#16080D] text-[#FCA5A5]'
                  : 'border-[#16A34A]/55 bg-[#05140E] text-[#86EFAC]'
              }`}
            >
              <div className="flex items-center gap-2 font-mono text-[11px] uppercase">
                {sendSummary.quotaReached || sendSummary.failed > 0 ? (
                  <AlertTriangle className="h-4 w-4 shrink-0" />
                ) : (
                  <CheckCircle2 className="h-4 w-4 shrink-0" />
                )}
                <span>
                  Sent: {sendSummary.sent} · Failed: {sendSummary.failed} · Excluded: {sendSummary.skipped}
                </span>
              </div>
              {sendSummary.quotaError && (
                <p className="mt-1 text-xs text-[#FCA5A5]">{sendSummary.quotaError}</p>
              )}
            </div>
          )}

          {recipientsInGroup.length === 0 ? (
            <EmptyState
              title="No Pending Registration Emails"
              description="Every accepted applicant in this group has already received this email or registered their staff account."
            />
          ) : (
            <div className="max-h-72 overflow-y-auto border border-[#263D59]/50 bg-[#030914]">
              <table className="w-full text-left font-sans text-xs">
                <thead className="border-b border-[#263D59]/60 bg-[#040B18] font-mono text-[10px] tracking-[0.14em] text-[#B89A62] uppercase">
                  <tr>
                    <th className="px-4 py-2.5">Applicant</th>
                    <th className="px-4 py-2.5">Email</th>
                    <th className="px-4 py-2.5">Department</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#263D59]/40">
                  {recipientsInGroup.map((r) => (
                    <tr key={r.id}>
                      <td className="px-4 py-2 font-medium text-[#F3EDE0]">{r.name}</td>
                      <td className="px-4 py-2 font-mono text-[11px] text-[#E8E1D2]/75">
                        {r.email}
                      </td>
                      <td className="px-4 py-2">
                        <StatusLabel status={r.department} tone="gold" />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="portal-surface space-y-3 p-5 lg:col-span-5">
          <div className="flex items-center gap-2 border-b border-[#263D59]/55 pb-3">
            <Mail className="h-4 w-4 text-[#D5BD8B]" />
            <p className="font-mono text-[10px] tracking-[0.16em] text-[#B89A62] uppercase">
              Personalized Email Preview
            </p>
          </div>
          <div>
            <p className="font-mono text-[10px] text-[#E8E1D2]/50 uppercase">Subject</p>
            <p className="mt-0.5 font-sans text-xs font-semibold text-[#F3EDE0]">
              {overview?.templateSubject || 'LISMUN — Staff Account Registration'}
            </p>
          </div>
          <div>
            <p className="font-mono text-[10px] text-[#E8E1D2]/50 uppercase">Message Body</p>
            <pre className="mt-1 whitespace-pre-wrap border border-[#263D59]/50 bg-[#030914] p-3.5 font-sans text-xs leading-relaxed text-[#E8E1D2]/85">
              {overview?.templateBodyPreview || ''}
            </pre>
          </div>
          <p className="font-mono text-[10px] text-[#83B5ED]">
            Delivered 1 email per recipient via Resend API. Recipients cannot see other addresses.
          </p>
        </div>
      </div>

      {/* Email History */}
      <div className="portal-surface">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#263D59]/55 px-5 py-3.5">
          <p className="font-mono text-[10px] tracking-[0.18em] text-[#B89A62] uppercase">
            Email History ({overview?.history.length ?? 0})
          </p>
          <p className="font-mono text-[10px] text-[#E8E1D2]/55">
            Accepted recipients only · Verified delivery status
          </p>
        </div>

        {!overview || overview.history.length === 0 ? (
          <div className="p-6">
            <EmptyState
              title="No Emails Dispatched Yet"
              description="Sent and failed delivery records will appear here after sending emails."
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left font-sans text-xs">
              <thead className="border-b border-[#263D59]/65 bg-[#040B18] font-mono text-[10px] tracking-[0.14em] text-[#B89A62] uppercase">
                <tr>
                  <th className="px-4 py-3">Recipient</th>
                  <th className="px-4 py-3">Department</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Error / Details</th>
                  <th className="px-4 py-3 text-right">Date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#263D59]/45">
                {overview.history.map((item) => (
                  <tr key={item.id} className="hover:bg-[#040B18]/70">
                    <td className="px-4 py-3">
                      <p className="font-medium text-[#F3EDE0]">{item.recipient_name}</p>
                      <p className="font-mono text-[11px] text-[#E8E1D2]/60">
                        {item.recipient_email}
                      </p>
                    </td>
                    <td className="px-4 py-3">
                      <StatusLabel status={item.department} tone="gold" />
                    </td>
                    <td className="px-4 py-3">
                      <StatusLabel
                        status={item.status}
                        tone={
                          item.status === 'sent'
                            ? 'green'
                            : item.status === 'failed'
                              ? 'red'
                              : 'amber'
                        }
                      />
                    </td>
                    <td className="max-w-xs px-4 py-3 text-xs text-[#FCA5A5]">
                      {item.error_message || <span className="text-[#E8E1D2]/40">—</span>}
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-[11px] tabular-nums text-[#E8E1D2]/60 whitespace-nowrap">
                      {new Date(item.sent_at || item.created_at).toLocaleString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
