import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import {
  decryptGmailSecret,
  encryptGmailSecret,
  generateApplicationCode,
  generatePassCode,
  hashOpaqueToken,
  hashPassword,
  signHmacPayload,
  verifyHmacPayload,
  verifyPassword,
} from './services/crypto.ts';
import { createApiApp } from './app.ts';
import { formatApplicationAnswersForReview } from '../shared/intake.ts';

test('Crypto service: scrypt password hashing, HMAC tokens, and AES-256-GCM Gmail token encryption', () => {
  const hash = hashPassword('DiplomaticSecret123!');
  assert.ok(hash.startsWith('scrypt$'));
  assert.equal(verifyPassword('DiplomaticSecret123!', hash), true);
  assert.equal(verifyPassword('WrongPassword!', hash), false);

  const signed = signHmacPayload({ purpose: 'gmail_oauth', uid: 'u-42' }, 60);
  const verified = verifyHmacPayload<{ purpose: string; uid: string }>(signed);
  assert.equal(verified?.purpose, 'gmail_oauth');
  assert.equal(verified?.uid, 'u-42');

  const tampered = `${signed.slice(0, -1)}X`;
  assert.equal(verifyHmacPayload(tampered), null);

  const expired = signHmacPayload({ uid: 'u-42' }, -10);
  assert.equal(verifyHmacPayload(expired), null);

  const prevKey = process.env.GMAIL_TOKEN_ENCRYPTION_KEY;
  process.env.GMAIL_TOKEN_ENCRYPTION_KEY = 'unit-test-gmail-encryption-key-2026';
  try {
    const encrypted = encryptGmailSecret('1//0gRefreshTokenSecretValue');
    assert.ok(encrypted.startsWith('v1:'));
    assert.equal(encrypted.includes('RefreshTokenSecretValue'), false);
    assert.equal(decryptGmailSecret(encrypted), '1//0gRefreshTokenSecretValue');
  } finally {
    if (prevKey === undefined) delete process.env.GMAIL_TOKEN_ENCRYPTION_KEY;
    else process.env.GMAIL_TOKEN_ENCRYPTION_KEY = prevKey;
  }

  assert.match(generateApplicationCode('LM'), /^LM-\d{6}-[A-F0-9]{4}$/);
  assert.match(generatePassCode(), /^LMP-[A-F0-9]{8}$/);
  assert.equal(hashOpaqueToken('token-1').length, 64);
});

test('PostgreSQL DDL migration contains all synthesized WEST + WILLOW tables and unique constraints', () => {
  const sqlPath = path.resolve(process.cwd(), 'src/server/db/migrations/001_lismun_core_schema.sql');
  const sql = fs.readFileSync(sqlPath, 'utf8');

  const requiredTables = [
    'departments',
    'users',
    'profiles',
    'sessions',
    'password_setup_tokens',
    'applications',
    'application_medical',
    'staffing_decisions',
    'application_decision_overrides',
    'application_files',
    'inquiries',
    'hr_signup_invites',
    'hr_signup_invite_tokens',
    'eb_invites',
    'eb_signup_links',
    'eb_signup_allowlist',
    'department_records',
    'department_positions',
    'department_tasks',
    'department_task_logs',
    'team_groups',
    'team_group_members',
    'shifts',
    'shift_assignments',
    'eb_stations',
    'eb_shifts',
    'eb_shift_assignments',
    'eb_shift_swaps',
    'eb_tasks',
    'eb_task_comments',
    'eb_announcements',
    'eb_announcement_acks',
    'eb_incidents',
    'qr_passes',
    'qr_scans',
    'qr_correction_logs',
    'qr_attendance_resets',
    'qr_checkins',
    'email_templates',
    'email_deliveries',
    'email_manual_confirmations',
    'gmail_oauth_states',
    'gmail_oauth_credentials',
    'settings',
    'committees',
    'schedule_days',
    'schedule_sessions',
    'secretariat_members',
    'announcements',
    'documents',
    'faqs',
    'sponsors',
    'custom_forms',
    'custom_form_submissions',
    'notifications',
    'security_violation_logs',
    'test_mode_audit_logs',
    'rate_limit_events',
  ];

  for (const tbl of requiredTables) {
    assert.ok(
      sql.includes(`CREATE TABLE IF NOT EXISTS ${tbl}`),
      `Missing table in migration: ${tbl}`
    );
  }

  assert.ok(sql.includes('idx_profiles_unique_active_section_head'));
  assert.ok(sql.includes('idx_applications_unique_pending_track_email'));
  assert.ok(sql.includes('idx_qr_passes_phone_digits_unique'));
  assert.ok(sql.includes('idx_email_deliveries_dedupe_bulk'));
});

test('Express API server boots cleanly and serves truthful health, status, fallback, and 401/503 gates', async () => {
  const prevDbUrl = process.env.DATABASE_URL;
  delete process.env.DATABASE_URL;

  const app = createApiApp();
  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));

  try {
    const addr = server.address();
    assert.ok(addr && typeof addr === 'object');
    const baseUrl = `http://127.0.0.1:${addr.port}`;

    const healthRes = await fetch(`${baseUrl}/api/health`);
    assert.equal(healthRes.status, 200);
    const healthJson = (await healthRes.json()) as { ok: boolean; dbConfigured: boolean; dbConnected: boolean };
    assert.equal(healthJson.ok, true);
    assert.equal(healthJson.dbConfigured, false);
    assert.equal(healthJson.dbConnected, false);

    const statusRes = await fetch(`${baseUrl}/api/system/status`);
    assert.equal(statusRes.status, 200);
    const statusJson = (await statusRes.json()) as {
      ok: boolean;
      dbConfigured: boolean;
      resendConfigured: boolean;
      gmailOAuthConfigured: boolean;
    };
    assert.equal(statusJson.ok, true);
    assert.equal(statusJson.dbConfigured, false);

    const overviewRes = await fetch(`${baseUrl}/api/public/overview`);
    assert.equal(overviewRes.status, 200);
    const overviewJson = (await overviewRes.json()) as { committees: unknown[]; dbConfigured: boolean };
    assert.equal(overviewJson.dbConfigured, false);
    assert.ok(Array.isArray(overviewJson.committees));

    const protectedRes = await fetch(`${baseUrl}/api/applications`);
    assert.ok(protectedRes.status === 401 || protectedRes.status === 503);

    const notFoundRes = await fetch(`${baseUrl}/api/nonexistent-endpoint`);
    assert.equal(notFoundRes.status, 404);
  } finally {
    await new Promise<void>((resolve, reject) => server.close((err) => (err ? reject(err) : resolve())));
    if (prevDbUrl !== undefined) process.env.DATABASE_URL = prevDbUrl;
  }
});

test('Live Neon DB schema + query check (skipped if DATABASE_URL unset)', async (t) => {
  if (!process.env.DATABASE_URL?.trim()) {
    t.skip('DATABASE_URL is not configured in environment');
    return;
  }
  const { runMigrationsAndSeed } = await import('./db/migrate.ts');
  const { getPool } = await import('./db/pool.ts');
  await runMigrationsAndSeed();
  const res = await getPool().query<{ cnt: string }>('SELECT COUNT(*)::text AS cnt FROM departments');
  assert.ok(Number(res.rows[0]?.cnt ?? '0') >= 11);
});

test('Vercel entrypoint normalizes rewritten multi-segment /api/* paths and vercel.json routes API + SPA cleanly', async () => {
  const { normalizeVercelApiRequestUrl } = await import('../../api/index.ts');

  assert.equal(
    normalizeVercelApiRequestUrl('/api/index?__lismun_path=super-admin/test-mode/launch'),
    '/api/super-admin/test-mode/launch'
  );
  assert.equal(
    normalizeVercelApiRequestUrl('/api/index?__lismun_path=public/files/upload&token=abc.123&size=42'),
    '/api/public/files/upload?token=abc.123&size=42'
  );
  assert.equal(
    normalizeVercelApiRequestUrl('/api/index'),
    '/api'
  );
  assert.equal(
    normalizeVercelApiRequestUrl('/api/index', { 'x-vercel-original-path': '/api/health' }),
    '/api/health'
  );
  assert.equal(
    normalizeVercelApiRequestUrl('/api/applications/spoof/audit?limit=10'),
    '/api/applications/spoof/audit?limit=10'
  );

  const vercelConfig = JSON.parse(
    fs.readFileSync(path.resolve(process.cwd(), 'vercel.json'), 'utf8')
  ) as {
    functions: Record<string, { includeFiles?: string }>;
    rewrites: Array<{ source: string; destination: string }>;
  };

  assert.ok(vercelConfig.functions['api/index.ts']?.includeFiles?.includes('migrations'));
  assert.equal(vercelConfig.rewrites[0].source, '/api');
  assert.equal(vercelConfig.rewrites[1].source, '/api/(.*)');
  assert.equal(vercelConfig.rewrites[1].destination, '/api/index?__lismun_path=$1');

  const spaRewrite = vercelConfig.rewrites[2];
  assert.ok(spaRewrite.source.includes('(?!api$|api/|assets/|src/)'));
  assert.equal(spaRewrite.destination, '/index.html');

  const spaRegex = new RegExp(`^${spaRewrite.source}$`);
  for (const spaPath of ['/', '/admin', '/admin/overview', '/super-admin', '/head', '/eb', '/apply', '/eb-signup']) {
    assert.equal(spaRegex.test(spaPath), true, `Expected SPA rewrite to match ${spaPath}`);
  }
  for (const apiOrAsset of ['/api', '/api/health', '/api/super-admin/test-mode/launch', '/assets/index.js', '/src/assets/logo.png', '/favicon.ico', '/favicon.svg', '/apple-touch-icon.png', '/site.webmanifest']) {
    assert.equal(spaRegex.test(apiOrAsset), false, `Expected SPA rewrite NOT to match ${apiOrAsset}`);
  }
});

test('Database migration runner discovers and orders 001 through 005 migrations', async () => {
  const { getOrderedMigrationFiles } = await import('./db/migrate.ts');
  const files = getOrderedMigrationFiles().map((f) => path.basename(f));
  assert.deepEqual(files, [
    '001_lismun_core_schema.sql',
    '002_test_mode_launch_tickets.sql',
    '003_test_mode_sessions.sql',
    '004_account_setup_codes.sql',
    '005_account_setup_tracking.sql',
  ]);
  const sql003 = fs.readFileSync(
    path.resolve(process.cwd(), 'src/server/db/migrations/003_test_mode_sessions.sql'),
    'utf8'
  );
  assert.ok(sql003.includes('CREATE TABLE IF NOT EXISTS test_mode_sessions'));
  assert.ok(sql003.includes('ADD COLUMN IF NOT EXISTS ticket_hash TEXT'));
});

test('Sign In As full lifecycle via Vercel handler: launch, single-use consume, scoped preview, cross-actor block, and Exit Preview revocation', async () => {
  const { setPoolForTests } = await import('./db/pool.ts');
  const { resetMigrationCacheForTests } = await import('./db/migrate.ts');
  const { default: vercelHandler } = await import('../../api/index.ts');
  resetMigrationCacheForTests();

  const superAdminId = '11111111-1111-4111-8111-111111111111';
  const superAdmin2Id = '22222222-2222-4222-8222-222222222222';
  const secHeadId = '33333333-3333-4333-8333-333333333333';
  const ebUserId = '44444444-4444-4444-8444-444444444444';
  const inactiveHeadId = '55555555-5555-4555-8555-555555555555';
  const staffId = '66666666-6666-4666-8666-666666666666';

  const departments = [
    { id: 'd-sec', slug: 'security', name: 'Security & Protocol', description: '', is_sectioned: true, has_public_intake: true, registration_open: true, updated_at: new Date().toISOString() },
    { id: 'd-des', slug: 'design', name: 'Design Studio', description: '', is_sectioned: false, has_public_intake: false, registration_open: true, updated_at: new Date().toISOString() },
  ];

  const users = new Map<string, { id: string; email: string; password_hash: string; banned_until: string | null }>([
    [superAdminId, { id: superAdminId, email: 'root@lismun.org', password_hash: 'unchanged-root', banned_until: null }],
    [superAdmin2Id, { id: superAdmin2Id, email: 'root2@lismun.org', password_hash: 'unchanged-root2', banned_until: null }],
    [secHeadId, { id: secHeadId, email: 'sechead@lismun.org', password_hash: 'unchanged-sec-head-pw', banned_until: null }],
    [ebUserId, { id: ebUserId, email: 'ebsec@lismun.org', password_hash: 'unchanged-eb-pw', banned_until: null }],
    [inactiveHeadId, { id: inactiveHeadId, email: 'inactive@lismun.org', password_hash: 'unchanged-inactive', banned_until: null }],
    [staffId, { id: staffId, email: 'staff@lismun.org', password_hash: 'unchanged-staff', banned_until: null }],
  ]);

  const profiles = new Map<string, Record<string, unknown>>([
    [superAdminId, {
      user_id: superAdminId, email: 'root@lismun.org', full_name: 'Root Admin', role: 'super_admin',
      department_id: null, department_slug: null, department_name: null, title: 'Super Admin',
      division: null, gender: null, phone: null, is_active: true, eb_rank: null,
      eb_permissions: {}, permissions: {}, reporting_head_id: null,
      created_at: new Date().toISOString(), updated_at: new Date().toISOString(),
    }],
    [superAdmin2Id, {
      user_id: superAdmin2Id, email: 'root2@lismun.org', full_name: 'Second Root', role: 'super_admin',
      department_id: null, department_slug: null, department_name: null, title: 'Super Admin 2',
      division: null, gender: null, phone: null, is_active: true, eb_rank: null,
      eb_permissions: {}, permissions: {}, reporting_head_id: null,
      created_at: new Date().toISOString(), updated_at: new Date().toISOString(),
    }],
    [secHeadId, {
      user_id: secHeadId, email: 'sechead@lismun.org', full_name: 'Tariq Head', role: 'department_head',
      department_id: 'd-sec', department_slug: 'security', department_name: 'Security & Protocol', title: 'Head of Security (Boys)',
      division: 'male', gender: 'male', phone: null, is_active: true, eb_rank: null,
      eb_permissions: {}, permissions: {}, reporting_head_id: null,
      created_at: new Date().toISOString(), updated_at: new Date().toISOString(),
    }],
    [ebUserId, {
      user_id: ebUserId, email: 'ebsec@lismun.org', full_name: 'Maya EB', role: 'executive_board',
      department_id: 'd-sec', department_slug: 'security', department_name: 'Security & Protocol', title: 'Security Co-Head',
      division: null, gender: null, phone: null, is_active: true, eb_rank: 'co_head',
      eb_permissions: { manage_department: true, scan_qr: true }, permissions: {}, reporting_head_id: secHeadId,
      created_at: new Date().toISOString(), updated_at: new Date().toISOString(),
    }],
    [inactiveHeadId, {
      user_id: inactiveHeadId, email: 'inactive@lismun.org', full_name: 'Inactive Head', role: 'department_head',
      department_id: 'd-des', department_slug: 'design', department_name: 'Design Studio', title: 'Design Head',
      division: null, gender: null, phone: null, is_active: false, eb_rank: null,
      eb_permissions: {}, permissions: {}, reporting_head_id: null,
      created_at: new Date().toISOString(), updated_at: new Date().toISOString(),
    }],
    [staffId, {
      user_id: staffId, email: 'staff@lismun.org', full_name: 'Regular Staff', role: 'staff',
      department_id: 'd-sec', department_slug: 'security', department_name: 'Security & Protocol', title: 'Guard',
      division: 'male', gender: 'male', phone: null, is_active: true, eb_rank: null,
      eb_permissions: {}, permissions: {}, reporting_head_id: secHeadId,
      created_at: new Date().toISOString(), updated_at: new Date().toISOString(),
    }],
  ]);

  const superToken1 = 'super-token-1';
  const superToken2 = 'super-token-2';
  const authSessions = new Map<string, string>([
    [hashOpaqueToken(superToken1), superAdminId],
    [hashOpaqueToken(superToken2), superAdmin2Id],
  ]);

  const launchTickets: Array<{
    ticket_id: string;
    ticket_hash: string;
    actor_user_id: string;
    target_user_id: string | null;
    department_slug: string;
    section: string | null;
    expires_at: Date;
    consumed_at: Date | null;
  }> = [];

  const testModeSessions: Array<{
    session_id: string;
    token_hash: string;
    actor_user_id: string;
    actor_email: string;
    target_user_id: string | null;
    department_slug: string;
    section: string | null;
    expires_at: Date;
    revoked_at: Date | null;
  }> = [];

  const auditLogs: Array<Record<string, unknown>> = [];

  const mockPool = {
    async query(sql: string, params: unknown[] = []) {
      const q = sql.replace(/\s+/g, ' ').trim();

      if (q.startsWith('SELECT user_id FROM sessions')) {
        const uid = authSessions.get(String(params[0]));
        return { rows: uid ? [{ user_id: uid }] : [] };
      }
      if (q.startsWith('SELECT id, slug, name, description, is_sectioned')) {
        return { rows: departments };
      }
      if (q.startsWith('SELECT id, slug FROM departments WHERE slug = $1')) {
        const d = departments.find((x) => x.slug === params[0]);
        return { rows: d ? [{ id: d.id, slug: d.slug }] : [] };
      }
      if (q.includes('FROM profiles p JOIN users u ON u.id = p.user_id')) {
        const p = profiles.get(String(params[0]));
        const u = users.get(String(params[0]));
        if (!p || !u) return { rows: [] };
        return { rows: [{ ...p, banned_until: u.banned_until }] };
      }
      if (q.includes('FROM test_mode_sessions WHERE token_hash = $1')) {
        const row = testModeSessions.find((s) => s.token_hash === params[0]);
        return { rows: row ? [row] : [] };
      }
      if (q.startsWith('INSERT INTO test_mode_launch_tickets')) {
        launchTickets.push({
          ticket_id: String(params[0]),
          ticket_hash: String(params[1]),
          actor_user_id: String(params[2]),
          target_user_id: (params[3] as string | null) ?? null,
          department_slug: String(params[4]),
          section: (params[5] as string | null) ?? null,
          expires_at: new Date(Date.now() + 180_000),
          consumed_at: null,
        });
        return { rows: [] };
      }
      if (q.startsWith('UPDATE test_mode_launch_tickets SET consumed_at = now() WHERE ticket_hash = $1')) {
        const row = launchTickets.find(
          (t) =>
            t.ticket_hash === params[0] &&
            t.actor_user_id === params[1] &&
            t.consumed_at === null &&
            t.expires_at.getTime() > Date.now()
        );
        if (!row) return { rows: [] };
        row.consumed_at = new Date();
        return { rows: [row] };
      }
      if (q.startsWith('SELECT actor_user_id, consumed_at, expires_at FROM test_mode_launch_tickets')) {
        const row = launchTickets.find(
          (t) => t.ticket_hash === params[0] || (params[1] && t.ticket_id === params[1])
        );
        return { rows: row ? [row] : [] };
      }
      if (q.startsWith('INSERT INTO test_mode_sessions')) {
        testModeSessions.push({
          session_id: String(params[0]),
          token_hash: String(params[1]),
          actor_user_id: String(params[2]),
          actor_email: String(params[3]),
          target_user_id: (params[4] as string | null) ?? null,
          department_slug: String(params[5]),
          section: (params[6] as string | null) ?? null,
          expires_at: new Date(Date.now() + 7_200_000),
          revoked_at: null,
        });
        return { rows: [] };
      }
      if (q.startsWith('UPDATE test_mode_sessions SET revoked_at = now()')) {
        for (const s of testModeSessions) {
          if (
            s.actor_user_id === params[0] &&
            s.revoked_at === null &&
            ((params[1] && s.token_hash === params[1]) || (params[2] && s.session_id === params[2]))
          ) {
            s.revoked_at = new Date();
          }
        }
        return { rows: [] };
      }
      if (q.startsWith('INSERT INTO test_mode_audit_logs')) {
        auditLogs.push({
          actor_user_id: params[0],
          actor_email: params[1],
          department_slug: params[2],
          section: params[3],
          details: params[4],
        });
        return { rows: [] };
      }
      if (q.startsWith('SELECT * FROM test_mode_audit_logs')) {
        return { rows: auditLogs };
      }
      return { rows: [] };
    },
    async connect() {
      return {
        query: (sql: string, params?: unknown[]) => mockPool.query(sql, params),
        release: () => {},
      };
    },
  };

  const prevDbUrl = process.env.DATABASE_URL;
  process.env.DATABASE_URL = 'postgres://mock-for-unit-test';
  setPoolForTests(mockPool as unknown as import('pg').Pool);

  // Route through the actual Vercel entrypoint to verify rewrite normalization end-to-end
  const server = http.createServer((req, res) => {
    void vercelHandler(req, res);
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));

  try {
    const addr = server.address();
    assert.ok(addr && typeof addr === 'object');
    const baseUrl = `http://127.0.0.1:${addr.port}`;

    // 1. Ineligible target accounts are rejected cleanly
    const staffLaunch = await fetch(`${baseUrl}/api/index?__lismun_path=super-admin/test-mode/launch`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${superToken1}` },
      body: JSON.stringify({ user_id: staffId }),
    });
    assert.equal(staffLaunch.status, 404);

    const inactiveLaunch = await fetch(`${baseUrl}/api/index?__lismun_path=super-admin/test-mode/launch`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${superToken1}` },
      body: JSON.stringify({ user_id: inactiveHeadId }),
    });
    assert.equal(inactiveLaunch.status, 404);

    // 2. Launch for sectioned Executive Board user without gender succeeds & targets /eb
    const ebLaunchRes = await fetch(`${baseUrl}/api/index?__lismun_path=super-admin/test-mode/launch`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${superToken1}` },
      body: JSON.stringify({ user_id: ebUserId }),
    });
    assert.equal(ebLaunchRes.status, 200);
    const ebLaunch = (await ebLaunchRes.json()) as { launchTicket: string; launchUrl: string; targetRole: string };
    assert.equal(ebLaunch.targetRole, 'executive_board');
    assert.ok(ebLaunch.launchUrl.startsWith('/eb?test_ticket='));

    // 3. Launch for Department Head -> /head?test_ticket=...
    const launchRes = await fetch(`${baseUrl}/api/index?__lismun_path=super-admin/test-mode/launch`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${superToken1}` },
      body: JSON.stringify({ user_id: secHeadId }),
    });
    assert.equal(launchRes.status, 200);
    const launchJson = (await launchRes.json()) as { launchTicket: string; launchUrl: string; targetRole: string };
    assert.equal(launchJson.targetRole, 'department_head');
    assert.ok(launchJson.launchUrl.startsWith('/head?test_ticket='));

    // 4. Cross-actor consume attempt by another Super Admin is denied
    const crossConsume = await fetch(`${baseUrl}/api/index?__lismun_path=super-admin/test-mode/consume`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${superToken2}` },
      body: JSON.stringify({ launchTicket: launchJson.launchTicket }),
    });
    assert.equal(crossConsume.status, 401);

    // 5. Consume succeeds once and fails on replay
    const consumeRes = await fetch(`${baseUrl}/api/index?__lismun_path=super-admin/test-mode/consume`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${superToken1}` },
      body: JSON.stringify({ launchTicket: launchJson.launchTicket }),
    });
    assert.equal(consumeRes.status, 200);
    const consumeJson = (await consumeRes.json()) as {
      sessionToken: string;
      sessionId: string;
      departmentSlug: string;
      section: string;
      targetUserId: string;
      targetRole: string;
    };
    assert.equal(consumeJson.targetUserId, secHeadId);
    assert.equal(consumeJson.departmentSlug, 'security');
    assert.equal(consumeJson.section, 'male');

    const replayRes = await fetch(`${baseUrl}/api/index?__lismun_path=super-admin/test-mode/consume`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${superToken1}` },
      body: JSON.stringify({ launchTicket: launchJson.launchTicket }),
    });
    assert.equal(replayRes.status, 409);

    // 6. Expired launch ticket fails consume
    const ebTicketRecord = launchTickets.find((t) => t.target_user_id === ebUserId);
    assert.ok(ebTicketRecord);
    ebTicketRecord.expires_at = new Date(Date.now() - 10_000);
    const expiredConsume = await fetch(`${baseUrl}/api/index?__lismun_path=super-admin/test-mode/consume`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${superToken1}` },
      body: JSON.stringify({ launchTicket: ebLaunch.launchTicket }),
    });
    assert.equal(expiredConsume.status, 409);

    // 7. Preview session enforces scoped actor, preserves real Super Admin identity, and blocks Super Admin endpoints
    const sessRes = await fetch(`${baseUrl}/api/index?__lismun_path=auth/session`, {
      headers: {
        Authorization: `Bearer ${superToken1}`,
        'X-Test-Session': consumeJson.sessionToken,
      },
    });
    assert.equal(sessRes.status, 200);
    const sessJson = (await sessRes.json()) as {
      authenticated: boolean;
      user: { user_id: string; role: string };
      effectiveActor: { user_id: string; role: string; department_slug: string; gender: string };
      resolvedPermissions: Record<string, boolean>;
      testSession: { active: boolean; impersonatedName: string; targetUserId: string };
    };
    assert.equal(sessJson.authenticated, true);
    assert.equal(sessJson.user.user_id, superAdminId);
    assert.equal(sessJson.user.role, 'super_admin');
    assert.equal(sessJson.effectiveActor.user_id, secHeadId);
    assert.equal(sessJson.effectiveActor.role, 'department_head');
    assert.equal(sessJson.effectiveActor.department_slug, 'security');
    assert.equal(sessJson.resolvedPermissions['accounts.manage_admins'], false);
    assert.equal(sessJson.resolvedPermissions['applications.review'], false);
    assert.equal(sessJson.resolvedPermissions['qr.scan'], true);
    assert.equal(sessJson.testSession.active, true);
    assert.equal(sessJson.testSession.impersonatedName, 'Tariq Head');

    // Blocked Super Admin routes while previewing
    const blockedAccounts = await fetch(`${baseUrl}/api/index?__lismun_path=super-admin/accounts`, {
      headers: {
        Authorization: `Bearer ${superToken1}`,
        'X-Test-Session': consumeJson.sessionToken,
      },
    });
    assert.equal(blockedAccounts.status, 403);

    const blockedNestedLaunch = await fetch(`${baseUrl}/api/index?__lismun_path=super-admin/test-mode/launch`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${superToken1}`,
        'X-Test-Session': consumeJson.sessionToken,
      },
      body: JSON.stringify({ user_id: ebUserId }),
    });
    assert.equal(blockedNestedLaunch.status, 403);

    // Cross-account preview token use rejected
    const crossUseRes = await fetch(`${baseUrl}/api/index?__lismun_path=auth/session`, {
      headers: {
        Authorization: `Bearer ${superToken2}`,
        'X-Test-Session': consumeJson.sessionToken,
      },
    });
    assert.equal(crossUseRes.status, 401);

    // 8. Exit Preview terminates & revokes session cleanly without altering target password
    const termRes = await fetch(`${baseUrl}/api/index?__lismun_path=super-admin/test-mode/terminate`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${superToken1}`,
        'X-Test-Session': consumeJson.sessionToken,
      },
      body: JSON.stringify({
        session_id: consumeJson.sessionId,
        department_slug: 'security',
        section: 'male',
        target_user_id: secHeadId,
      }),
    });
    assert.equal(termRes.status, 200);

    // Revoked token rejected fail-closed
    const revokedRes = await fetch(`${baseUrl}/api/index?__lismun_path=auth/session`, {
      headers: {
        Authorization: `Bearer ${superToken1}`,
        'X-Test-Session': consumeJson.sessionToken,
      },
    });
    assert.equal(revokedRes.status, 401);

    // Original Super Admin session works normally once preview token cleared
    const restoredRes = await fetch(`${baseUrl}/api/index?__lismun_path=auth/session`, {
      headers: { Authorization: `Bearer ${superToken1}` },
    });
    assert.equal(restoredRes.status, 200);
    const restoredJson = (await restoredRes.json()) as {
      user: { role: string };
      effectiveActor: { role: string };
      testSession: null;
    };
    assert.equal(restoredJson.user.role, 'super_admin');
    assert.equal(restoredJson.effectiveActor.role, 'super_admin');
    assert.equal(restoredJson.testSession, null);

    // Password hashes untouched
    assert.equal(users.get(secHeadId)?.password_hash, 'unchanged-sec-head-pw');
    assert.equal(users.get(ebUserId)?.password_hash, 'unchanged-eb-pw');
  } finally {
    await new Promise<void>((resolve, reject) => server.close((err) => (err ? reject(err) : resolve())));
    setPoolForTests(null);
    resetMigrationCacheForTests();
    if (prevDbUrl === undefined) delete process.env.DATABASE_URL;
    else process.env.DATABASE_URL = prevDbUrl;
  }
});

test('Security application end-to-end API flow: upload proof, submit conditional answers, Admin review, and signed file download', async () => {
  const { setPoolForTests } = await import('./db/pool.ts');
  const { resetMigrationCacheForTests } = await import('./db/migrate.ts');
  const { default: vercelHandler } = await import('../../api/index.ts');
  resetMigrationCacheForTests();

  const adminId = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
  const adminToken = 'sec-test-admin-token';
  const storedFiles = new Map<
    string,
    { file_name: string; mime_type: string; content: Buffer }
  >();
  const storedApps: Array<Record<string, unknown>> = [];
  const storedMedical: Array<Record<string, unknown>> = [];
  const authSessions = new Map<string, string>([
    [hashOpaqueToken(adminToken), adminId],
  ]);

  const mockPool = {
    async query(sql: string, params: unknown[] = []) {
      const q = sql.replace(/\s+/g, ' ').trim();
      if (q.startsWith('SELECT user_id FROM sessions')) {
        const uid = authSessions.get(String(params[0]));
        return { rows: uid ? [{ user_id: uid }] : [] };
      }
      if (q.includes('FROM profiles p JOIN users u ON u.id = p.user_id')) {
        if (String(params[0]) !== adminId) return { rows: [] };
        return {
          rows: [
            {
              user_id: adminId,
              email: 'admin@lismun.org',
              full_name: 'Secretariat Admin',
              role: 'admin',
              department_id: null,
              department_slug: null,
              department_name: null,
              title: 'Admin',
              division: null,
              gender: null,
              phone: null,
              is_active: true,
              eb_rank: null,
              eb_permissions: {},
              permissions: {},
              reporting_head_id: null,
              banned_until: null,
              created_at: new Date().toISOString(),
              updated_at: new Date().toISOString(),
            },
          ],
        };
      }
      if (q.startsWith('SELECT id, slug, name, description, is_sectioned')) {
        return {
          rows: [
            {
              id: 'd-sec',
              slug: 'security',
              name: 'Security & Protocol',
              description: '',
              is_sectioned: true,
              has_public_intake: true,
              registration_open: true,
              updated_at: new Date().toISOString(),
            },
          ],
        };
      }
      if (q.startsWith('SELECT registration_open FROM departments WHERE slug = $1')) {
        return { rows: [{ registration_open: true }] };
      }
      if (q.startsWith('SELECT id, registration_open FROM departments WHERE slug = $1')) {
        return { rows: [{ id: 'd-sec', registration_open: true }] };
      }
      if (q.startsWith('SELECT value FROM settings WHERE key = $1')) {
        return { rows: [{ value: true }] };
      }
      if (q.startsWith('SELECT COUNT(*)::text AS cnt FROM rate_limit_events')) {
        return { rows: [{ cnt: '0' }] };
      }
      if (q.startsWith('INSERT INTO application_files')) {
        storedFiles.set(String(params[0]), {
          file_name: String(params[2]),
          mime_type: String(params[3]),
          content: params[5] as Buffer,
        });
        return { rows: [] };
      }
      if (q.startsWith('SELECT file_name, mime_type, content FROM application_files')) {
        const f = storedFiles.get(String(params[0]));
        return { rows: f ? [f] : [] };
      }
      if (q.startsWith('SELECT id FROM applications WHERE lower(application_type) = $1')) {
        return { rows: [] };
      }
      if (q.startsWith('INSERT INTO applications (')) {
        const record: Record<string, unknown> = {
          id: 'app-sec-1',
          application_code: params[0],
          application_type: params[1],
          department_id: params[2],
          department_slug: params[3],
          applicant_name: params[4],
          email: params[5],
          phone: params[6],
          emergency_phone: params[7],
          emergency_contact_relationship: params[8],
          gender: params[9],
          institution: params[10],
          grade_or_year: params[11],
          birth_date: params[12],
          age: params[13],
          position: params[14],
          experience: params[15],
          statement: params[16],
          answers: JSON.parse(String(params[17])),
          attachments: JSON.parse(String(params[18])),
          status: 'pending',
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        };
        storedApps.push(record);
        return { rows: [record] };
      }
      if (q.startsWith('INSERT INTO application_medical')) {
        storedMedical.push({
          application_id: params[0],
          medical_has_conditions: params[1],
          medical_details: params[2],
        });
        return { rows: [] };
      }
      if (q.includes('FROM applications a')) {
        return {
          rows: storedApps.map((a) => {
            const med = storedMedical.find((m) => m.application_id === a.id);
            return {
              ...a,
              has_registered_account: false,
              registered_at: null,
              medical_has_conditions: med?.medical_has_conditions ?? false,
              medical_details: med?.medical_details ?? '',
            };
          }),
        };
      }
      if (q.startsWith('SELECT * FROM applications WHERE id = $1')) {
        const found = storedApps.find((a) => a.id === params[0]);
        return { rows: found ? [found] : [] };
      }
      return { rows: [] };
    },
    async connect() {
      return {
        query: (sql: string, params?: unknown[]) => mockPool.query(sql, params),
        release: () => {},
      };
    },
  };

  const prevDbUrl = process.env.DATABASE_URL;
  process.env.DATABASE_URL = 'postgres://mock-for-unit-test';
  setPoolForTests(mockPool as unknown as import('pg').Pool);

  const server = http.createServer((req, res) => {
    void vercelHandler(req, res);
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));

  try {
    const addr = server.address();
    assert.ok(addr && typeof addr === 'object');
    const baseUrl = `http://127.0.0.1:${addr.port}`;

    // 1. Initialize & upload proof of experience (PNG bytes)
    const sampleBytes = Buffer.from('PNG-PROOF-OF-EXPERIENCE');
    const initRes = await fetch(`${baseUrl}/api/public/files/init-upload`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        application_type: 'security',
        file_name: 'marshal-cert.png',
        mime_type: 'image/png',
        size_bytes: sampleBytes.length,
      }),
    });
    assert.equal(initRes.status, 200);
    const { uploadUrl } = (await initRes.json()) as { uploadUrl: string };

    const putRes = await fetch(`${baseUrl}${uploadUrl}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'image/png' },
      body: sampleBytes,
    });
    assert.equal(putRes.status, 200);
    const { attachment } = (await putRes.json()) as {
      attachment: { id: string; file_name: string; mime_type: string; size_bytes: number; storage_key: string };
    };
    assert.equal(attachment.file_name, 'marshal-cert.png');

    // 2. Reject missing required Security answer
    const badSubmit = await fetch(`${baseUrl}/api/public/applications/team`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        track: 'security',
        gender: 'female',
        applicant_name: 'Noura Al-Harbi',
        email: 'noura@example.com',
        grade_or_year: '12th Grade',
        institution: 'Leadership International School',
        phone: '+966501112233',
        emergency_phone: '+966509998877',
        emergency_contact_relationship: 'Parent / Guardian',
        experience: 'Event coordination marshal',
        answers: {
          security_why_team: 'Ready to maintain protocol excellence.',
          security_high_pressure: 'I stay calm and coordinate effectively.',
          security_unsafe_report: '',
        },
        attachments: [attachment],
        privacy_policy_accepted: true,
        terms_accepted: true,
      }),
    });
    assert.equal(badSubmit.status, 400);

    // 3. Submit full valid Security application with the 3 exact required Security prompts
    const goodSubmit = await fetch(`${baseUrl}/api/public/applications/team`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        track: 'security',
        gender: 'female',
        applicant_name: 'Noura Al-Harbi',
        email: 'noura@example.com',
        birth_date: `${new Date().getUTCFullYear() - 18}-06-15`,
        grade_or_year: '12th Grade',
        institution: 'Leadership International School',
        phone: '0501112233',
        emergency_phone: '0509998877',
        emergency_contact_relationship: 'Parent / Guardian',
        experience: 'Event coordination marshal',
        answers: {
          security_why_team: 'Ready to maintain protocol excellence and keep delegates safe.',
          security_high_pressure: 'I stay attentive, calm, and communicate clear next steps.',
          security_unsafe_report:
            'Ensure the delegate is moved to a safe space, listen carefully without judgment, document what was shared, and immediately escalate confidentially to Security leadership.',
        },
        attachments: [attachment],
        privacy_policy_accepted: true,
        terms_accepted: true,
      }),
    });
    assert.equal(goodSubmit.status, 201);
    const submitJson = (await goodSubmit.json()) as { ok: boolean; application_code: string };
    assert.equal(submitJson.ok, true);
    assert.ok(submitJson.application_code.startsWith('LM-'));

    // 4. Verify Admin list returns Security answers, normalized phones, emergency relationship, and attachment
    const adminList = await fetch(`${baseUrl}/api/applications`, {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    assert.equal(adminList.status, 200);
    const listJson = (await adminList.json()) as {
      applications: Array<{
        id: string;
        application_type: 'security';
        phone: string;
        emergency_phone: string;
        emergency_contact_relationship: string | null;
        medical_has_conditions: boolean;
        medical_details: string;
        answers: Record<string, string>;
        attachments: Array<{ storage_key: string; file_name: string }>;
      }>;
    };
    assert.equal(listJson.applications.length, 1);
    const saved = listJson.applications[0];
    assert.equal(saved.phone, '+966501112233');
    assert.equal(saved.emergency_phone, '+966509998877');
    assert.equal(saved.emergency_contact_relationship, 'Parent / Guardian');
    assert.equal(
      saved.answers.security_why_team,
      'Ready to maintain protocol excellence and keep delegates safe.'
    );
    assert.equal(
      saved.answers.security_high_pressure,
      'I stay attentive, calm, and communicate clear next steps.'
    );
    assert.equal(
      saved.answers.security_unsafe_report,
      'Ensure the delegate is moved to a safe space, listen carefully without judgment, document what was shared, and immediately escalate confidentially to Security leadership.'
    );
    const adminReviewAnswers = formatApplicationAnswersForReview(saved, { includeMedical: true });
    assert.deepEqual(
      adminReviewAnswers.map((a) => a.numberLabel),
      ['Q1', 'Q2', 'Q3']
    );
    assert.equal(saved.attachments[0].file_name, 'marshal-cert.png');

    // 5. Verify private attachment isolation & authorized preview/download
    const signRes = await fetch(`${baseUrl}/api/applications/${saved.id}/sign-attachment`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({ storage_key: saved.attachments[0].storage_key }),
    });
    assert.equal(signRes.status, 200);
    const { signedUrl } = (await signRes.json()) as { signedUrl: string };

    // Unauthenticated download must be blocked (401)
    const unauthDl = await fetch(`${baseUrl}${signedUrl}`);
    assert.equal(unauthDl.status, 401);

    const dlRes = await fetch(`${baseUrl}${signedUrl}`, {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    assert.equal(dlRes.status, 200);
    const dlBuf = Buffer.from(await dlRes.arrayBuffer());
    assert.equal(dlBuf.toString('utf8'), 'PNG-PROOF-OF-EXPERIENCE');

    // Authenticated direct attachment preview route also requires auth and serves private bytes
    const privUnauth = await fetch(
      `${baseUrl}/api/applications/${saved.id}/attachment?storage_key=${encodeURIComponent(saved.attachments[0].storage_key)}`
    );
    assert.equal(privUnauth.status, 401);

    const privAuth = await fetch(
      `${baseUrl}/api/applications/${saved.id}/attachment?storage_key=${encodeURIComponent(saved.attachments[0].storage_key)}`,
      { headers: { Authorization: `Bearer ${adminToken}` } }
    );
    assert.equal(privAuth.status, 200);
    assert.equal(Buffer.from(await privAuth.arrayBuffer()).toString('utf8'), 'PNG-PROOF-OF-EXPERIENCE');
  } finally {
    await new Promise<void>((resolve, reject) => server.close((err) => (err ? reject(err) : resolve())));
    setPoolForTests(null);
    resetMigrationCacheForTests();
    if (prevDbUrl === undefined) delete process.env.DATABASE_URL;
    else process.env.DATABASE_URL = prevDbUrl;
  }
});

test('SEO architecture provides factual Riyadh MUN metadata, valid JSON-LD without fake Event data, noindex portal gates, and valid robots.txt + sitemap.xml', async () => {
  const {
    INDEXABLE_ROUTES,
    MUN_GUIDE_FAQS,
    SITE_URL,
    injectRouteSeoIntoHtml,
    resolveRouteSeo,
  } = await import('../shared/seo.ts');

  const homeSeo = resolveRouteSeo('/');
  assert.equal(homeSeo.indexable, true);
  assert.equal(homeSeo.canonicalUrl, `${SITE_URL}/`);
  assert.equal(homeSeo.title, 'LISMUN | Model United Nations');
  assert.ok(homeSeo.description.includes('Riyadh'));
  assert.ok(homeSeo.description.length >= 120 && homeSeo.description.length <= 165);
  assert.equal(
    homeSeo.jsonLd.some((item) => item['@type'] === 'Event'),
    false,
    'Homepage JSON-LD must not emit fabricated Event dates or street addresses while Session I is TBA'
  );
  const orgSchema = homeSeo.jsonLd.find(
    (item) => item['@type'] === 'EducationalOrganization'
  ) as { address?: { addressLocality?: string; addressCountry?: string } } | undefined;
  assert.equal(orgSchema?.address?.addressLocality, 'Riyadh');
  assert.equal(orgSchema?.address?.addressCountry, 'SA');

  const learnSeo = resolveRouteSeo('/learn');
  assert.equal(learnSeo.indexable, true);
  assert.equal(learnSeo.canonicalUrl, `${SITE_URL}/learn`);
  const faqSchema = learnSeo.jsonLd.find(
    (item) => item['@type'] === 'FAQPage'
  ) as { mainEntity?: unknown[] } | undefined;
  assert.equal(faqSchema?.mainEntity?.length, MUN_GUIDE_FAQS.length);

  for (const privatePath of ['/admin', '/super-admin', '/login', '/portal', '/head', '/eb', '/staff', '/setup']) {
    const portalSeo = resolveRouteSeo(privatePath);
    assert.equal(portalSeo.indexable, false);
    assert.equal(portalSeo.robots, 'noindex, nofollow');
    assert.equal(portalSeo.jsonLd.length, 0);
  }

  const baseIndexHtml = fs.readFileSync(path.resolve(process.cwd(), 'index.html'), 'utf8');
  for (const route of INDEXABLE_ROUTES) {
    const rendered = injectRouteSeoIntoHtml(baseIndexHtml, route);
    const seo = resolveRouteSeo(route);
    assert.ok(rendered.includes(`<link rel="canonical" href="${seo.canonicalUrl}" />`));
    const escapedTitle = seo.title.replace(/&/g, '&amp;');
    assert.ok(rendered.includes(`<title>${escapedTitle}</title>`));
    assert.ok(rendered.includes('<h1>'));
  }

  const robotsTxt = fs.readFileSync(path.resolve(process.cwd(), 'public/robots.txt'), 'utf8');
  assert.ok(robotsTxt.includes('User-agent: Googlebot'));
  assert.ok(robotsTxt.includes('User-agent: Bingbot'));
  assert.ok(robotsTxt.includes('User-agent: OAI-SearchBot'));
  assert.ok(robotsTxt.includes('User-agent: PerplexityBot'));
  assert.ok(robotsTxt.includes(`Sitemap: ${SITE_URL}/sitemap.xml`));
  assert.ok(robotsTxt.includes('Disallow: /admin'));

  const sitemapXml = fs.readFileSync(path.resolve(process.cwd(), 'public/sitemap.xml'), 'utf8');
  for (const route of INDEXABLE_ROUTES) {
    const expectedUrl = `${SITE_URL}${route === '/' ? '/' : route}`;
    assert.ok(sitemapXml.includes(`<loc>${expectedUrl}</loc>`), `Sitemap missing ${expectedUrl}`);
  }
});

test('Phone normalization (default SA +966) and emergency relationship validation', async () => {
  const {
    EMERGENCY_RELATIONSHIP_OPTIONS,
    parseAndNormalizePhone,
    validateTeamIntakePayload,
  } = await import('../shared/intake.ts');

  assert.deepEqual([...EMERGENCY_RELATIONSHIP_OPTIONS], [
    'Parent / Guardian',
    'Sibling',
    'Grandparent',
    'Aunt / Uncle',
    'Other Relative',
    'Other',
  ]);

  const saLocal = parseAndNormalizePhone('0501234567', 'SA');
  assert.equal(saLocal.valid, true);
  assert.equal(saLocal.e164, '+966501234567');

  const saIntl = parseAndNormalizePhone('+966 55 987 6543', 'SA');
  assert.equal(saIntl.valid, true);
  assert.equal(saIntl.e164, '+966559876543');

  const ukPhone = parseAndNormalizePhone('07911123456', 'GB');
  assert.equal(ukPhone.valid, true);
  assert.equal(ukPhone.e164, '+447911123456');

  const badPhone = parseAndNormalizePhone('1234', 'SA');
  assert.equal(badPhone.valid, false);

  const missingRel = validateTeamIntakePayload({
    track: 'volunteers',
    gender: 'male',
    applicant_name: 'Tariq Al-Mansoor',
    email: 'tariq@example.com',
    grade_or_year: '11th Grade',
    institution: 'Leadership International School',
    phone: '0501234567',
    emergency_phone: '0551112233',
    emergency_contact_relationship: 'Friend',
    experience: 'N/A',
    answers: {
      vol_previous_mun: 'No',
      vol_role_understanding: 'Floor coordination.',
      vol_scenario: 'Assist quietly.',
      vol_interview_ready: 'Yes',
    },
    privacy_policy_accepted: true,
    terms_accepted: true,
  });
  assert.equal(missingRel.valid, false);
  assert.ok(missingRel.errors.emergency_contact_relationship);
});

test('Simplified Email Dashboard: groups accepted staff, sends 1 Resend request per recipient, excludes registered/sent/non-accepted, and handles 429 quota without marking sent', async () => {
  const { setPoolForTests } = await import('./db/pool.ts');
  const { resetMigrationCacheForTests } = await import('./db/migrate.ts');
  const { default: vercelHandler } = await import('../../api/index.ts');
  resetMigrationCacheForTests();

  const adminId = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
  const adminToken = 'email-test-admin-token';
  const authSessions = new Map<string, string>([[hashOpaqueToken(adminToken), adminId]]);

  const applications = [
    { id: 'app-sec-acc', applicant_name: 'Omar Security', email: 'omar@example.com', application_type: 'security', department_slug: 'security', position: 'Team Member', status: 'accepted', created_at: '2026-11-01T10:00:00Z' },
    { id: 'app-vol-acc', applicant_name: 'Lina Volunteer', email: 'lina@example.com', application_type: 'volunteers', department_slug: 'volunteers', position: 'Team Member', status: 'accepted', created_at: '2026-11-02T10:00:00Z' },
    { id: 'app-med-reg', applicant_name: 'Zaid Media', email: 'zaid@example.com', application_type: 'media', department_slug: 'media_press', position: 'Media Photographer', status: 'accepted', created_at: '2026-11-03T10:00:00Z' },
    { id: 'app-prs-sent', applicant_name: 'Huda Press', email: 'huda@example.com', application_type: 'press', department_slug: 'media_press', position: 'Press Writer', status: 'accepted', created_at: '2026-11-04T10:00:00Z' },
    { id: 'app-sec-pend', applicant_name: 'Pending User', email: 'pend@example.com', application_type: 'security', department_slug: 'security', position: 'Team Member', status: 'pending', created_at: '2026-11-05T10:00:00Z' },
    { id: 'app-del-acc', applicant_name: 'Delegate User', email: 'del@example.com', application_type: 'delegate', department_slug: 'dcc', position: null, status: 'accepted', created_at: '2026-11-06T10:00:00Z' },
  ];
  const deliveries: Array<Record<string, unknown>> = [
    {
      id: 'deliv-prev-1',
      application_id: 'app-prs-sent',
      applicant_type: 'press',
      recipient_email: 'huda@example.com',
      recipient_name: 'Huda Press',
      department_slug: 'media_press',
      status: 'sent',
      error_message: null,
      sent_at: '2026-11-10T10:00:00Z',
      created_at: '2026-11-10T10:00:00Z',
    },
  ];

  const mockPool = {
    async query(sql: string, params: unknown[] = []) {
      const q = sql.replace(/\s+/g, ' ').trim();
      if (q.startsWith('SELECT user_id FROM sessions')) {
        const uid = authSessions.get(String(params[0]));
        return { rows: uid ? [{ user_id: uid }] : [] };
      }
      if (q.includes('FROM profiles p JOIN users u ON u.id = p.user_id')) {
        if (String(params[0]) !== adminId) return { rows: [] };
        return {
          rows: [{
            user_id: adminId,
            email: 'admin@lismun.org',
            full_name: 'Secretariat Admin',
            role: 'admin',
            department_id: null,
            department_slug: null,
            department_name: null,
            title: 'Admin',
            division: null,
            gender: null,
            phone: null,
            is_active: true,
            eb_rank: null,
            eb_permissions: {},
            permissions: {},
            reporting_head_id: null,
            banned_until: null,
            created_at: new Date().toISOString(),
            updated_at: new Date().toISOString(),
          }],
        };
      }
      if (q.startsWith('SELECT id, slug, name, description, is_sectioned')) {
        return { rows: [] };
      }
      if (q.includes("FROM applications WHERE status = 'accepted'")) {
        let rows = applications.filter(
          (a) =>
            a.status === 'accepted' &&
            ['security', 'volunteers', 'media', 'press'].includes(a.application_type)
        );
        if (params[0]) {
          rows = rows.filter((a) => a.application_type === params[0]);
        }
        return { rows };
      }
      if (q.startsWith('SELECT lower(email) AS email FROM users')) {
        return { rows: [{ email: 'zaid@example.com' }] };
      }
      if (q.includes('FROM hr_signup_invites WHERE claimed_at IS NOT NULL')) {
        return { rows: [] };
      }
      if (q.includes("FROM email_deliveries WHERE status = 'sent'")) {
        return {
          rows: deliveries
            .filter((d) => d.status === 'sent')
            .map((d) => ({
              application_id: d.application_id,
              recipient_email: d.recipient_email,
            })),
        };
      }
      if (q.includes('FROM email_deliveries ORDER BY created_at DESC')) {
        return { rows: [...deliveries].reverse() };
      }
      if (q.startsWith('INSERT INTO email_deliveries')) {
        const entry = {
          id: `deliv-${deliveries.length + 1}`,
          application_id: params[0],
          applicant_type: params[1],
          recipient_email: params[2],
          recipient_name: params[3],
          department_slug: params[4],
          template_key: params[5],
          subject: params[6],
          body_text: params[7],
          status: params[8],
          error_message: params[10],
          sent_at: params[8] === 'sent' ? new Date().toISOString() : null,
          created_at: new Date().toISOString(),
        };
        deliveries.push(entry);
        return { rows: [entry] };
      }
      return { rows: [] };
    },
    async connect() {
      return { query: (sql: string, params?: unknown[]) => mockPool.query(sql, params), release: () => {} };
    },
  };

  const prevDbUrl = process.env.DATABASE_URL;
  const prevResendKey = process.env.RESEND_API_KEY;
  const prevEmailFrom = process.env.EMAIL_FROM;
  const originalFetch = globalThis.fetch;

  process.env.DATABASE_URL = 'postgres://mock-for-unit-test';
  process.env.RESEND_API_KEY = 're_test_mock_key';
  process.env.EMAIL_FROM = 'LISMUN <onboarding@lismun.org>';
  setPoolForTests(mockPool as unknown as import('pg').Pool);

  const resendPayloads: Array<{ to: string[]; subject: string; text: string }> = [];
  let resendCallCount = 0;

  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
    if (url.startsWith('https://api.resend.com/emails')) {
      resendCallCount += 1;
      const body = JSON.parse(String(init?.body ?? '{}')) as { to: string[]; subject: string; text: string };
      resendPayloads.push(body);
      if (resendCallCount === 2) {
        return new Response(
          JSON.stringify({ message: 'Daily email quota exceeded' }),
          { status: 429, headers: { 'Content-Type': 'application/json' } }
        );
      }
      return new Response(
        JSON.stringify({ id: `re_msg_${resendCallCount}` }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    }
    return originalFetch(input, init);
  }) as typeof fetch;

  const server = http.createServer((req, res) => {
    void vercelHandler(req, res);
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));

  try {
    const addr = server.address();
    assert.ok(addr && typeof addr === 'object');
    const baseUrl = `http://127.0.0.1:${addr.port}`;

    const ovRes = await originalFetch(`${baseUrl}/api/emails/simple-overview`, {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    assert.equal(ovRes.status, 200);
    const ovJson = (await ovRes.json()) as {
      readyRecipients: Array<{ email: string }>;
      groups: Array<{ key: string; totalAccepted: number; readyToSend: number; alreadyRegistered: number; alreadySent: number }>;
    };
    assert.deepEqual(
      ovJson.readyRecipients.map((r) => r.email).sort(),
      ['lina@example.com', 'omar@example.com']
    );
    const allGroup = ovJson.groups.find((g) => g.key === 'all');
    assert.equal(allGroup?.totalAccepted, 4);
    assert.equal(allGroup?.readyToSend, 2);
    assert.equal(allGroup?.alreadyRegistered, 1);
    assert.equal(allGroup?.alreadySent, 1);

    const sendRes = await originalFetch(`${baseUrl}/api/emails/send-accepted`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({ department: 'all' }),
    });
    const sendJson = (await sendRes.json()) as {
      sent: number;
      failed: number;
      quotaReached: boolean;
      results: Array<{ email: string; status: string }>;
    };
    assert.equal(sendJson.sent, 1);
    assert.equal(sendJson.failed, 1);
    assert.equal(sendJson.quotaReached, true);

    assert.equal(resendPayloads.length, 2);
    for (const p of resendPayloads) {
      assert.equal(p.to.length, 1);
      assert.equal(p.subject, 'LISMUN — Staff Account Registration');
      assert.ok(p.text.includes('https://lismun.vercel.app/team-signup'));
    }

    const failedRecord = deliveries.find((d) => d.recipient_email === 'lina@example.com');
    assert.equal(failedRecord?.status, 'failed');
    assert.equal(failedRecord?.sent_at, null);
  } finally {
    globalThis.fetch = originalFetch;
    await new Promise<void>((resolve, reject) => server.close((err) => (err ? reject(err) : resolve())));
    setPoolForTests(null);
    resetMigrationCacheForTests();
    if (prevDbUrl === undefined) delete process.env.DATABASE_URL;
    else process.env.DATABASE_URL = prevDbUrl;
    if (prevResendKey === undefined) delete process.env.RESEND_API_KEY;
    else process.env.RESEND_API_KEY = prevResendKey;
    if (prevEmailFrom === undefined) delete process.env.EMAIL_FROM;
    else process.env.EMAIL_FROM = prevEmailFrom;
  }
});

test('Streamlined Staff Signup (/api/invites/hr/team-signup): verifies accepted status, creates session, rejects duplicates/pending/delegate, and routes by department', async () => {
  const { setPoolForTests } = await import('./db/pool.ts');
  const { resetMigrationCacheForTests } = await import('./db/migrate.ts');
  const { default: vercelHandler } = await import('../../api/index.ts');
  resetMigrationCacheForTests();

  const users = new Map<string, Record<string, unknown>>();
  const profiles = new Map<string, Record<string, unknown>>();
  const claimedInvites = new Set<string>();
  const qrPasses = new Set<string>();
  let userSeq = 0;

  const appsByEmail = new Map<string, Array<Record<string, unknown>>>([
    ['press@example.com', [{
      id: 'app-press-1',
      application_type: 'press',
      department_slug: 'media_press',
      applicant_name: 'Salma Press',
      email: 'press@example.com',
      phone: '+966501111111',
      gender: 'female',
      position: 'Press Writer',
      status: 'accepted',
    }]],
    ['pending@example.com', [{
      id: 'app-pend-1',
      application_type: 'security',
      department_slug: 'security',
      applicant_name: 'Faisal Pending',
      email: 'pending@example.com',
      phone: '+966502222222',
      gender: 'male',
      position: 'Team Member',
      status: 'pending',
    }]],
    ['delegate@example.com', [{
      id: 'app-del-1',
      application_type: 'delegate',
      department_slug: 'dcc',
      applicant_name: 'Rami Delegate',
      email: 'delegate@example.com',
      phone: '+966503333333',
      gender: 'male',
      position: null,
      status: 'accepted',
    }]],
  ]);

  const mockPool = {
    async query(sql: string, params: unknown[] = []) {
      const q = sql.replace(/\s+/g, ' ').trim();
      if (q.startsWith('SELECT id, slug, name, description, is_sectioned')) {
        return {
          rows: [
            { id: 'd-mp', slug: 'media_press', name: 'Media & Press', description: '', is_sectioned: true, has_public_intake: true, registration_open: true, updated_at: new Date().toISOString() },
            { id: 'd-sec', slug: 'security', name: 'Security & Protocol', description: '', is_sectioned: true, has_public_intake: true, registration_open: true, updated_at: new Date().toISOString() },
          ],
        };
      }
      if (q.startsWith('SELECT id FROM users WHERE lower(email) = $1')) {
        const u = users.get(String(params[0]).toLowerCase());
        return { rows: u ? [{ id: u.id }] : [] };
      }
      if (q.includes('FROM applications WHERE lower(email) = $1')) {
        return { rows: appsByEmail.get(String(params[0]).toLowerCase()) ?? [] };
      }
      if (q.includes('FROM hr_signup_invites WHERE application_id = $1 AND claimed_at IS NOT NULL')) {
        return { rows: claimedInvites.has(String(params[0])) ? [{ id: 'inv-1' }] : [] };
      }
      if (q.startsWith('SELECT id FROM departments WHERE slug = $1')) {
        return { rows: [{ id: 'd-mp' }] };
      }
      if (q.startsWith('INSERT INTO users (')) {
        userSeq += 1;
        const id = `u-staff-${userSeq}`;
        users.set(String(params[0]).toLowerCase(), {
          id,
          email: params[0],
          password_hash: params[1],
          full_name: params[2],
        });
        return { rows: [{ id }] };
      }
      if (q.startsWith('INSERT INTO profiles (')) {
        profiles.set(String(params[0]), {
          user_id: params[0],
          email: params[1],
          full_name: params[2],
          role: params[3],
          department_id: params[4],
          department_slug: params[5],
          title: params[6],
          division: params[7],
          gender: params[8],
          phone: params[9],
          is_active: true,
          eb_rank: null,
          eb_permissions: {},
          permissions: {},
          reporting_head_id: null,
          banned_until: null,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        });
        return { rows: [] };
      }
      if (q.includes('FROM qr_passes')) {
        return { rows: qrPasses.has(String(params[0])) ? [{ id: 'qr-1' }] : [] };
      }
      if (q.startsWith('INSERT INTO qr_passes')) {
        qrPasses.add(String(params[0]));
        return { rows: [{ id: 'qr-1' }] };
      }
      if (q.startsWith('INSERT INTO hr_signup_invites')) {
        claimedInvites.add(String(params[0]));
        return { rows: [] };
      }
      if (q.startsWith('INSERT INTO sessions')) {
        return { rows: [] };
      }
      if (q.includes('FROM profiles p JOIN users u ON u.id = p.user_id')) {
        const p = profiles.get(String(params[0]));
        return { rows: p ? [p] : [] };
      }
      return { rows: [] };
    },
    async connect() {
      return { query: (sql: string, params?: unknown[]) => mockPool.query(sql, params), release: () => {} };
    },
  };

  const prevDbUrl = process.env.DATABASE_URL;
  process.env.DATABASE_URL = 'postgres://mock-for-unit-test';
  setPoolForTests(mockPool as unknown as import('pg').Pool);

  const server = http.createServer((req, res) => {
    void vercelHandler(req, res);
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));

  try {
    const addr = server.address();
    assert.ok(addr && typeof addr === 'object');
    const baseUrl = `http://127.0.0.1:${addr.port}`;

    // Mismatched passwords rejected
    const mismatchRes = await fetch(`${baseUrl}/api/invites/hr/team-signup`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'press@example.com',
        password: 'ValidPassword123!',
        confirmPassword: 'DifferentPassword123!',
      }),
    });
    assert.equal(mismatchRes.status, 400);

    // Pending applicant rejected
    const pendingRes = await fetch(`${baseUrl}/api/invites/hr/team-signup`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'pending@example.com',
        password: 'ValidPassword123!',
        confirmPassword: 'ValidPassword123!',
      }),
    });
    assert.equal(pendingRes.status, 409);

    // Delegate application rejected from staff signup
    const delegateRes = await fetch(`${baseUrl}/api/invites/hr/team-signup`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'delegate@example.com',
        password: 'ValidPassword123!',
        confirmPassword: 'ValidPassword123!',
      }),
    });
    assert.equal(delegateRes.status, 403);

    // Valid accepted Press applicant signs up with 3 fields and gets signed in directly to /press
    const okRes = await fetch(`${baseUrl}/api/invites/hr/team-signup`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'press@example.com',
        password: 'ValidPassword123!',
        confirmPassword: 'ValidPassword123!',
      }),
    });
    assert.equal(okRes.status, 201);
    assert.ok((okRes.headers.get('set-cookie') || '').includes('lismun_session='));
    const okJson = (await okRes.json()) as {
      ok: boolean;
      token: string;
      redirectPath: string;
      role: string;
    };
    assert.equal(okJson.ok, true);
    assert.ok(okJson.token.length >= 32);
    assert.equal(okJson.role, 'staff');
    assert.equal(okJson.redirectPath, '/press');

    // Duplicate signup blocked
    const dupRes = await fetch(`${baseUrl}/api/invites/hr/team-signup`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'press@example.com',
        password: 'ValidPassword123!',
        confirmPassword: 'ValidPassword123!',
      }),
    });
    assert.equal(dupRes.status, 409);
  } finally {
    await new Promise<void>((resolve, reject) => server.close((err) => (err ? reject(err) : resolve())));
    setPoolForTests(null);
    resetMigrationCacheForTests();
    if (prevDbUrl === undefined) delete process.env.DATABASE_URL;
    else process.env.DATABASE_URL = prevDbUrl;
  }
});

test('Registered team members CSV export includes all completed roles, excludes super_admin/unclaimed/inactive, deduplicates, and formats RFC4180 CSV', async () => {
  const {
    buildRegisteredMembersCsv,
    REGISTERED_MEMBERS_CSV_FILENAME,
    REGISTERED_MEMBERS_CSV_HEADERS,
  } = await import('../shared/registeredMembersExport.ts');

  assert.equal(REGISTERED_MEMBERS_CSV_FILENAME, 'lismun-all-registered-members.csv');
  assert.deepEqual(REGISTERED_MEMBERS_CSV_HEADERS, [
    'Full Name',
    'Email',
    'Department',
    'Role',
    'Position / Rank',
    'Signup Date',
  ]);

  const nowMs = Date.parse('2026-11-30T12:00:00Z');
  const baseProfile = {
    department_id: null,
    division: null,
    gender: null,
    phone: null,
    is_active: true,
    eb_rank: null,
    eb_permissions: {},
    permissions: {},
    reporting_head_id: null,
  } as const;

  const sampleAccounts = [
    // Excluded: super_admin even with setup_completed_at
    {
      ...baseProfile,
      user_id: 'u-sa',
      email: 'root@lismun.org',
      full_name: 'Root Super Admin',
      role: 'super_admin' as const,
      department_slug: null,
      title: 'Super Admin',
      setup_completed_at: '2026-11-25T10:00:00Z',
    },
    // Excluded: pre-created account with created_at ONLY (no confirmed signup)
    {
      ...baseProfile,
      user_id: 'u-pending',
      email: 'pending@lismun.org',
      full_name: 'Pending Invite',
      role: 'staff' as const,
      department_slug: 'security',
      title: 'Security Team Staff',
      created_at: '2026-11-20T09:00:00Z',
      setup_completed_at: null,
      signup_completed_at: null,
    },
    // Excluded: inactive / deleted
    {
      ...baseProfile,
      user_id: 'u-inactive',
      email: 'inactive@lismun.org',
      full_name: 'Inactive Member',
      role: 'executive_board' as const,
      department_slug: 'pr',
      title: 'Member',
      is_active: false,
      setup_completed_at: '2026-11-22T09:00:00Z',
    },
    // Excluded: banned
    {
      ...baseProfile,
      user_id: 'u-banned',
      email: 'banned@lismun.org',
      full_name: 'Suspended Member',
      role: 'staff' as const,
      department_slug: 'volunteers',
      title: 'Volunteer',
      banned_until: '2027-01-01T00:00:00Z',
      setup_completed_at: '2026-11-22T09:00:00Z',
    },
    // Included: Executive Board with comma + quotes in name and eb_rank
    {
      ...baseProfile,
      user_id: 'u-eb',
      email: 'eb@lismun.org',
      full_name: 'Al-Harbi, "Tariq"',
      role: 'executive_board' as const,
      department_slug: 'it',
      title: 'IT Co-Head',
      eb_rank: 'co_head' as const,
      signup_completed_at: '2026-11-29T14:30:00Z',
    },
    // Duplicate of u-eb (should be deduplicated)
    {
      ...baseProfile,
      user_id: 'u-eb',
      email: 'EB@lismun.org',
      full_name: 'Al-Harbi, "Tariq"',
      role: 'executive_board' as const,
      department_slug: 'it',
      title: 'IT Co-Head',
      eb_rank: 'co_head' as const,
      signup_completed_at: '2026-11-29T14:30:00Z',
    },
    // Included: Department Head
    {
      ...baseProfile,
      user_id: 'u-head',
      email: 'head@lismun.org',
      full_name: 'Nadia Mansour',
      role: 'department_head' as const,
      department_slug: 'media_press',
      department_name: 'Media & Press',
      title: 'Press Head',
      setup_completed_at: '2026-11-28T08:15:00Z',
    },
    // Included: Admin with blank department
    {
      ...baseProfile,
      user_id: 'u-admin',
      email: 'admin@lismun.org',
      full_name: 'Secretariat Officer',
      role: 'admin' as const,
      department_slug: null,
      title: '',
      setup_completed_at: '2026-11-27T11:00:00Z',
    },
    // Included: Staff
    {
      ...baseProfile,
      user_id: 'u-staff',
      email: 'staff@lismun.org',
      full_name: 'Omar Zaki',
      role: 'staff' as const,
      department_slug: 'security',
      title: 'Security Team Staff',
      setup_completed_at: '2026-11-26T16:45:00Z',
    },
  ];

  const { csv, count } = buildRegisteredMembersCsv(sampleAccounts, nowMs);
  assert.equal(count, 4);
  assert.ok(csv.startsWith('\uFEFFFull Name,Email,Department,Role,Position / Rank,Signup Date\r\n'));
  assert.equal(csv.includes('\\uFEFF'), false);

  const lines = csv.slice(1).split('\r\n');
  assert.equal(lines.length, 5);
  assert.equal(
    lines[1],
    '"Al-Harbi, ""Tariq""",eb@lismun.org,Information Technology,Executive Board,IT Co-Head,2026-11-29 14:30:00 UTC'
  );
  assert.equal(
    lines[2],
    'Nadia Mansour,head@lismun.org,Media & Press,Department Head,Press Head,2026-11-28 08:15:00 UTC'
  );
  // Unavailable Department and Position / Rank remain blank ("") rather than invented
  assert.equal(
    lines[3],
    'Secretariat Officer,admin@lismun.org,,Admin,,2026-11-27 11:00:00 UTC'
  );
  assert.equal(
    lines[4],
    'Omar Zaki,staff@lismun.org,Security,Staff,Security Team Staff,2026-11-26 16:45:00 UTC'
  );

  // Empty roster returns valid header-only CSV
  const empty = buildRegisteredMembersCsv([], nowMs);
  assert.equal(empty.count, 0);
  assert.equal(empty.csv, '\uFEFFFull Name,Email,Department,Role,Position / Rank,Signup Date');
});

test('AdminPortal places Download All Registered Members button strictly in Super Admin EB Sign Ups view', () => {
  const adminPortalSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/portals/AdminPortal.tsx'), 'utf8');
  assert.equal(adminPortalSrc.includes('Download All Registered Members'), true);
  assert.equal(adminPortalSrc.includes('Download Registered EB Members'), false);

  const ebSignupsIdx = adminPortalSrc.indexOf("activeTab === 'eb_signups' && isSuper");
  const accountsTabIdx = adminPortalSrc.indexOf("activeTab === 'accounts'");
  const downloadBtnIdx = adminPortalSrc.indexOf('Download All Registered Members');
  const metricLedgerIdx = adminPortalSrc.indexOf('<MetricLedger', ebSignupsIdx);

  assert.ok(ebSignupsIdx > 0 && accountsTabIdx > ebSignupsIdx);
  assert.ok(downloadBtnIdx > ebSignupsIdx && downloadBtnIdx < metricLedgerIdx);
  assert.ok(downloadBtnIdx < accountsTabIdx);
  assert.equal(adminPortalSrc.indexOf('Download All Registered Members', downloadBtnIdx + 1), -1);
});

test('GET /api/applications medical visibility: Super Admin, Admin, scoped Heads & Co-Heads see own-dept medical; other depts/HR/EB/Staff isolated', async () => {
  const { setPoolForTests } = await import('./db/pool.ts');
  const { resetMigrationCacheForTests } = await import('./db/migrate.ts');
  const { default: vercelHandler } = await import('../../api/index.ts');
  resetMigrationCacheForTests();

  const superId = '11111111-1111-4111-8111-111111111111';
  const adminId = '22222222-2222-4222-8222-222222222222';
  const secHeadId = '33333333-3333-4333-8333-333333333333';
  const mediaCoHeadId = '44444444-4444-4444-8444-444444444444';
  const hrHeadId = '55555555-5555-4555-8555-555555555555';
  const ebMemberId = '66666666-6666-4666-8666-666666666666';
  const staffId = '77777777-7777-4777-8777-777777777777';

  const tokens = {
    super: 'med-super-token',
    admin: 'med-admin-token',
    secHead: 'med-sechead-token',
    mediaCoHead: 'med-mediacohead-token',
    hrHead: 'med-hrhead-token',
    ebMember: 'med-ebmember-token',
    staff: 'med-staff-token',
  };

  const authSessions = new Map<string, string>([
    [hashOpaqueToken(tokens.super), superId],
    [hashOpaqueToken(tokens.admin), adminId],
    [hashOpaqueToken(tokens.secHead), secHeadId],
    [hashOpaqueToken(tokens.mediaCoHead), mediaCoHeadId],
    [hashOpaqueToken(tokens.hrHead), hrHeadId],
    [hashOpaqueToken(tokens.ebMember), ebMemberId],
    [hashOpaqueToken(tokens.staff), staffId],
  ]);

  const profiles = new Map<string, Record<string, unknown>>([
    [
      superId,
      {
        user_id: superId,
        email: 'super@lismun.org',
        full_name: 'Super Admin',
        role: 'super_admin',
        department_id: null,
        department_slug: null,
        department_name: null,
        title: 'Secretary General',
        division: null,
        gender: null,
        phone: null,
        is_active: true,
        eb_rank: null,
        eb_permissions: {},
        permissions: {},
        reporting_head_id: null,
        banned_until: null,
      },
    ],
    [
      adminId,
      {
        user_id: adminId,
        email: 'admin@lismun.org',
        full_name: 'Admin User',
        role: 'admin',
        department_id: null,
        department_slug: null,
        department_name: null,
        title: 'Admin',
        division: null,
        gender: null,
        phone: null,
        is_active: true,
        eb_rank: null,
        eb_permissions: {},
        permissions: {},
        reporting_head_id: null,
        banned_until: null,
      },
    ],
    [
      secHeadId,
      {
        user_id: secHeadId,
        email: 'sec-head@lismun.org',
        full_name: 'Security Head Boys',
        role: 'department_head',
        department_id: 'd-sec',
        department_slug: 'security',
        department_name: 'Security & Protocol',
        title: 'Security Head',
        division: 'male',
        gender: 'male',
        phone: null,
        is_active: true,
        eb_rank: 'head',
        eb_permissions: { manage_department: true },
        permissions: {},
        reporting_head_id: null,
        banned_until: null,
      },
    ],
    [
      mediaCoHeadId,
      {
        user_id: mediaCoHeadId,
        email: 'media-co@lismun.org',
        full_name: 'Media Co-Head Girls',
        role: 'executive_board',
        department_id: 'd-med',
        department_slug: 'media_press',
        department_name: 'Media & Press',
        title: 'Media Co-Head',
        division: 'female',
        gender: 'female',
        phone: null,
        is_active: true,
        eb_rank: 'co_head',
        eb_permissions: { manage_department: true },
        permissions: { 'applications.view_confidential': false }, // stale DB override should not block Co-Head
        reporting_head_id: null,
        banned_until: null,
      },
    ],
    [
      hrHeadId,
      {
        user_id: hrHeadId,
        email: 'hr@lismun.org',
        full_name: 'HR Head',
        role: 'department_head',
        department_id: 'd-hr',
        department_slug: 'hr',
        department_name: 'Human Resources',
        title: 'HR Head',
        division: null,
        gender: null,
        phone: null,
        is_active: true,
        eb_rank: 'head',
        eb_permissions: { manage_department: true },
        permissions: {},
        reporting_head_id: null,
        banned_until: null,
      },
    ],
    [
      ebMemberId,
      {
        user_id: ebMemberId,
        email: 'designer@lismun.org',
        full_name: 'Design Member',
        role: 'executive_board',
        department_id: 'd-sec',
        department_slug: 'security',
        department_name: 'Security & Protocol',
        title: 'Designer',
        division: 'male',
        gender: 'male',
        phone: null,
        is_active: true,
        eb_rank: 'designer',
        eb_permissions: {},
        permissions: {},
        reporting_head_id: null,
        banned_until: null,
      },
    ],
    [
      staffId,
      {
        user_id: staffId,
        email: 'staff@lismun.org',
        full_name: 'Security Staff',
        role: 'staff',
        department_id: 'd-sec',
        department_slug: 'security',
        department_name: 'Security & Protocol',
        title: 'Officer',
        division: 'male',
        gender: 'male',
        phone: null,
        is_active: true,
        eb_rank: null,
        eb_permissions: {},
        permissions: {},
        reporting_head_id: null,
        banned_until: null,
      },
    ],
  ]);

  const appsDb = [
    {
      id: 'app-sec-male-1',
      application_code: 'LM-SEC-101',
      application_type: 'security',
      department_id: 'd-sec',
      department_slug: 'security',
      applicant_name: 'Omar Khalid',
      email: 'omar@example.com',
      gender: 'male',
      status: 'pending',
      answers: { security_why_team: 'Safety first' },
      attachments: [],
      decision_by: adminId,
      decision_by_name: 'Admin User',
      admin_decision_notes: 'Internal admin note',
      review_notes: 'Admin review note',
      medical_has_conditions: true,
      medical_details: 'Mild asthma — carries inhaler',
    },
    {
      id: 'app-sec-male-2',
      application_code: 'LM-SEC-102',
      application_type: 'security',
      department_id: 'd-sec',
      department_slug: 'security',
      applicant_name: 'Yusuf Tariq',
      email: 'yusuf@example.com',
      gender: 'male',
      status: 'accepted',
      answers: { security_why_team: 'Calm under pressure' },
      attachments: [],
      decision_by: null,
      decision_by_name: null,
      admin_decision_notes: null,
      review_notes: null,
      medical_has_conditions: false,
      medical_details: '',
    },
    {
      id: 'app-media-female-1',
      application_code: 'LM-MED-201',
      application_type: 'media',
      department_id: 'd-med',
      department_slug: 'media_press',
      applicant_name: 'Lina Mansour',
      email: 'lina@example.com',
      gender: 'female',
      status: 'pending',
      answers: {
        media_why_you: 'Experienced conference photographer.',
        media_medical_concerns: 'Severe peanut allergy (EpiPen)',
      },
      attachments: [],
      decision_by: null,
      decision_by_name: null,
      admin_decision_notes: null,
      review_notes: null,
      medical_has_conditions: true,
      medical_details: 'Severe peanut allergy (EpiPen)',
    },
    {
      id: 'app-sec-female-1',
      application_code: 'LM-SEC-103',
      application_type: 'security',
      department_id: 'd-sec',
      department_slug: 'security',
      applicant_name: 'Noura Saeed',
      email: 'noura@example.com',
      gender: 'female',
      status: 'pending',
      answers: { security_why_team: 'Organized and composed' },
      attachments: [],
      decision_by: null,
      decision_by_name: null,
      admin_decision_notes: null,
      review_notes: null,
      medical_has_conditions: false,
      medical_details: '',
    },
    {
      id: 'app-press-male-1',
      application_code: 'LM-PRS-202',
      application_type: 'press',
      department_id: 'd-med',
      department_slug: 'media_press',
      applicant_name: 'Karim Haddad',
      email: 'karim@example.com',
      gender: 'male',
      status: 'pending',
      answers: { press_why_join: 'Editorial journalism experience' },
      attachments: [],
      decision_by: null,
      decision_by_name: null,
      admin_decision_notes: null,
      review_notes: null,
      medical_has_conditions: false,
      medical_details: '',
    },
  ];

  const mockPool = {
    async query(sql: string, params: unknown[] = []) {
      const q = sql.replace(/\s+/g, ' ').trim();
      if (q.startsWith('SELECT user_id FROM sessions')) {
        const uid = authSessions.get(String(params[0]));
        return { rows: uid ? [{ user_id: uid }] : [] };
      }
      if (q.includes('FROM profiles p JOIN users u ON u.id = p.user_id')) {
        const p = profiles.get(String(params[0]));
        return { rows: p ? [p] : [] };
      }
      if (q.startsWith('SELECT id, slug, name, description, is_sectioned')) {
        return {
          rows: [
            { id: 'd-sec', slug: 'security', name: 'Security & Protocol', description: '', is_sectioned: true, has_public_intake: true, registration_open: true, updated_at: new Date().toISOString() },
            { id: 'd-med', slug: 'media_press', name: 'Media & Press', description: '', is_sectioned: true, has_public_intake: true, registration_open: true, updated_at: new Date().toISOString() },
            { id: 'd-hr', slug: 'hr', name: 'Human Resources', description: '', is_sectioned: false, has_public_intake: false, registration_open: true, updated_at: new Date().toISOString() },
          ],
        };
      }
      if (q.includes('FROM applications a')) {
        const includesJoin = q.includes('LEFT JOIN application_medical m');
        return {
          rows: appsDb.map((a) => {
            if (includesJoin) return { ...a };
            const { medical_has_conditions: _f, medical_details: _d, ...noMed } = a;
            return noMed;
          }),
        };
      }
      if (q.startsWith('SELECT * FROM applications WHERE id = $1')) {
        const found = appsDb.find((a) => a.id === params[0]);
        return { rows: found ? [found] : [] };
      }
      return { rows: [] };
    },
    async connect() {
      return {
        query: (sql: string, params?: unknown[]) => mockPool.query(sql, params),
        release: () => {},
      };
    },
  };

  const prevDbUrl = process.env.DATABASE_URL;
  process.env.DATABASE_URL = 'postgres://mock-for-unit-test';
  setPoolForTests(mockPool as unknown as import('pg').Pool);

  const server = http.createServer((req, res) => {
    void vercelHandler(req, res);
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));

  try {
    const addr = server.address();
    assert.ok(addr && typeof addr === 'object');
    const baseUrl = `http://127.0.0.1:${addr.port}`;

    // 1. Super Admin & Admin see all applications with medical fields intact
    for (const token of [tokens.super, tokens.admin]) {
      const res = await fetch(`${baseUrl}/api/applications`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      assert.equal(res.status, 200);
      const body = (await res.json()) as { applications: Array<Record<string, unknown>> };
      assert.equal(body.applications.length, 5);
      assert.equal(body.applications[0].medical_details, 'Mild asthma — carries inhaler');
      assert.equal(body.applications[2].medical_details, 'Severe peanut allergy (EpiPen)');
    }

    // 2. Security Head (Boys) sees ALL Security applicants (male AND female) + their medical disclosures (never Media/Press), and Admin notes remain stripped
    const secRes = await fetch(`${baseUrl}/api/applications`, {
      headers: { Authorization: `Bearer ${tokens.secHead}` },
    });
    assert.equal(secRes.status, 200);
    const secBody = (await secRes.json()) as { applications: Array<Record<string, unknown>> };
    assert.deepEqual(
      secBody.applications.map((a) => a.id),
      ['app-sec-male-1', 'app-sec-male-2', 'app-sec-female-1']
    );
    assert.equal(secBody.applications[0].medical_has_conditions, true);
    assert.equal(secBody.applications[0].medical_details, 'Mild asthma — carries inhaler');
    assert.equal(secBody.applications[0].admin_decision_notes, null);
    assert.equal(secBody.applications[0].decision_by_name, null);
    assert.equal(secBody.applications[1].medical_has_conditions, false);
    assert.equal(secBody.applications[1].medical_details, '');

    // 3. Media/Press Co-Head (Girls) sees ALL Media AND Press applicants (female AND male) + medical info, never Security
    const mediaRes = await fetch(`${baseUrl}/api/applications`, {
      headers: { Authorization: `Bearer ${tokens.mediaCoHead}` },
    });
    assert.equal(mediaRes.status, 200);
    const mediaBody = (await mediaRes.json()) as {
      applications: Array<{ id: string; medical_has_conditions: boolean; medical_details: string; answers: Record<string, string> }>;
    };
    assert.deepEqual(mediaBody.applications.map((a) => a.id), ['app-media-female-1', 'app-press-male-1']);
    assert.equal(mediaBody.applications[0].medical_has_conditions, true);
    assert.equal(mediaBody.applications[0].medical_details, 'Severe peanut allergy (EpiPen)');
    assert.equal(mediaBody.applications[0].answers.media_medical_concerns, 'Severe peanut allergy (EpiPen)');

    // 4. Head cannot finalize decisions (Stage 2 Admin-only)
    const secDecisionAttempt = await fetch(`${baseUrl}/api/applications/app-sec-male-1/decision`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${tokens.secHead}`,
      },
      body: JSON.stringify({ status: 'accepted' }),
    });
    assert.equal(secDecisionAttempt.status, 403);

    // 5. Cross-dept HR Head gets accepted roster with strictly ZERO medical fields
    const hrRes = await fetch(`${baseUrl}/api/applications?scope=hr_roster`, {
      headers: { Authorization: `Bearer ${tokens.hrHead}` },
    });
    assert.equal(hrRes.status, 200);
    const hrBody = (await hrRes.json()) as { applications: Array<Record<string, unknown>> };
    for (const row of hrBody.applications) {
      assert.equal('medical_has_conditions' in row, false);
      assert.equal('medical_details' in row, false);
      assert.equal('media_medical_concerns' in (row.answers as Record<string, unknown>), false);
    }

    // 6. Ordinary EB member & Staff are completely blocked (403)
    for (const token of [tokens.ebMember, tokens.staff]) {
      const blocked = await fetch(`${baseUrl}/api/applications`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      assert.equal(blocked.status, 403);
    }

    // 7. Unauthenticated caller is blocked (401)
    const unauth = await fetch(`${baseUrl}/api/applications`);
    assert.equal(unauth.status, 401);

    // 8. HeadPortal UI renders medical block with Not provided fallback
    const headPortalSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/portals/HeadPortal.tsx'), 'utf8');
    assert.equal(headPortalSrc.includes('formatMedicalDisclosureSummary'), true);
    assert.equal(headPortalSrc.includes('Medical Conditions &amp; Disclosures'), true);
    assert.equal(headPortalSrc.includes('includeMedical: canViewMedical'), true);
  } finally {
    await new Promise<void>((resolve, reject) => server.close((err) => (err ? reject(err) : resolve())));
    setPoolForTests(null);
    resetMigrationCacheForTests();
    if (prevDbUrl === undefined) delete process.env.DATABASE_URL;
    else process.env.DATABASE_URL = prevDbUrl;
  }
});

test('Gmail decision emails endpoint (/api/emails/decision-batches) & Delegate Handbook shortcuts', async () => {
  const { setPoolForTests } = await import('./db/pool.ts');
  const { resetMigrationCacheForTests } = await import('./db/migrate.ts');
  const { default: vercelHandler } = await import('../../api/index.ts');
  resetMigrationCacheForTests();

  const adminId = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
  const staffId = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';
  const adminToken = 'gmail-test-admin-token';
  const staffToken = 'gmail-test-staff-token';
  const sessions = new Map<string, string>([
    [hashOpaqueToken(adminToken), adminId],
    [hashOpaqueToken(staffToken), staffId],
  ]);

  let writeQueryCount = 0;
  const appRows = [
    { id: 'acc-1', applicant_name: 'Nora Sec', email: 'Nora@Example.com', application_type: 'security', department_slug: 'security', position: 'Team Member', application_code: 'SEC-001', status: 'accepted' },
    { id: 'acc-2', applicant_name: 'Nora Dup', email: 'nora@example.com', application_type: 'volunteers', department_slug: 'volunteers', position: 'Team Member', application_code: 'VOL-002', status: 'accepted' },
    { id: 'acc-3', applicant_name: 'Tariq Del', email: 'tariq@example.com', application_type: 'delegate', department_slug: 'dcc', position: null, application_code: 'DEL-003', status: 'accepted' },
    { id: 'acc-bad', applicant_name: 'Bad Email', email: 'invalid', application_type: 'media', department_slug: 'media_press', position: null, application_code: 'MED-004', status: 'accepted' },
    { id: 'rej-1', applicant_name: 'Reem Chair', email: 'reem@example.com', application_type: 'chair', department_slug: 'dcc', position: null, application_code: 'CHR-005', status: 'rejected' },
    { id: 'pend-1', applicant_name: 'Pending App', email: 'pend@example.com', application_type: 'security', department_slug: 'security', position: null, application_code: 'SEC-006', status: 'pending' },
    { id: 'wait-1', applicant_name: 'Waitlisted App', email: 'wait@example.com', application_type: 'press', department_slug: 'media_press', position: null, application_code: 'PRS-007', status: 'waitlisted' },
    { id: 'wd-1', applicant_name: 'Withdrawn App', email: 'wd@example.com', application_type: 'delegate', department_slug: 'dcc', position: null, application_code: 'DEL-008', status: 'withdrawn' },
  ];

  const mockPool = {
    async query(sql: string, params: unknown[] = []) {
      const q = sql.replace(/\s+/g, ' ').trim();
      if (
        /^(INSERT|UPDATE|DELETE)\s/i.test(q) &&
        /(applications|email_deliveries|email_manual_confirmations)/i.test(q)
      ) {
        writeQueryCount += 1;
      }
      if (q.startsWith('SELECT user_id FROM sessions')) {
        const uid = sessions.get(String(params[0]));
        return { rows: uid ? [{ user_id: uid }] : [] };
      }
      if (q.includes('FROM profiles p JOIN users u ON u.id = p.user_id')) {
        const uid = String(params[0]);
        if (uid !== adminId && uid !== staffId) return { rows: [] };
        return {
          rows: [{
            user_id: uid,
            email: uid === adminId ? 'admin@lismun.org' : 'staff@lismun.org',
            full_name: uid === adminId ? 'Admin User' : 'Staff User',
            role: uid === adminId ? 'admin' : 'staff',
            department_id: null,
            department_slug: uid === adminId ? null : 'volunteers',
            department_name: null,
            title: uid === adminId ? 'Admin' : 'Staff',
            division: null,
            gender: null,
            phone: null,
            is_active: true,
            eb_rank: null,
            eb_permissions: {},
            permissions: {},
            reporting_head_id: null,
            banned_until: null,
            created_at: new Date().toISOString(),
            updated_at: new Date().toISOString(),
          }],
        };
      }
      if (q.startsWith('SELECT id, slug, name, description, is_sectioned')) {
        return { rows: [] };
      }
      if (q.includes("FROM applications WHERE status IN ('accepted', 'rejected')")) {
        return { rows: appRows.filter((r) => r.status === 'accepted' || r.status === 'rejected') };
      }
      return { rows: [] };
    },
    async connect() {
      return { query: (sql: string, params?: unknown[]) => mockPool.query(sql, params), release: () => {} };
    },
  };

  const prevDbUrl = process.env.DATABASE_URL;
  const prevResendKey = process.env.RESEND_API_KEY;
  const prevEmailFrom = process.env.EMAIL_FROM;

  process.env.DATABASE_URL = 'postgres://mock-for-unit-test';
  delete process.env.RESEND_API_KEY;
  delete process.env.EMAIL_FROM;
  setPoolForTests(mockPool as unknown as import('pg').Pool);

  const server = http.createServer((req, res) => {
    void vercelHandler(req, res);
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));

  try {
    const addr = server.address();
    assert.ok(addr && typeof addr === 'object');
    const baseUrl = `http://127.0.0.1:${addr.port}`;

    // 1. Staff blocked (403) & unauth blocked (401)
    assert.equal((await fetch(`${baseUrl}/api/emails/decision-batches`)).status, 401);
    assert.equal(
      (await fetch(`${baseUrl}/api/emails/decision-batches`, {
        headers: { Authorization: `Bearer ${staffToken}` },
      })).status,
      403
    );

    // 2. Admin works with ZERO Resend env vars configured
    const res = await fetch(`${baseUrl}/api/emails/decision-batches`, {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    assert.equal(res.status, 200);
    const json = (await res.json()) as {
      accepted: { recipientCount: number; duplicateEmailCount: number; invalidEmailCount: number; defaultSubject: string; recipients: Array<{ email: string }> };
      rejected: { recipientCount: number; defaultSubject: string; recipients: Array<{ email: string }> };
    };

    assert.equal(json.accepted.recipientCount, 2);
    assert.equal(json.accepted.duplicateEmailCount, 1);
    assert.equal(json.accepted.invalidEmailCount, 1);
    assert.equal(json.accepted.defaultSubject, 'LIS MUN — Application Acceptance');
    assert.deepEqual(
      json.accepted.recipients.map((r) => r.email),
      ['nora@example.com', 'tariq@example.com']
    );

    assert.equal(json.rejected.recipientCount, 1);
    assert.equal(json.rejected.defaultSubject, 'LIS MUN — Application Update');
    assert.deepEqual(json.rejected.recipients.map((r) => r.email), ['reem@example.com']);

    // Zero writes/mutations triggered
    assert.equal(writeQueryCount, 0);

    // 3. Frontend UI verification: zero Resend references, both buttons present, Delegate Handbook shortcuts present
    const emailsViewSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/portals/EmailsDashboardView.tsx'), 'utf8');
    assert.equal(/resend/i.test(emailsViewSrc), false);
    assert.equal(emailsViewSrc.includes('Send All Acceptances'), true);
    assert.equal(emailsViewSrc.includes('Send All Rejections'), true);
    assert.equal(emailsViewSrc.includes('/api/emails/decision-batches'), true);

    const navbarSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/components/Navbar.tsx'), 'utf8');
    const heroSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/components/HeroSection.tsx'), 'utf8');
    const navDataSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/data/conferenceData.ts'), 'utf8');
    assert.equal(navDataSrc.includes("label: 'Delegate Handbook'"), true);
    assert.equal(navbarSrc.includes("navigate('/learn')"), true);
    assert.equal(heroSrc.includes('Delegate Handbook'), true);
    assert.equal(heroSrc.includes('Everything you need to prepare for LISMUN.'), true);
    assert.equal(heroSrc.includes("navigate('/learn')"), true);
  } finally {
    await new Promise<void>((resolve, reject) => server.close((err) => (err ? reject(err) : resolve())));
    setPoolForTests(null);
    resetMigrationCacheForTests();
    if (prevDbUrl === undefined) delete process.env.DATABASE_URL;
    else process.env.DATABASE_URL = prevDbUrl;
    if (prevResendKey !== undefined) process.env.RESEND_API_KEY = prevResendKey;
    if (prevEmailFrom !== undefined) process.env.EMAIL_FROM = prevEmailFrom;
  }
});

test('Volunteers Q11-Q14 intake isolates Q14 in application_medical, enforces trimmed validation, supports legacy apps, and restricts medical reads to admins', async () => {
  const { setPoolForTests } = await import('./db/pool.ts');
  const { resetMigrationCacheForTests } = await import('./db/migrate.ts');
  const { default: vercelHandler } = await import('../../api/index.ts');
  const { hashOpaqueToken } = await import('./services/crypto.ts');
  const {
    formatMedicalDisclosureSummary,
    isNewVolunteerApplication,
  } = await import('../shared/intake.ts');

  // Verify migration 007 contains additive RLS policies
  const rlsSql = fs.readFileSync(
    path.resolve(process.cwd(), 'src/server/db/migrations/007_volunteer_medical_rls.sql'),
    'utf8'
  );
  assert.equal(rlsSql.includes('ENABLE ROW LEVEL SECURITY'), true);
  assert.equal(rlsSql.includes("lower(a.application_type) <> 'volunteers'"), true);

  const tokens = {
    admin: 'tok-vol-admin',
    volHead: 'tok-vol-head',
    hrHead: 'tok-vol-hr',
  };
  const profiles = new Map<string, Record<string, unknown>>([
    [
      'u-admin',
      { user_id: 'u-admin', email: 'admin@lismun.org', full_name: 'Admin', role: 'admin', department_slug: null, gender: null, division: null, title: 'Admin', is_active: true, must_change_password: false, eb_rank: 'none', permissions: {}, eb_permissions: {} },
    ],
    [
      'u-vol-head',
      { user_id: 'u-vol-head', email: 'volhead@lismun.org', full_name: 'Vol Head', role: 'department_head', department_slug: 'volunteers', gender: 'female', division: 'girls', title: 'Volunteers Head', is_active: true, must_change_password: false, eb_rank: 'head', permissions: {}, eb_permissions: {} },
    ],
    [
      'u-hr-head',
      { user_id: 'u-hr-head', email: 'hrhead@lismun.org', full_name: 'HR Head', role: 'department_head', department_slug: 'hr', gender: null, division: null, title: 'HR Head', is_active: true, must_change_password: false, eb_rank: 'head', permissions: {}, eb_permissions: {} },
    ],
  ]);
  const sessions = new Map<string, string>([
    [hashOpaqueToken(tokens.admin), 'u-admin'],
    [hashOpaqueToken(tokens.volHead), 'u-vol-head'],
    [hashOpaqueToken(tokens.hrHead), 'u-hr-head'],
  ]);

  const appsDb: Array<Record<string, unknown>> = [
    {
      id: 'app-vol-legacy',
      application_code: 'LM-OLDVOL',
      application_type: 'volunteers',
      department_id: 'd-vol',
      department_slug: 'volunteers',
      applicant_name: 'Legacy Volunteer',
      email: 'legacy@example.com',
      gender: 'female',
      status: 'pending',
      answers: {
        volunteer_why_lismun: 'Old reason answer',
        volunteer_conflict_disrespect: 'Old conflict answer',
        volunteer_medical_emergency: 'Old emergency answer',
      },
      medical_has_conditions: false,
      medical_details: '',
      created_at: new Date().toISOString(),
    },
  ];
  const medicalInserts: Array<{ application_id: string; has: boolean; details: string }> = [];
  let setConfigCalls = 0;

  const mockPool = {
    async query(sql: string, params: unknown[] = []) {
      const q = sql.replace(/\s+/g, ' ').trim();
      if (q.startsWith('BEGIN') || q.startsWith('COMMIT') || q.startsWith('ROLLBACK')) {
        return { rows: [] };
      }
      if (q.startsWith('SELECT set_config(')) {
        setConfigCalls += 1;
        return { rows: [] };
      }
      if (q.startsWith('SELECT user_id FROM sessions')) {
        const uid = sessions.get(String(params[0]));
        return { rows: uid ? [{ user_id: uid }] : [] };
      }
      if (q.includes('FROM profiles p JOIN users u ON u.id = p.user_id')) {
        const p = profiles.get(String(params[0]));
        return { rows: p ? [p] : [] };
      }
      if (q.startsWith('SELECT id, slug, name, description, is_sectioned')) {
        return {
          rows: [
            { id: 'd-vol', slug: 'volunteers', name: 'Volunteers', description: '', is_sectioned: true, has_public_intake: true, registration_open: true, updated_at: new Date().toISOString() },
            { id: 'd-hr', slug: 'hr', name: 'Human Resources', description: '', is_sectioned: false, has_public_intake: false, registration_open: true, updated_at: new Date().toISOString() },
          ],
        };
      }
      if (q.startsWith('SELECT COUNT(*)::text AS cnt FROM rate_limit_events')) {
        return { rows: [{ cnt: '0' }] };
      }
      if (q.startsWith('SELECT id, registration_open FROM departments WHERE slug = $1')) {
        return { rows: [{ id: 'd-vol', registration_open: true }] };
      }
      if (q.startsWith('SELECT value FROM settings WHERE key = $1')) {
        return { rows: [{ value: true }] };
      }
      if (q.startsWith('SELECT id FROM applications WHERE lower(application_type) = $1')) {
        return { rows: [] };
      }
      if (q.startsWith('INSERT INTO applications (')) {
        const id = `app-vol-${appsDb.length + 1}`;
        const row: Record<string, unknown> = {
          id,
          application_code: String(params[0]),
          application_type: String(params[1]),
          department_id: String(params[2]),
          department_slug: String(params[3]),
          applicant_name: String(params[4]),
          email: String(params[5]),
          gender: String(params[9]),
          answers: JSON.parse(String(params[17])),
          status: 'pending',
          created_at: new Date().toISOString(),
        };
        appsDb.push(row);
        return { rows: [row] };
      }
      if (q.startsWith('INSERT INTO application_medical')) {
        const rec = {
          application_id: String(params[0]),
          has: Boolean(params[1]),
          details: String(params[2]),
        };
        medicalInserts.push(rec);
        const app = appsDb.find((a) => a.id === rec.application_id);
        if (app) {
          app.medical_has_conditions = rec.has;
          app.medical_details = rec.details;
        }
        return { rows: [] };
      }
      if (q.includes('FROM applications a')) {
        const includesJoin = q.includes('LEFT JOIN application_medical m');
        return {
          rows: appsDb.map((a) => {
            if (includesJoin) return { ...a };
            const { medical_has_conditions: _f, medical_details: _d, ...noMed } = a;
            return noMed;
          }),
        };
      }
      return { rows: [] };
    },
    async connect() {
      return {
        query: (sql: string, params?: unknown[]) => mockPool.query(sql, params),
        release: () => {},
      };
    },
  };

  const prevDbUrl = process.env.DATABASE_URL;
  process.env.DATABASE_URL = 'postgres://mock-for-unit-test';
  setPoolForTests(mockPool as unknown as import('pg').Pool);

  const server = http.createServer((req, res) => {
    void vercelHandler(req, res);
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));

  try {
    const addr = server.address();
    assert.ok(addr && typeof addr === 'object');
    const baseUrl = `http://127.0.0.1:${addr.port}`;

    const basePayload = {
      intake_version: 2,
      track: 'volunteers',
      gender: 'female',
      applicant_name: 'Noura Al-Qahtani',
      email: 'noura.vol@example.com',
      phone: '+966501234567',
      phone_country: 'SA',
      emergency_phone: '+966509876543',
      emergency_phone_country: 'SA',
      emergency_contact_relationship: 'Parent / Guardian',
      institution: 'Leadership International School',
      grade_or_year: '11th Grade',
      birth_date: '2009-05-14',
      experience: 'Floor runner at school MUN.',
      privacy_policy_accepted: true,
      terms_accepted: true,
    };

    // 1. Empty submit rejected
    const emptyRes = await fetch(`${baseUrl}/api/public/applications/team`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...basePayload, answers: {} }),
    });
    assert.equal(emptyRes.status, 400);
    const emptyJson = (await emptyRes.json()) as { errors: Record<string, string> };
    assert.ok(emptyJson.errors.volunteer_qualifications);
    assert.ok(emptyJson.errors.volunteer_pressure_handling);
    assert.ok(emptyJson.errors.volunteer_active_argument);
    assert.ok(emptyJson.errors.volunteer_medical_info);

    // 2. Whitespace-only submit rejected
    const spaceRes = await fetch(`${baseUrl}/api/public/applications/team`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ...basePayload,
        answers: {
          volunteer_qualifications: '   ',
          volunteer_pressure_handling: '\t\n',
          volunteer_active_argument: '  ',
          volunteer_medical_info: '   ',
        },
      }),
    });
    assert.equal(spaceRes.status, 400);

    // 3. Complete submit with sensitive Q14 stores Q14 ONLY in application_medical
    const medRes = await fetch(`${baseUrl}/api/public/applications/team`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ...basePayload,
        answers: {
          volunteer_qualifications: '  Organized and calm  ',
          volunteer_pressure_handling: '  Deep breaths and checklists  ',
          volunteer_active_argument: '  Listen calmly and escalate  ',
          volunteer_medical_info: '  Asthma inhaler required  ',
        },
      }),
    });
    assert.equal(medRes.status, 201);
    const insertedMedApp = appsDb.find((a) => a.email === 'noura.vol@example.com');
    assert.ok(insertedMedApp);
    const insertedAnswers = insertedMedApp.answers as Record<string, string>;
    assert.equal(insertedAnswers.volunteer_qualifications, 'Organized and calm');
    assert.equal(insertedAnswers.volunteer_pressure_handling, 'Deep breaths and checklists');
    assert.equal(insertedAnswers.volunteer_active_argument, 'Listen calmly and escalate');
    assert.equal(insertedAnswers.volunteer_questions_version, '2');
    assert.equal('volunteer_medical_info' in insertedAnswers, false);
    assert.equal(medicalInserts[0].has, true);
    assert.equal(medicalInserts[0].details, 'Asthma inhaler required');

    // 4. Complete submit with "None" for Q14 avoids false medical flag
    const noneRes = await fetch(`${baseUrl}/api/public/applications/team`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ...basePayload,
        email: 'sara.vol@example.com',
        answers: {
          volunteer_qualifications: 'Helpful and punctual',
          volunteer_pressure_handling: 'Stay focused',
          volunteer_active_argument: 'De-escalate calmly',
          volunteer_medical_info: 'None',
        },
      }),
    });
    assert.equal(noneRes.status, 201);
    assert.equal(medicalInserts[1].has, false);
    assert.equal(medicalInserts[1].details, 'None');
    const noneSummary = formatMedicalDisclosureSummary({
      medical_has_conditions: false,
      medical_details: 'None',
      answers: {},
    });
    assert.equal(noneSummary.hasConditions, false);
    assert.equal(noneSummary.displayText, 'None');

    // 5. Admin sees all 4 answers on new apps and original 3 answers on legacy app (no blanks mixed)
    const adminRes = await fetch(`${baseUrl}/api/applications`, {
      headers: { Authorization: `Bearer ${tokens.admin}` },
    });
    assert.equal(adminRes.status, 200);
    const adminBody = (await adminRes.json()) as {
      applications: Array<{
        application_type: string;
        email: string;
        answers: Record<string, string>;
        medical_has_conditions?: boolean;
        medical_details?: string;
      }>;
    };
    const adminNew = adminBody.applications.find((a) => a.email === 'noura.vol@example.com');
    const adminOld = adminBody.applications.find((a) => a.email === 'legacy@example.com');
    assert.ok(adminNew && adminOld);
    assert.equal(isNewVolunteerApplication(adminNew as never), true);
    assert.equal(isNewVolunteerApplication(adminOld as never), false);
    assert.equal(adminNew.medical_details, 'Asthma inhaler required');
    assert.deepEqual(
      formatApplicationAnswersForReview(adminNew as never, { includeMedical: false }).map((x) => x.id),
      ['volunteer_qualifications', 'volunteer_pressure_handling', 'volunteer_active_argument']
    );
    assert.deepEqual(
      formatApplicationAnswersForReview(adminOld as never, { includeMedical: true }).map((x) => x.id),
      ['volunteer_why_lismun', 'volunteer_conflict_disrespect', 'volunteer_medical_emergency']
    );

    // 6. Volunteer Head & HR CANNOT read Volunteer medical data
    for (const token of [tokens.volHead, tokens.hrHead]) {
      const res = await fetch(`${baseUrl}/api/applications${token === tokens.hrHead ? '?scope=hr_roster' : ''}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      assert.equal(res.status, 200);
      const body = (await res.json()) as { applications: Array<Record<string, unknown>> };
      for (const row of body.applications) {
        assert.equal('medical_has_conditions' in row, false);
        assert.equal('medical_details' in row, false);
        assert.equal('volunteer_medical_info' in (row.answers as Record<string, unknown>), false);
      }
    }

    assert.ok(setConfigCalls >= 3);
  } finally {
    await new Promise<void>((resolve, reject) => server.close((err) => (err ? reject(err) : resolve())));
    setPoolForTests(null);
    resetMigrationCacheForTests();
    if (prevDbUrl === undefined) delete process.env.DATABASE_URL;
    else process.env.DATABASE_URL = prevDbUrl;
  }
});

test('shareable direct tracks (security, press, volunteers) enforce open/closed states, reopen cleanly, and resolve track SEO', async () => {
  const { resolveRouteSeo } = await import('../shared/seo.ts');
  const { setPoolForTests } = await import('./db/pool.ts');
  const { resetMigrationCacheForTests } = await import('./db/migrate.ts');
  const { default: vercelHandler } = await import('../../api/index.ts');

  // 1. SEO metadata for all three direct links (including trailing slash normalization)
  for (const [path, label] of [
    ['/apply/security', 'Security'],
    ['/apply/security/', 'Security'],
    ['/apply/press', 'Press'],
    ['/apply/press/', 'Press'],
    ['/apply/volunteers', 'Volunteers'],
    ['/apply/volunteers/', 'Volunteers'],
  ] as const) {
    const seo = resolveRouteSeo(path);
    const cleanPath = path.replace(/\/+$/, '');
    assert.equal(seo.indexable, true);
    assert.equal(seo.canonicalUrl, `https://lismun.vercel.app${cleanPath}`);
    assert.match(seo.title, new RegExp(label));
  }

  // 2. Mock DB for open -> closed -> reopened lifecycle across all three tracks
  const deptOpen: Record<string, boolean> = {
    security: true,
    media_press: true,
    volunteers: true,
  };
  const settingOpen: Record<string, boolean> = {
    team_security_open: true,
    team_press_open: true,
    team_volunteers_open: true,
  };
  const savedApps: Array<{ application_type: string; department_slug: string; email: string }> = [];

  const mockPool = {
    async query(sql: string, params: unknown[] = []) {
      const q = sql.replace(/\s+/g, ' ').trim();
      if (q.startsWith('CREATE ') || q.startsWith('ALTER ') || q.startsWith('DROP ') || q.startsWith('BEGIN') || q.startsWith('COMMIT') || q.startsWith('ROLLBACK')) {
        return { rows: [] };
      }
      if (q.startsWith('INSERT INTO schema_migrations') || q.startsWith('INSERT INTO departments') || q.startsWith('INSERT INTO email_templates') || q.startsWith('INSERT INTO settings') || q.startsWith('INSERT INTO rate_limit_events')) {
        return { rows: [] };
      }
      if (q.startsWith('SELECT COUNT(*)::text AS cnt FROM rate_limit_events')) {
        return { rows: [{ cnt: '0' }] };
      }
      if (q.startsWith('SELECT registration_open FROM departments WHERE slug = $1')) {
        const slug = String(params[0]);
        return { rows: [{ registration_open: deptOpen[slug] ?? false }] };
      }
      if (q.startsWith('SELECT id, registration_open FROM departments WHERE slug = $1')) {
        const slug = String(params[0]);
        return { rows: [{ id: `d-${slug}`, registration_open: deptOpen[slug] ?? false }] };
      }
      if (q.startsWith('SELECT value FROM settings WHERE key = $1')) {
        const key = String(params[0]);
        return { rows: [{ value: settingOpen[key] ?? true }] };
      }
      if (q.startsWith('SELECT id FROM applications WHERE lower(application_type) = $1')) {
        return { rows: [] };
      }
      if (q.startsWith('INSERT INTO applications (')) {
        const row = {
          id: `app-${savedApps.length + 1}`,
          application_code: String(params[0]),
          application_type: String(params[1]),
          department_slug: String(params[3]),
          email: String(params[5]),
          status: 'pending',
          created_at: new Date().toISOString(),
        };
        savedApps.push(row);
        return { rows: [row] };
      }
      return { rows: [] };
    },
    async connect() {
      return {
        query: (sql: string, params?: unknown[]) => mockPool.query(sql, params),
        release: () => {},
      };
    },
  };

  const prevDbUrl = process.env.DATABASE_URL;
  process.env.DATABASE_URL = 'postgres://mock-for-unit-test';
  setPoolForTests(mockPool as unknown as import('pg').Pool);

  const server = http.createServer((req, res) => {
    void vercelHandler(req, res);
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));

  try {
    const addr = server.address();
    assert.ok(addr && typeof addr === 'object');
    const baseUrl = `http://127.0.0.1:${addr.port}`;

    const payloads = {
      security: {
        intake_version: 2,
        track: 'security',
        gender: 'male',
        applicant_name: 'Omar Al-Harbi',
        email: 'omar.sec@example.com',
        phone: '+966501112233',
        phone_country: 'SA',
        emergency_phone: '+966509998877',
        emergency_phone_country: 'SA',
        emergency_contact_relationship: 'Parent / Guardian',
        institution: 'Leadership International School',
        grade_or_year: '11th Grade',
        birth_date: '2009-03-10',
        experience: 'School event usher.',
        privacy_policy_accepted: true,
        terms_accepted: true,
        answers: {
          security_why_team: 'I want to help keep every committee room safe and organized for all delegates.',
          security_high_pressure: 'I stay calm, speak clearly, and escalate to the section head when needed.',
          security_unsafe_report: 'I document the situation carefully and report immediately to Security leadership.',
        },
      },
      press: {
        intake_version: 2,
        track: 'press',
        gender: 'female',
        applicant_name: 'Lina Mansour',
        email: 'lina.press@example.com',
        phone: '+966502223344',
        phone_country: 'SA',
        emergency_phone: '+966508887766',
        emergency_phone_country: 'SA',
        emergency_contact_relationship: 'Parent / Guardian',
        institution: 'Leadership International School',
        grade_or_year: '12th Grade',
        birth_date: '2008-08-22',
        experience: 'School newspaper editor.',
        privacy_policy_accepted: true,
        terms_accepted: true,
        answers: {
          press_why_join:
            'I am eager to cover committee debates accurately, interview delegates thoughtfully, and produce timely conference articles that capture every important diplomatic development.',
          press_editorial_experience: 'Two years editing our school publication.',
          press_fact_checking: 'Verify quotes with two sources and cross-check dates.',
          press_availability: 'Available all conference days and orientation.',
        },
      },
      volunteers: {
        intake_version: 2,
        track: 'volunteers',
        gender: 'female',
        applicant_name: 'Sara Al-Salem',
        email: 'sara.vol@example.com',
        phone: '+966503334455',
        phone_country: 'SA',
        emergency_phone: '+966507776655',
        emergency_phone_country: 'SA',
        emergency_contact_relationship: 'Parent / Guardian',
        institution: 'Leadership International School',
        grade_or_year: '10th Grade',
        birth_date: '2010-01-15',
        experience: 'Student council volunteer.',
        privacy_policy_accepted: true,
        terms_accepted: true,
        answers: {
          volunteer_qualifications: 'Reliable, observant, and supportive under tight schedules.',
          volunteer_pressure_handling: 'Take a breath, prioritize urgent runner requests, and stay polite.',
          volunteer_active_argument: 'Remain neutral, de-escalate calmly, and alert the chair or head.',
          volunteer_medical_info: 'None',
        },
      },
    } as const;

    const expectedDept: Record<string, string> = {
      security: 'security',
      press: 'media_press',
      volunteers: 'volunteers',
    };

    for (const track of ['security', 'press', 'volunteers'] as const) {
      // Closed via settings switch -> both init-upload and submit return 403
      settingOpen[`team_${track}_open`] = false;
      const closedUpload = await fetch(`${baseUrl}/api/public/files/init-upload`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          application_type: track,
          file_name: 'cert.pdf',
          mime_type: 'application/pdf',
          size_bytes: 1024,
        }),
      });
      assert.equal(closedUpload.status, 403);

      const closedSubmit = await fetch(`${baseUrl}/api/public/applications/team`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payloads[track]),
      });
      assert.equal(closedSubmit.status, 403);

      // Reopen settings switch but close department -> still 403
      settingOpen[`team_${track}_open`] = true;
      deptOpen[expectedDept[track]] = false;
      const closedDeptSubmit = await fetch(`${baseUrl}/api/public/applications/team`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payloads[track]),
      });
      assert.equal(closedDeptSubmit.status, 403);

      // Reopen department -> submission succeeds and saves correct track + department
      deptOpen[expectedDept[track]] = true;
      const openSubmit = await fetch(`${baseUrl}/api/public/applications/team`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payloads[track]),
      });
      assert.equal(openSubmit.status, 201);
      const saved = savedApps.find((a) => a.email === payloads[track].email);
      assert.ok(saved);
      assert.equal(saved.application_type, track);
      assert.equal(saved.department_slug, expectedDept[track]);
    }
  } finally {
    await new Promise<void>((resolve, reject) => server.close((err) => (err ? reject(err) : resolve())));
    setPoolForTests(null);
    resetMigrationCacheForTests();
    if (prevDbUrl === undefined) delete process.env.DATABASE_URL;
    else process.env.DATABASE_URL = prevDbUrl;
  }
});
