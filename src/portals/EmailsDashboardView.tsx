import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  Loader2,
  Mail,
  RefreshCw,
  RotateCcw,
  Users,
  XCircle,
} from 'lucide-react';
import { apiRequest } from '../client/api';
import {
  EmptyState,
  LoadingSkeleton,
  PortalPageHeader,
  StatusLabel,
  useToast,
} from '../client/components/UiPrimitives';
import {
  ACCEPTANCE_EMAIL_SUBJECT,
  DEFAULT_ACCEPTANCE_EMAIL_BODY,
  DEFAULT_REJECTION_EMAIL_BODY,
  REJECTION_EMAIL_SUBJECT,
  buildGmailDecisionBatches,
  type GmailComposeBatch,
} from '../shared/emailBatches';
import type {
  DecisionEmailBucketSummary,
  DecisionEmailOverviewResponse,
} from '../shared/types';

type DecisionKind = 'accepted' | 'rejected';

interface PreparedGmailSession {
  kind: DecisionKind;
  totalRecipients: number;
  subject: string;
  bodyText: string;
  batches: GmailComposeBatch[];
  preparedAt: string;
  openedBatchIndexes: number[];
}

function triggerNewTabAnchor(url: string): void {
  if (typeof document === 'undefined') return;
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.target = '_blank';
  anchor.rel = 'noopener noreferrer';
  anchor.style.display = 'none';
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
}

export const EmailsDashboardView: React.FC = () => {
  const { addToast } = useToast();
  const [overview, setOverview] = useState<DecisionEmailOverviewResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [preparingKind, setPreparingKind] = useState<DecisionKind | null>(null);

  const [acceptanceSubject, setAcceptanceSubject] = useState(ACCEPTANCE_EMAIL_SUBJECT);
  const [acceptanceBody, setAcceptanceBody] = useState(DEFAULT_ACCEPTANCE_EMAIL_BODY);
  const [rejectionSubject, setRejectionSubject] = useState(REJECTION_EMAIL_SUBJECT);
  const [rejectionBody, setRejectionBody] = useState(DEFAULT_REJECTION_EMAIL_BODY);

  const [emptyNotice, setEmptyNotice] = useState<string | null>(null);
  const [preparedSession, setPreparedSession] = useState<PreparedGmailSession | null>(null);
  const [previewTab, setPreviewTab] = useState<DecisionKind>('accepted');
  const [copiedBatchIndex, setCopiedBatchIndex] = useState<number | null>(null);

  const loadOverview = useCallback(
    async (silent = false): Promise<DecisionEmailOverviewResponse | null> => {
      if (!silent) setLoading(true);
      try {
        const data = await apiRequest<DecisionEmailOverviewResponse>('/api/emails/decision-batches');
        setOverview(data);
        return data;
      } catch (err) {
        addToast(
          err instanceof Error ? err.message : 'Unable to load decision email recipients.',
          'error'
        );
        return null;
      } finally {
        if (!silent) setLoading(false);
      }
    },
    [addToast]
  );

  useEffect(() => {
    void loadOverview();
  }, [loadOverview]);

  const acceptanceBatchesPreview = useMemo(() => {
    const emails = overview?.accepted.recipients.map((r) => r.email) ?? [];
    return buildGmailDecisionBatches({
      emails,
      subject: acceptanceSubject.trim() || ACCEPTANCE_EMAIL_SUBJECT,
      bodyText: acceptanceBody,
      maxUrlLength: overview?.maxGmailUrlLength,
      maxRecipientsPerBatch: overview?.maxBccPerBatch,
    });
  }, [overview, acceptanceSubject, acceptanceBody]);

  const rejectionBatchesPreview = useMemo(() => {
    const emails = overview?.rejected.recipients.map((r) => r.email) ?? [];
    return buildGmailDecisionBatches({
      emails,
      subject: rejectionSubject.trim() || REJECTION_EMAIL_SUBJECT,
      bodyText: rejectionBody,
      maxUrlLength: overview?.maxGmailUrlLength,
      maxRecipientsPerBatch: overview?.maxBccPerBatch,
    });
  }, [overview, rejectionSubject, rejectionBody]);

  const handlePrepareDecisionGmail = async (kind: DecisionKind) => {
    setPreparingKind(kind);
    setEmptyNotice(null);
    try {
      const fresh = await loadOverview(true);
      const source = fresh ?? overview;
      if (!source) {
        addToast('Could not load applicant decisions from database.', 'error');
        return;
      }

      const bucket: DecisionEmailBucketSummary =
        kind === 'accepted' ? source.accepted : source.rejected;
      const subject =
        kind === 'accepted'
          ? acceptanceSubject.trim() || bucket.defaultSubject
          : rejectionSubject.trim() || bucket.defaultSubject;
      const bodyText = kind === 'accepted' ? acceptanceBody : rejectionBody;

      if (!bodyText.trim()) {
        addToast('Message body cannot be empty before opening Gmail.', 'error');
        return;
      }

      if (bucket.recipients.length === 0) {
        const msg =
          kind === 'accepted'
            ? 'No accepted applicants with valid email addresses were found in the database. Gmail was not opened.'
            : 'No rejected applicants with valid email addresses were found in the database. Gmail was not opened.';
        setEmptyNotice(msg);
        setPreparedSession(null);
        addToast(msg, 'error');
        return;
      }

      const batches = buildGmailDecisionBatches({
        emails: bucket.recipients.map((r) => r.email),
        subject,
        bodyText,
        maxUrlLength: source.maxGmailUrlLength,
        maxRecipientsPerBatch: source.maxBccPerBatch,
      });

      if (batches.length === 0) {
        const msg = 'No valid email addresses available for Gmail composition.';
        setEmptyNotice(msg);
        setPreparedSession(null);
        addToast(msg, 'error');
        return;
      }

      // Open Batch 1 immediately in Gmail compose; all batches stay accessible below
      // so multi-batch drafts are never silently blocked or dropped.
      triggerNewTabAnchor(batches[0].gmailUrl);

      setPreparedSession({
        kind,
        totalRecipients: bucket.recipients.length,
        subject,
        bodyText,
        batches,
        preparedAt: new Date().toISOString(),
        openedBatchIndexes: [1],
      });

      addToast(
        batches.length === 1
          ? `Prepared Gmail BCC draft for ${bucket.recipients.length} ${kind} recipient${bucket.recipients.length === 1 ? '' : 's'}. Review and click Send in Gmail.`
          : `Prepared ${batches.length} Gmail BCC batches covering ${bucket.recipients.length} ${kind} recipients. Batch 1 opened; open remaining batches below.`,
        'success'
      );
    } finally {
      setPreparingKind(null);
    }
  };

  const handleCopyBatchEmails = async (batch: GmailComposeBatch) => {
    try {
      await navigator.clipboard.writeText(batch.emails.join(', '));
      setCopiedBatchIndex(batch.batchIndex);
      addToast(
        `Copied ${batch.recipientCount} BCC email address${batch.recipientCount === 1 ? '' : 'es'} from Batch ${batch.batchIndex}.`,
        'success'
      );
      window.setTimeout(() => {
        setCopiedBatchIndex((cur) => (cur === batch.batchIndex ? null : cur));
      }, 2500);
    } catch {
      addToast('Unable to copy emails automatically.', 'error');
    }
  };

  const handleBatchLinkOpened = (batchIndex: number) => {
    setPreparedSession((prev) => {
      if (!prev) return prev;
      if (prev.openedBatchIndexes.includes(batchIndex)) return prev;
      return {
        ...prev,
        openedBatchIndexes: [...prev.openedBatchIndexes, batchIndex],
      };
    });
  };

  if (loading && !overview) return <LoadingSkeleton rows={6} />;

  const acceptedCount = overview?.accepted.recipientCount ?? 0;
  const rejectedCount = overview?.rejected.recipientCount ?? 0;
  const previewBucket =
    previewTab === 'accepted' ? overview?.accepted : overview?.rejected;

  return (
    <div className="space-y-6">
      <PortalPageHeader
        kicker="Gmail BCC Decision Dispatch"
        title="Acceptance & Rejection Emails"
        subtitle="Prepare Gmail BCC drafts directly from official application decisions in the database. Emails are never auto-sent and application records are not altered when opening Gmail."
        actions={
          <button
            type="button"
            onClick={() => void loadOverview()}
            disabled={loading || preparingKind !== null}
            className="portal-btn-secondary"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh Counts</span>
          </button>
        }
      />

      {emptyNotice && (
        <div
          role="status"
          className="flex items-start gap-3 border border-[#D97706]/55 bg-[#161006] px-4 py-3.5 text-xs text-[#FCD34D]"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <div>
            <p className="font-semibold">No Eligible Recipients Found</p>
            <p className="mt-0.5 text-[#E8E1D2]/85">{emptyNotice}</p>
          </div>
        </div>
      )}

      {/* Two Clear Decision Composer Cards */}
      <div className="grid gap-5 lg:grid-cols-2">
        {/* ACCEPTANCES CARD */}
        <section
          aria-labelledby="acceptance-email-heading"
          className="portal-surface flex flex-col justify-between space-y-4 border-[#16A34A]/35 p-5"
        >
          <div className="space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#263D59]/55 pb-4">
              <div>
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 text-[#86EFAC]" />
                  <p className="font-mono text-[10px] tracking-[0.18em] text-[#86EFAC] uppercase">
                    Official Decision · Accepted
                  </p>
                </div>
                <h2
                  id="acceptance-email-heading"
                  className="mt-1 font-display text-2xl font-medium tabular-nums text-[#F3EDE0]"
                >
                  {acceptedCount} Accepted Recipient{acceptedCount === 1 ? '' : 's'}
                </h2>
                <p className="mt-1 font-mono text-[10px] tabular-nums text-[#E8E1D2]/60">
                  Placed in Gmail BCC · {acceptanceBatchesPreview.length || 0} draft batch
                  {acceptanceBatchesPreview.length === 1 ? '' : 'es'}
                  {(overview?.accepted.duplicateEmailCount ?? 0) > 0
                    ? ` · ${overview!.accepted.duplicateEmailCount} duplicate deduplicated`
                    : ''}
                  {(overview?.accepted.invalidEmailCount ?? 0) > 0
                    ? ` · ${overview!.accepted.invalidEmailCount} invalid excluded`
                    : ''}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setAcceptanceSubject(ACCEPTANCE_EMAIL_SUBJECT);
                  setAcceptanceBody(DEFAULT_ACCEPTANCE_EMAIL_BODY);
                  addToast('Acceptance draft restored to default template.', 'info');
                }}
                className="inline-flex min-h-[38px] items-center gap-1.5 border border-[#263D59] px-3 py-1.5 font-mono text-[10px] tracking-[0.12em] text-[#E8E1D2]/75 uppercase transition-colors hover:border-[#B89A62] hover:text-[#D5BD8B]"
              >
                <RotateCcw className="h-3 w-3" />
                <span>Reset Draft</span>
              </button>
            </div>

            <div>
              <label
                htmlFor="acceptance-subject-input"
                className="block font-mono text-[10px] tracking-[0.14em] text-[#B89A62] uppercase"
              >
                Email Subject
              </label>
              <input
                id="acceptance-subject-input"
                type="text"
                value={acceptanceSubject}
                onChange={(e) => setAcceptanceSubject(e.target.value)}
                className="mt-1.5 w-full border border-[#263D59] bg-[#030914] px-3 py-2 font-sans text-xs text-[#F3EDE0] focus:border-[#D5BD8B] focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="acceptance-body-input"
                className="block font-mono text-[10px] tracking-[0.14em] text-[#B89A62] uppercase"
              >
                Editable Message Body
              </label>
              <textarea
                id="acceptance-body-input"
                rows={8}
                value={acceptanceBody}
                onChange={(e) => setAcceptanceBody(e.target.value)}
                className="mt-1.5 w-full resize-y border border-[#263D59] bg-[#030914] p-3 font-sans text-xs leading-relaxed text-[#E8E1D2] focus:border-[#D5BD8B] focus:outline-none"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#263D59]/55 pt-4">
            <span className="font-mono text-[10px] text-[#E8E1D2]/60">
              Only status = Accepted · Never auto-sent
            </span>
            <button
              type="button"
              onClick={() => void handlePrepareDecisionGmail('accepted')}
              disabled={preparingKind !== null}
              data-testid="send-all-acceptances-btn"
              className="portal-btn-primary px-5 py-2.5 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {preparingKind === 'accepted' ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  <span>Preparing Gmail...</span>
                </>
              ) : (
                <>
                  <Mail className="h-3.5 w-3.5" />
                  <span>Send All Acceptances</span>
                </>
              )}
            </button>
          </div>
        </section>

        {/* REJECTIONS CARD */}
        <section
          aria-labelledby="rejection-email-heading"
          className="portal-surface flex flex-col justify-between space-y-4 border-[#DC2626]/30 p-5"
        >
          <div className="space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#263D59]/55 pb-4">
              <div>
                <div className="flex items-center gap-2">
                  <XCircle className="h-4 w-4 text-[#FCA5A5]" />
                  <p className="font-mono text-[10px] tracking-[0.18em] text-[#FCA5A5] uppercase">
                    Official Decision · Rejected
                  </p>
                </div>
                <h2
                  id="rejection-email-heading"
                  className="mt-1 font-display text-2xl font-medium tabular-nums text-[#F3EDE0]"
                >
                  {rejectedCount} Rejected Recipient{rejectedCount === 1 ? '' : 's'}
                </h2>
                <p className="mt-1 font-mono text-[10px] tabular-nums text-[#E8E1D2]/60">
                  Placed in Gmail BCC · {rejectionBatchesPreview.length || 0} draft batch
                  {rejectionBatchesPreview.length === 1 ? '' : 'es'}
                  {(overview?.rejected.duplicateEmailCount ?? 0) > 0
                    ? ` · ${overview!.rejected.duplicateEmailCount} duplicate deduplicated`
                    : ''}
                  {(overview?.rejected.invalidEmailCount ?? 0) > 0
                    ? ` · ${overview!.rejected.invalidEmailCount} invalid excluded`
                    : ''}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setRejectionSubject(REJECTION_EMAIL_SUBJECT);
                  setRejectionBody(DEFAULT_REJECTION_EMAIL_BODY);
                  addToast('Rejection draft restored to default template.', 'info');
                }}
                className="inline-flex min-h-[38px] items-center gap-1.5 border border-[#263D59] px-3 py-1.5 font-mono text-[10px] tracking-[0.12em] text-[#E8E1D2]/75 uppercase transition-colors hover:border-[#B89A62] hover:text-[#D5BD8B]"
              >
                <RotateCcw className="h-3 w-3" />
                <span>Reset Draft</span>
              </button>
            </div>

            <div>
              <label
                htmlFor="rejection-subject-input"
                className="block font-mono text-[10px] tracking-[0.14em] text-[#B89A62] uppercase"
              >
                Email Subject
              </label>
              <input
                id="rejection-subject-input"
                type="text"
                value={rejectionSubject}
                onChange={(e) => setRejectionSubject(e.target.value)}
                className="mt-1.5 w-full border border-[#263D59] bg-[#030914] px-3 py-2 font-sans text-xs text-[#F3EDE0] focus:border-[#D5BD8B] focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="rejection-body-input"
                className="block font-mono text-[10px] tracking-[0.14em] text-[#B89A62] uppercase"
              >
                Editable Message Body
              </label>
              <textarea
                id="rejection-body-input"
                rows={8}
                value={rejectionBody}
                onChange={(e) => setRejectionBody(e.target.value)}
                className="mt-1.5 w-full resize-y border border-[#263D59] bg-[#030914] p-3 font-sans text-xs leading-relaxed text-[#E8E1D2] focus:border-[#D5BD8B] focus:outline-none"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#263D59]/55 pt-4">
            <span className="font-mono text-[10px] text-[#E8E1D2]/60">
              Only status = Rejected · Never auto-sent
            </span>
            <button
              type="button"
              onClick={() => void handlePrepareDecisionGmail('rejected')}
              disabled={preparingKind !== null}
              data-testid="send-all-rejections-btn"
              className="inline-flex items-center gap-2 border border-[#DC2626]/60 bg-[#240B12] px-5 py-2.5 font-sans text-xs font-medium tracking-[0.14em] text-[#FCA5A5] uppercase transition-colors hover:border-[#FCA5A5] hover:bg-[#330F1A] disabled:cursor-not-allowed disabled:opacity-50"
            >
              {preparingKind === 'rejected' ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  <span>Preparing Gmail...</span>
                </>
              ) : (
                <>
                  <Mail className="h-3.5 w-3.5" />
                  <span>Send All Rejections</span>
                </>
              )}
            </button>
          </div>
        </section>
      </div>

      {/* Prepared Gmail Draft Batches Panel */}
      {preparedSession && (
        <section
          aria-label="Prepared Gmail BCC Drafts"
          className="portal-surface space-y-4 border-[#D5BD8B]/60 p-5"
        >
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#263D59]/55 pb-3.5">
            <div>
              <p className="font-mono text-[10px] tracking-[0.18em] text-[#D5BD8B] uppercase">
                Prepared Gmail BCC Draft{preparedSession.batches.length === 1 ? '' : 's'} ·{' '}
                {preparedSession.kind === 'accepted' ? 'Acceptances' : 'Rejections'}
              </p>
              <h3 className="mt-1 font-display text-xl text-[#F3EDE0]">
                {preparedSession.totalRecipients} Recipient
                {preparedSession.totalRecipients === 1 ? '' : 's'} Across{' '}
                {preparedSession.batches.length} Gmail Batch
                {preparedSession.batches.length === 1 ? '' : 'es'}
              </h3>
            </div>
            <StatusLabel status="Manual Gmail Review Required" tone="gold" />
          </div>

          <p className="font-sans text-xs leading-relaxed text-[#E8E1D2]/75">
            All recipient addresses are placed in <strong className="text-[#F3EDE0]">BCC</strong>{' '}
            so applicants never see each other&apos;s email addresses. Opening a draft does not send
            the email or mark recipients as emailed—review the message inside Gmail and press Send
            when ready.
          </p>

          <div className="space-y-3">
            {preparedSession.batches.map((batch) => {
              const wasOpened = preparedSession.openedBatchIndexes.includes(batch.batchIndex);
              return (
                <div
                  key={batch.batchIndex}
                  className="flex flex-col justify-between gap-3 border border-[#263D59]/70 bg-[#030914] p-4 sm:flex-row sm:items-center"
                >
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-[11px] font-semibold tracking-[0.14em] text-[#D5BD8B] uppercase">
                        Batch {batch.batchIndex} of {batch.totalBatches}
                      </span>
                      <StatusLabel
                        status={`${batch.recipientCount} BCC recipient${batch.recipientCount === 1 ? '' : 's'}`}
                        tone={preparedSession.kind === 'accepted' ? 'green' : 'amber'}
                      />
                      {wasOpened && (
                        <span className="font-mono text-[10px] text-[#83B5ED] uppercase">
                          Draft tab opened
                        </span>
                      )}
                    </div>
                    <p className="truncate font-mono text-[11px] text-[#E8E1D2]/65">
                      {batch.emails.join(', ')}
                    </p>
                  </div>

                  <div className="flex shrink-0 flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => void handleCopyBatchEmails(batch)}
                      className="portal-btn-secondary px-3 py-2 text-[11px]"
                    >
                      {copiedBatchIndex === batch.batchIndex ? (
                        <>
                          <Check className="h-3.5 w-3.5 text-[#86EFAC]" />
                          <span>Copied BCC</span>
                        </>
                      ) : (
                        <>
                          <Copy className="h-3.5 w-3.5" />
                          <span>Copy BCC</span>
                        </>
                      )}
                    </button>

                    <a
                      href={batch.gmailUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() => handleBatchLinkOpened(batch.batchIndex)}
                      className="portal-btn-primary px-4 py-2 text-[11px]"
                    >
                      <span>
                        {batch.totalBatches === 1
                          ? 'Open Gmail Draft'
                          : `Open Batch ${batch.batchIndex} in Gmail`}
                      </span>
                      <ExternalLink className="h-3.5 w-3.5" />
                    </a>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Database-Connected Recipient Preview */}
      <section className="portal-surface">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#263D59]/55 px-5 py-3.5">
          <div className="flex items-center gap-2">
            <Users className="h-4 w-4 text-[#D5BD8B]" />
            <p className="font-mono text-[10px] tracking-[0.18em] text-[#B89A62] uppercase">
              Database Recipient Roster (Excludes Pending / Waitlisted / Withdrawn / Invalid)
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setPreviewTab('accepted')}
              className={`min-h-[38px] border px-3.5 py-1.5 font-mono text-[10px] tracking-[0.14em] tabular-nums uppercase transition-colors ${
                previewTab === 'accepted'
                  ? 'border-[#16A34A]/70 bg-[#05140E] text-[#86EFAC]'
                  : 'border-[#263D59] text-[#E8E1D2]/65 hover:border-[#8CA2BD]'
              }`}
            >
              Accepted ({acceptedCount})
            </button>
            <button
              type="button"
              onClick={() => setPreviewTab('rejected')}
              className={`min-h-[38px] border px-3.5 py-1.5 font-mono text-[10px] tracking-[0.14em] tabular-nums uppercase transition-colors ${
                previewTab === 'rejected'
                  ? 'border-[#DC2626]/70 bg-[#16080D] text-[#FCA5A5]'
                  : 'border-[#263D59] text-[#E8E1D2]/65 hover:border-[#8CA2BD]'
              }`}
            >
              Rejected ({rejectedCount})
            </button>
          </div>
        </div>

        {!previewBucket || previewBucket.recipients.length === 0 ? (
          <div className="p-6">
            <EmptyState
              title={`No ${previewTab === 'accepted' ? 'Accepted' : 'Rejected'} Applicants`}
              description={`No applicants currently have status "${previewTab}" with a valid email address.`}
            />
          </div>
        ) : (
          <div className="max-h-80 overflow-x-auto overflow-y-auto">
            <table className="w-full min-w-[620px] text-left font-sans text-xs">
              <thead className="sticky top-0 border-b border-[#263D59]/65 bg-[#040B18] font-mono text-[10px] tracking-[0.14em] text-[#B89A62] uppercase">
                <tr>
                  <th className="px-4 py-3">Applicant</th>
                  <th className="px-4 py-3">Registered Email</th>
                  <th className="px-4 py-3">Track / Department</th>
                  <th className="px-4 py-3 text-right">Code</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#263D59]/45">
                {previewBucket.recipients.map((recipient) => (
                  <tr key={recipient.id} className="hover:bg-[#040B18]/70">
                    <td className="px-4 py-2.5 font-medium text-[#F3EDE0]">{recipient.name}</td>
                    <td className="px-4 py-2.5 font-mono text-[11px] text-[#E8E1D2]/80">
                      {recipient.email}
                    </td>
                    <td className="px-4 py-2.5">
                      <StatusLabel
                        status={recipient.department}
                        tone={previewTab === 'accepted' ? 'gold' : 'neutral'}
                      />
                    </td>
                    <td className="px-4 py-2.5 text-right font-mono text-[11px] text-[#83B5ED]">
                      {recipient.applicationCode || '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
};
