import { formatDepartmentDisplayName } from './permissions.ts';
import type { UserProfile } from './types.ts';

export const REGISTERED_MEMBERS_CSV_FILENAME = 'lismun-all-registered-members.csv';

export const REGISTERED_MEMBERS_CSV_HEADERS = [
  'Full Name',
  'Email',
  'Department',
  'Role',
  'Position / Rank',
  'Signup Date',
] as const;

export function getConfirmedSignupTimestamp(account: Partial<UserProfile> | null | undefined): string | null {
  if (!account) return null;
  const raw = account.signup_completed_at ?? account.setup_completed_at ?? null;
  if (!raw || typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const parsed = Date.parse(trimmed);
  return Number.isFinite(parsed) ? trimmed : null;
}

export function isEligibleRegisteredMember(
  account: Partial<UserProfile> | null | undefined,
  nowMs: number = Date.now()
): account is UserProfile {
  if (!account) return false;
  if (account.role === 'super_admin' || account.is_primary_super_admin) return false;
  if (account.is_active === false) return false;
  if (account.banned_until) {
    const bannedUntilMs = Date.parse(account.banned_until);
    if (Number.isFinite(bannedUntilMs) && bannedUntilMs > nowMs) return false;
  }
  return getConfirmedSignupTimestamp(account) !== null;
}

export function formatRoleLabel(role: string | null | undefined): string {
  const norm = String(role ?? '').trim().toLowerCase();
  if (!norm) return '';
  if (norm === 'executive_board') return 'Executive Board';
  if (norm === 'department_head') return 'Department Head';
  if (norm === 'admin') return 'Admin';
  if (norm === 'staff') return 'Staff';
  return norm.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
}

export function formatRankLabel(rank: string | null | undefined): string {
  const norm = String(rank ?? '').trim().toLowerCase();
  if (!norm) return '';
  if (norm === 'co_head' || norm === 'co-head') return 'Co-Head';
  if (norm === 'head') return 'Head';
  if (norm === 'member') return 'Member';
  if (norm === 'designer') return 'Designer';
  if (norm === 'marketing') return 'Marketing';
  return norm.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
}

export function formatDepartmentCell(account: Partial<UserProfile>): string {
  const deptName = String(account.department_name ?? '').trim();
  if (deptName) return deptName;
  const deptSlug = String(account.department_slug ?? '').trim();
  if (!deptSlug) return '';
  const norm = deptSlug.toLowerCase();
  if (norm === 'it') return 'Information Technology';
  if (norm === 'design') return 'Design Studio';
  if (norm === 'marketing') return 'Marketing & Campaigns';
  if (norm === 'logistics') return 'Logistics & Venue';
  return formatDepartmentDisplayName(deptSlug, account.title);
}

export function formatPositionOrRankCell(account: Partial<UserProfile>): string {
  const rawTitle = String(account.title ?? '').trim();
  const rawRank = String(account.eb_rank ?? '').trim();
  const formattedRank = formatRankLabel(rawRank);

  const normalizedRole = String(account.role ?? '').trim().toLowerCase().replace(/_/g, ' ');
  const normalizedTitle = rawTitle.toLowerCase().replace(/_/g, ' ');
  const isGenericRoleEcho =
    Boolean(normalizedTitle) &&
    (normalizedTitle === normalizedRole || normalizedTitle === 'staff member');

  const meaningfulTitle = rawTitle && !(isGenericRoleEcho && formattedRank) ? rawTitle : '';

  if (meaningfulTitle && formattedRank) {
    const titleLower = meaningfulTitle.toLowerCase().replace(/[-_]/g, ' ');
    const rankLower = formattedRank.toLowerCase().replace(/[-_]/g, ' ');
    if (titleLower === rankLower) return formattedRank;
    if (titleLower.includes(rankLower)) return meaningfulTitle;
    return `${meaningfulTitle} (${formattedRank})`;
  }

  if (meaningfulTitle) return meaningfulTitle;
  if (formattedRank) return formattedRank;
  return '';
}

export function formatSignupDateCell(timestamp: string | null | undefined): string {
  if (!timestamp) return '';
  const parsed = Date.parse(timestamp);
  if (!Number.isFinite(parsed)) return '';
  return `${new Date(parsed).toISOString().replace('T', ' ').slice(0, 19)} UTC`;
}

export function escapeCsvCell(value: unknown): string {
  const str = String(value ?? '');
  if (/[",\r\n]/.test(str) || str.trim() !== str) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function filterAndDedupeRegisteredMembers(
  accounts: UserProfile[],
  nowMs: number = Date.now()
): UserProfile[] {
  const seenUserIds = new Set<string>();
  const seenEmails = new Set<string>();
  const eligible: UserProfile[] = [];

  for (const account of accounts) {
    if (!isEligibleRegisteredMember(account, nowMs)) continue;
    const uid = String(account.user_id ?? '').trim();
    const emailKey = String(account.email ?? '').trim().toLowerCase();
    if (uid && seenUserIds.has(uid)) continue;
    if (emailKey && seenEmails.has(emailKey)) continue;
    if (uid) seenUserIds.add(uid);
    if (emailKey) seenEmails.add(emailKey);
    eligible.push(account);
  }

  return eligible.sort((a, b) => {
    const tA = Date.parse(getConfirmedSignupTimestamp(a) || '') || 0;
    const tB = Date.parse(getConfirmedSignupTimestamp(b) || '') || 0;
    if (tB !== tA) return tB - tA;
    return String(a.full_name || '').localeCompare(String(b.full_name || ''));
  });
}

export function buildRegisteredMembersCsv(
  accounts: UserProfile[],
  nowMs: number = Date.now()
): { csv: string; count: number } {
  const members = filterAndDedupeRegisteredMembers(accounts, nowMs);

  const dataRows = members.map((account) => {
    const signupTs = getConfirmedSignupTimestamp(account);
    return [
      String(account.full_name ?? '').trim(),
      String(account.email ?? '').trim(),
      formatDepartmentCell(account),
      formatRoleLabel(account.role),
      formatPositionOrRankCell(account),
      formatSignupDateCell(signupTs),
    ];
  });

  const allRows: readonly (readonly string[])[] = [
    REGISTERED_MEMBERS_CSV_HEADERS,
    ...dataRows,
  ];

  const csvBody = allRows
    .map((row) => row.map(escapeCsvCell).join(','))
    .join('\r\n');

  return {
    csv: `\uFEFF${csvBody}`,
    count: members.length,
  };
}
