export const ACCEPTANCE_EMAIL_SUBJECT = 'LIS MUN — Application Acceptance';
export const REJECTION_EMAIL_SUBJECT = 'LIS MUN — Application Update';

export const DEFAULT_ACCEPTANCE_EMAIL_BODY = [
  'Dear Applicant,',
  '',
  'Congratulations! We are pleased to inform you that your application to Leadership International School Model United Nations (LISMUN) has been officially accepted.',
  '',
  'Please complete your team member account signup using the link below and register with the same email address you used for your application:',
  'https://lismun.vercel.app/team-signup',
  '',
  'If you have any questions ahead of the conference, please reply to this email and our Secretariat will be glad to assist you.',
  '',
  'Warm regards,',
  'LISMUN Secretariat',
].join('\n');

export const DEFAULT_REJECTION_EMAIL_BODY = [
  'Dear Applicant,',
  '',
  'Thank you for taking the time to apply to Leadership International School Model United Nations (LISMUN) and for your interest in joining our conference.',
  '',
  'After careful review by the Secretariat, we regret to inform you that your application was not selected at this time.',
  '',
  'We truly appreciate the effort you put into your application and encourage you to stay connected with future LISMUN conferences and opportunities.',
  '',
  'Warm regards,',
  'LISMUN Secretariat',
].join('\n');

export const DEFAULT_MAX_GMAIL_URL_LENGTH = 1850;
export const DEFAULT_MAX_BCC_PER_BATCH = 80;

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function isValidDecisionEmail(email: string | null | undefined): boolean {
  const normalized = String(email ?? '').trim().toLowerCase();
  if (!normalized || normalized.length > 254) return false;
  return EMAIL_PATTERN.test(normalized);
}

export interface RawDecisionRecipientInput {
  id: string;
  applicant_name: string;
  email: string | null | undefined;
  application_type: string;
  department_slug?: string | null;
  position?: string | null;
  application_code?: string | null;
  status: string;
}

export interface NormalizedDecisionRecipient {
  id: string;
  name: string;
  email: string;
  applicationType: string;
  departmentSlug: string | null;
  position: string | null;
  applicationCode: string | null;
}

export function filterAndDeduplicateDecisionRecipients(
  rows: RawDecisionRecipientInput[],
  targetStatus: 'accepted' | 'rejected'
): {
  recipients: NormalizedDecisionRecipient[];
  invalidEmailCount: number;
  duplicateEmailCount: number;
} {
  const recipients: NormalizedDecisionRecipient[] = [];
  const seenEmails = new Set<string>();
  let invalidEmailCount = 0;
  let duplicateEmailCount = 0;

  for (const row of rows) {
    if (String(row.status ?? '').trim().toLowerCase() !== targetStatus) {
      continue;
    }

    const emailLower = String(row.email ?? '').trim().toLowerCase();
    if (!isValidDecisionEmail(emailLower)) {
      invalidEmailCount += 1;
      continue;
    }

    if (seenEmails.has(emailLower)) {
      duplicateEmailCount += 1;
      continue;
    }
    seenEmails.add(emailLower);

    recipients.push({
      id: row.id,
      name: String(row.applicant_name ?? '').trim() || 'Applicant',
      email: emailLower,
      applicationType: String(row.application_type ?? '').trim(),
      departmentSlug: row.department_slug ?? null,
      position: row.position ?? null,
      applicationCode: row.application_code ?? null,
    });
  }

  return { recipients, invalidEmailCount, duplicateEmailCount };
}

export function buildGmailBccComposeUrl(params: {
  bccEmails: string[];
  subject: string;
  bodyText: string;
}): string {
  const cleanEmails = Array.from(
    new Set(
      params.bccEmails
        .map((email) => String(email ?? '').trim().toLowerCase())
        .filter((email) => isValidDecisionEmail(email))
    )
  );
  if (cleanEmails.length === 0) {
    throw new Error('At least one valid BCC email address is required to build a Gmail draft.');
  }

  const url = new URL('https://mail.google.com/mail/');
  url.searchParams.set('view', 'cm');
  url.searchParams.set('fs', '1');
  url.searchParams.set('bcc', cleanEmails.join(','));
  url.searchParams.set('su', params.subject);
  url.searchParams.set('body', params.bodyText);
  return url.toString();
}

export interface GmailComposeBatch {
  batchIndex: number;
  totalBatches: number;
  emails: string[];
  recipientCount: number;
  gmailUrl: string;
  urlLength: number;
}

export function buildGmailDecisionBatches(params: {
  emails: Array<string | null | undefined>;
  subject: string;
  bodyText: string;
  maxUrlLength?: number;
  maxRecipientsPerBatch?: number;
}): GmailComposeBatch[] {
  const maxUrlLength = Math.max(400, params.maxUrlLength ?? DEFAULT_MAX_GMAIL_URL_LENGTH);
  const maxRecipientsPerBatch = Math.max(1, params.maxRecipientsPerBatch ?? DEFAULT_MAX_BCC_PER_BATCH);

  const uniqueValidEmails: string[] = [];
  const seen = new Set<string>();
  for (const raw of params.emails) {
    const email = String(raw ?? '').trim().toLowerCase();
    if (!isValidDecisionEmail(email) || seen.has(email)) continue;
    seen.add(email);
    uniqueValidEmails.push(email);
  }

  if (uniqueValidEmails.length === 0) {
    return [];
  }

  const rawBatches: Array<{ emails: string[]; gmailUrl: string }> = [];
  let currentEmails: string[] = [];

  for (const email of uniqueValidEmails) {
    if (currentEmails.length === 0) {
      currentEmails = [email];
      continue;
    }

    if (currentEmails.length >= maxRecipientsPerBatch) {
      rawBatches.push({
        emails: currentEmails,
        gmailUrl: buildGmailBccComposeUrl({
          bccEmails: currentEmails,
          subject: params.subject,
          bodyText: params.bodyText,
        }),
      });
      currentEmails = [email];
      continue;
    }

    const candidateEmails = [...currentEmails, email];
    const candidateUrl = buildGmailBccComposeUrl({
      bccEmails: candidateEmails,
      subject: params.subject,
      bodyText: params.bodyText,
    });

    if (candidateUrl.length <= maxUrlLength) {
      currentEmails = candidateEmails;
    } else {
      rawBatches.push({
        emails: currentEmails,
        gmailUrl: buildGmailBccComposeUrl({
          bccEmails: currentEmails,
          subject: params.subject,
          bodyText: params.bodyText,
        }),
      });
      currentEmails = [email];
    }
  }

  if (currentEmails.length > 0) {
    rawBatches.push({
      emails: currentEmails,
      gmailUrl: buildGmailBccComposeUrl({
        bccEmails: currentEmails,
        subject: params.subject,
        bodyText: params.bodyText,
      }),
    });
  }

  const totalBatches = rawBatches.length;
  return rawBatches.map((batch, index) => ({
    batchIndex: index + 1,
    totalBatches,
    emails: batch.emails,
    recipientCount: batch.emails.length,
    gmailUrl: batch.gmailUrl,
    urlLength: batch.gmailUrl.length,
  }));
}
