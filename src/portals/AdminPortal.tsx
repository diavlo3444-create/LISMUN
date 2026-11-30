<h3 className="font-display text-2xl font-medium text-[#D5BD8B]">All Team Accounts</h3>
                    <p className="text-sm text-[#b8c8dc]/70">Includes Executive Board, Department Heads, Admins, and Staff. Completion is recorded from now on when a member finishes the shared setup flow. Accounts completed before tracking was added cannot be identified retroactively and will show Not recorded.</p>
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
                      }).map((account) => (
                        <tr key={account.user_id} className="border-t border-[#263D59]/70 text-[#dce7f5]">
                          <td className="p-3">{account.full_name || '—'}</td>
                          <td className="p-3">{account.email || '—'}</td>
                          <td className="p-3 capitalize">{String(account.role || '—').replace(/_/g, ' ')}</td>
                          <td className="p-3 capitalize">{String(account.department_slug || '—').replace(/_/g, ' ')}</td>
                          <td className="p-3 capitalize">{account.title || '—'}</td>
                          <td className="p-3"><span className={account.setup_completed_at ? 'text-emerald-300' : 'text-amber-200'}>{account.setup_completed_at ? `Completed · ${new Date(account.setup_completed_at).toLocaleDateString()}` : 'Not recorded'}</span></td>
                          <td className="p-3"><span className={account.is_active ? 'text-emerald-300' : 'text-amber-200'}>{account.is_active ? 'Active' : 'Inactive'}</span></td>
                        </tr>
                      ))}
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
                      placeholder="Initial Password (leave empty to generate 7-day /head-setup link)"
                      value={newAccPassword}
                      onChange={(e) => setNewAccPassword(e.target.value)}
                      className="portal-input"
                    />

                    <details className="portal-surface-subtle p-3.5">
                      <summary className="cursor-pointer font-mono text-[11px] tracking-[0.14em] text-[#D5BD8B] uppercase">
                        Custom Permission Overrides ({ALL_PERMISSION_KEYS.length} Keys)
                      </summary>
                      <div className="mt-3 grid max-h-48 gap-2 overflow-y-auto pt-2 sm:grid-cols-3 lg:grid-cols-4">
                        {ALL_PERMISSION_KEYS.map((pk) => (
                          <label key={pk} className="flex items-center gap-2 font-mono text-[10px] text-[#E8E1D2]/80">
                            <input
                              type="checkbox"
                              checked={Boolean(newAccPerms[pk])}
                              onChange={(e) =>
                                setNewAccPerms((p) => ({ ...p, [pk]: e.target.checked }))
                              }
                              className="h-3.5 w-3.5 accent-[#D5BD8B]"
                            />
                            <span className="truncate">{pk}</span>
                          </label>
                        ))}
                      </div>
                    </details>

                    <button type="submit" className="portal-btn-primary">
                      Create Account
                    </button>

                    {lastSetupLink && (
                      <div className="border border-[#16A34A]/50 bg-[#05130D] p-3 font-mono text-xs break-all text-[#86EFAC]">
                        Setup Link Generated: {lastSetupLink}
                      </div>
                    )}
                  </form>

                  <section className="portal-surface space-y-4 p-5">
  <div className="flex flex-wrap items-start justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      const registeredEb = accounts.filter((account) =>
                        account.role === 'executive_board' && Boolean(account.setup_completed_at)
                      );
                      const csvCell = (value: unknown) => '"' + String(value ?? '').replace(/"/g, '""') + '"';
                      const rows = [
                        ['Full Name', 'Email', 'Department', 'EB Rank', 'Account Signup Date'],
                        ...registeredEb.map((account) => [
                          account.full_name,
                          account.email,
                          account.department_slug,
                          account.eb_rank || account.title,
                          account.setup_completed_at ? new Date(account.setup_completed_at).toISOString() : '',
                        ]),
                      ];
                      const csv = rows.map((row) => row.map(csvCell).join(',')).join('\\r\\n');
                      const blob = new Blob(['\\uFEFF', csv], { type: 'text/csv;charset=utf-8' });
                      const url = URL.createObjectURL(blob);
                      const link = document.createElement('a');
                      link.href = url;
                      link.download = 'lismun-registered-eb-members.csv';
                      document.body.appendChild(link);
                      link.click();
                      link.remove();
                      URL.revokeObjectURL(url);
                      addToast(`Downloaded ${registeredEb.length} completed EB signups.`, 'success');
                    }}
                    className="portal-btn-primary"
                  >
                    <Download className="h-3.5 w-3.5" /> Download Registered EB Members
                  </button>
                </div>
                                  <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <p className="font-mono text-[10px] tracking-[0.18em] text-[#83b5ed] uppercase">Super Admin Only</p>
                        <h3 className="mt-1 font-display text-2xl font-medium text-[#edf3fb]">Bulk Account Import</h3>
                        <p className="mt-1 max-w-2xl text-sm text-[#b8c8dc]/75">
                          Paste a CSV roster or upload a .csv file. Preview and validate the rows before creating accounts.
                          Each new account receives its own secure, single-use setup link.
                        </p>
                      </div>
                      <a
                        href="data:text/csv;charset=utf-8,email%2Cfull_name%2Crole%2Cdepartment_slug%2Cgender%2Ctitle%2Ceb_rank%0Aname%40example.com%2CFull%20Name%2Cdepartment_head%2Cvolunteers%2Cmale%2CHead%2C"
                        download="lismun-account-import-template.csv"
                        className="portal-btn-secondary"
                      >
                        <Download className="h-3.5 w-3.5" /> Download CSV Template
                      </a>
                    </div>
                    <input
                      type="file"
                      accept=".csv,text/csv"
                      className="portal-input"
                      onChange={async (event) => {
                        const file = event.target.files?.[0];
                        if (!file) return;
                        const content = await file.text();
                        setBulkRosterText(content);
                        setBulkRosterRows(parseBulkRosterCsv(content));
                        setBulkImportResults([]);
                      }}
                    />
                    <textarea
                      rows={7}
                      value={bulkRosterText}
                      onChange={(event) => {
                        setBulkRosterText(event.target.value);
                        setBulkRosterRows(parseBulkRosterCsv(event.target.value));
                        setBulkImportResults([]);
                      }}
                      placeholder={'email,full_name,role,department_slug,gender,title,eb_rank\\nmember@example.com,Full Name,department_head,volunteers,male,Head,'}
                      className="portal-textarea font-mono text-xs"
                    />
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <p className="font-mono text-xs text-[#b8c8dc]/70">{bulkRosterRows.length} rows detected · maximum 100 per import</p>
                      <button
                        type="button"
                        onClick={() => setBulkRosterRows(parseBulkRosterCsv(bulkRosterText))}
                        className="portal-btn-secondary"
                      >
                        Preview Import
                      </button>
                    </div>
                    {bulkRosterRows.length > 0 && (
                      <div className="max-h-64 overflow-auto border border-[#263D59]">
                        <table className="w-full text-left text-xs">
                          <thead className="sticky top-0 bg-[#0b1b30] text-[#9fc5ee]">
                            <tr><th className="p-2">Name</th><th className="p-2">Email</th><th className="p-2">Role</th><th className="p-2">Department</th></tr>
                          </thead>
                          <tbody>
                            {bulkRosterRows.map((item, index) => (
                              <tr key={index} className="border-t border-[#263D59]/70 text-[#dce7f5]">
                                <td className="p-2">{item.full_name || '—'}</td>
                                <td className="p-2">{item.email || '—'}</td>
                                <td className="p-2">{item.role}</td>
                                <td className="p-2">{item.department_slug || '—'}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                    <button
                      type="button"
                      disabled={bulkImporting || !bulkRosterRows.length || bulkRosterRows.length > 100}
                      onClick={async () => {
                        setBulkImporting(true);
                        setBulkImportResults([]);
                        try {
                          const response = await apiRequest<{
                            summary: { created: number; skipped: number; failed: number };
                            results: typeof bulkImportResults;
                          }>('/api/super-admin/bulk', {
                            method: 'POST',
                            body: { rows: bulkRosterRows },
                          });
                          setBulkImportResults(response.results || []);
                          addToast(
                            'Bulk import complete: ' + response.summary.created + ' created, ' +
                            response.summary.skipped + ' skipped, ' + response.summary.failed + ' failed.',
                            response.summary.failed ? 'error' : 'success'
                          );
                          await loadAll();
                        } catch (err) {
                          addToast(err instanceof Error ? err.message : 'Bulk import failed.', 'error');
                        } finally {
                          setBulkImporting(false);
                        }
                      }}
                      className="portal-btn-primary disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      {bulkImporting ? 'Creating Accounts…' : 'Create Accounts from Preview'}
                    </button>
                    {bulkImportResults.length > 0 && (
                      <div className="space-y-3 border-t border-[#263D59] pt-4">
                        <div className="flex flex-wrap items-center gap-4 font-mono text-xs text-[#c8d8eb]">
                          <span>Created: {bulkImportResults.filter((item) => item.status === 'created').length}</span>
                          <span>Skipped: {bulkImportResults.filter((item) => item.status === 'skipped').length}</span>
                          <span>Failed: {bulkImportResults.filter((item) => item.status === 'failed').length}</span>
                        </div>
                        <div className="max-h-64 space-y-2 overflow-auto">
                          {bulkImportResults.map((item) => (
                            <div key={item.row} className="border border-[#263D59] p-3 text-xs">
                              <div className="flex flex-wrap justify-between gap-2">
                                <span className="text-[#edf3fb]">{item.full_name} · {item.email}</span>
                                <span className={item.status === 'created' ? 'text-emerald-300' : item.status === 'failed' ? 'text-rose-300' : 'text-amber-200'}>{item.status}</span>
                              </div>
                              {item.reason && <p className="mt-1 text-[#b8c8dc]/70">{item.reason}</p>}
                              {item.setupLink && (
                                <div className="mt-2 break-all text-[#9fc5ee]">
                                  {window.location.origin}{item.setupLink}
                                  <button
                                    type="button"
                                    className="ml-2 underline"
                                    onClick={() => void navigator.clipboard.writeText(window.location.origin + item.setupLink)}
                                  >Copy setup link</button>
                                </div>
                              )}
                            </div>
                          ))}
                        </div>
                        <button
                          type="button"
                          className="portal-btn-secondary"
                          onClick={() => {
                            const rows = [
                              ['row', 'name', 'email', 'status', 'setup_link', 'reason'],
                              ...bulkImportResults.map((item) => [
                                String(item.row), item.full_name, item.email, item.status,
                                item.setupLink ? window.location.origin + item.setupLink : '', item.reason || '',
                              ]),
                            ];
                            const csv = rows.map((values) => values.map((value) => '"' + value.replace(/"/g, '""') + '"').join(',')).join('\\n');
                            const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
                            const link = document.createElement('a');
                            link.href = url; link.download = 'lismun-bulk-import-results.csv'; link.click();
                            URL.revokeObjectURL(url);
                          }}
                        >
                          <Download className="h-3.5 w-3.5" /> Export Results
                        </button>
                      </div>
                    )}
                  </section>

                  {/* EB Allowlist & Invite Links */}
                  <div className="grid gap-5 lg:grid-cols-2">
                    <form
                      onSubmit={async (e) => {
                        e.preventDefault();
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
                        addToast('EB allowlist entry saved (/eb-signup).', 'success');
                        await loadAll();
                      }}
                      className="portal-surface space-y-3 p-5"
                    >
                      <h3 className="font-display text-2xl font-medium text-[#D5BD8B]">
                        EB Signup Allowlist ({ebAllowlist.length})
                      </h3>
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
                            <option key={`al-${d.slug}`} value={d.slug}>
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
                          <option value="designer">Designer</option>
                          <option value="marketing">Marketing</option>
                          <option value="member">Member</option>
                        </select>
                      </div>
                      <button type="submit" className="portal-btn-primary">
                        Add to Allowlist
                      </button>
                    </form>

                    <div className="portal-surface space-y-3 p-5">
                      <h3 className="font-display text-2xl font-medium text-[#D5BD8B]">
                        EB Invite &amp; Reusable Link Generator
                      </h3>
                      <div className="grid gap-2.5 sm:grid-cols-3">
                        <input
                          type="email"
                          placeholder="EB Email (7-day lock)"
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
                            <option key={`ei-${d.slug}`} value={d.slug}>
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
                        <button
                          type="button"
                          onClick={async () => {
                            const r = await apiRequest<{ inviteUrl: string }>('/api/invites/eb/admin-create', {
                              method: 'POST',
                              body: {
                                mode: 'personal',
                                email: ebInvEmail,
                                department_slug: ebInvDept,
                                eb_role: ebInvRole,
                              },
                            });
                            setEbGeneratedUrl(`${window.location.origin}${r.inviteUrl}`);
                          }}
                          className="portal-btn-primary"
                        >
                          Issue 7-Day Invite
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            const r = await apiRequest<{ signupUrl: string }>('/api/invites/eb/admin-create', {
                              method: 'POST',
                              body: { mode: 'reusable_link' },
                            });
                            setEbGeneratedUrl(`${window.location.origin}${r.signupUrl}`);
                          }}
                          className="portal-btn-secondary"
                        >
                          Generate Reusable #token Link
                        </button>
                      </div>
                      {ebGeneratedUrl && (
                        <p className="break-all border border-[#B89A62]/45 bg-[#030914] p-2.5 font-mono text-[11px] text-[#D5BD8B]">
                          {ebGeneratedUrl}
                        </p>
                      )}
                    </div>
                  </div>
                </>
              )}

              <AccountManagementPanel
                accounts={accounts}
                departments={departments}
                isSuperAdmin={isSuper}
                onReload={loadAll}
                onSetupLink={(url) => setLastSetupLink(url)}
              />

              {violations.length > 0 && (
                <div className="border border-[#DC2626]/45 bg-[#12070B]/80">
                  <div className="border-b border-[#DC2626]/30 px-5 py-3">
                    <p className="font-mono text-[10px] tracking-[0.18em] text-[#FCA5A5] uppercase">
                      Security Portal Violation Audit ({violations.length})
                    </p>
                  </div>
                  <div className="max-h-48 divide-y divide-[#DC2626]/20 overflow-y-auto font-mono text-[11px] text-[#E8E1D2]/75">
                    {violations.map((v) => (
                      <div key={v.id} className="flex flex-wrap items-center justify-between gap-2 px-5 py-2.5">
                        <span>
                          {v.attempted_email} → {v.portal_attempted} ({v.reason})
                        </span>
                        <span className="tabular-nums text-[#E8E1D2]/45">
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
                kicker="Super IT Diagnostics"
                title="Super IT Test Mode Launcher"
                subtitle="Impersonate any Department Head with server-clamped privileges (department_head role only, Super Admin bypass disabled inside test session) and immutable audit logging."
              />

              <div className="portal-surface-editorial p-6">
                <p className="font-mono text-[10px] tracking-[0.2em] text-[#D5BD8B] uppercase">
                  Target Scoped Department Session
                </p>
                <div className="mt-4 grid gap-3 sm:grid-cols-3">
                  <select
                    value={testDept}
                    onChange={(e) => setTestDept(e.target.value)}
                    className="portal-select py-2.5 text-sm"
                  >
                    {CORE_DEPARTMENTS.map((d) => (
                      <option key={`tm-${d.slug}`} value={d.slug}>
                        {d.name}
                      </option>
                    ))}
                  </select>
                  {isSectionedDepartment(testDept) && (
                    <select
                      value={testSection}
                      onChange={(e) => setTestSection(e.target.value as GenderSection)}
                      className="portal-select py-2.5 text-sm"
                    >
                      <option value="male">Male Section</option>
                      <option value="female">Female Section</option>
                    </select>
                  )}
                  <button
                    type="button"
                    onClick={() =>
                      void launchAndEnterTestMode(
                        testDept,
                        isSectionedDepartment(testDept) ? testSection : null
                      ).catch((err) => {
                        addToast(
                          err instanceof Error ? err.message : 'Could not enter scoped preview.',
                          'error'
                        );
                      })
                    }
                    className="portal-btn-primary py-2.5"
                  >
                    Enter Scoped Head Portal
                  </button>
                </div>
              </div>

              <div className="portal-surface">
                <div className="border-b border-[#263D59]/55 px-5 py-3">
                  <p className="font-mono text-[10px] tracking-[0.18em] text-[#B89A62] uppercase">
                    Test Mode Audit Log ({testLogs.length})
                  </p>
                </div>
                {testLogs.length === 0 ? (
                  <p className="px-5 py-6 font-mono text-xs text-[#E8E1D2]/50">
                    No test mode sessions recorded yet.
                  </p>
                ) : (
                  <div className="divide-y divide-[#263D59]/45 font-mono text-xs text-[#E8E1D2]/80">
                    {testLogs.map((l) => (
                      <div key={l.id} className="flex flex-wrap items-center justify-between gap-2 px-5 py-3">
                        <span>
                          {l.actor_email} · {l.action} · {l.department_slug}{' '}
                          {l.section ? `(${l.section})` : ''}
                        </span>
                        <span className="tabular-nums text-[#E8E1D2]/45">
                          {new Date(l.created_at).toLocaleString()}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {activeTab === 'spoof_audit' && isSuper && (
            <div className="space-y-6">
              <PortalPageHeader
                kicker="Super Admin Governance Ledger"
                title="Decision Overrides & Stealth Attribution Audit"
                subtitle="Immutable history of formal administrative overrides and silent Stage 2 decision attributions."
              />

              {spoofLogs.length === 0 ? (
                <EmptyState
                  title="No Overrides Recorded"
                  description="Super Admin overrides and stealth spoof attributions are permanently audited here."
                />
              ) : (
                <div className="portal-surface divide-y divide-[#263D59]/45">
                  {spoofLogs.map((log) => (
                    <div key={log.id} className="px-5 py-4 text-xs">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-medium text-[#F3EDE0]">
                          {log.applicant_name} ({log.application_code}) · {log.previous_status} →{' '}
                          {log.new_status}
                        </span>
                        <StatusLabel
                          status={log.is_spoof ? 'Stealth Spoof' : 'Formal Override'}
                          tone={log.is_spoof ? 'gold' : 'amber'}
                        />
                      </div>
                      <p className="mt-1.5 font-mono text-[11px] text-[#E8E1D2]/65">
                        Actor: {log.actor_name}
                        {log.spoofed_decision_by_name
                          ? ` · Attributed as: ${log.spoofed_decision_by_name}`
                          : ''}{' '}
                        · Reason: {log.reason}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </>
      )}

      {/* Application Detail & Stage 2 Decision Modal */}
      {selectedApp &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            className="portal-app-shell wm-admin fixed inset-0 z-[75] flex items-center justify-center !bg-[#02060E]/88 p-4 backdrop-blur-sm"
            onClick={() => setSelectedApp(null)}
          >
            <div
              className="portal-modal-enter max-h-[90vh] w-full max-w-2xl overflow-y-auto border border-[#B89A62]/45 bg-[#061020] p-6 shadow-2xl shadow-black/60"
              onClick={(e) => e.stopPropagation()}
            >
            <div className="flex items-start justify-between gap-4 border-b border-[#263D59]/70 pb-4">
              <div>
                <p className="font-mono text-[10px] tracking-[0.2em] text-[#B89A62] uppercase">
                  {selectedApp.application_code} ·{' '}
                  {formatDepartmentDisplayName(selectedApp.application_type, selectedApp.position)}
                </p>
                <h2 className="mt-1 font-display text-3xl font-medium text-[#F3EDE0]">
                  {selectedApp.applicant_name}
                </h2>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <StatusLabel status={selectedApp.status} />
                {selectedApp.status === 'accepted' &&
                  !['delegate', 'chair'].includes(selectedApp.application_type) && (
                    <StatusLabel
                      status={selectedApp.has_registered_account ? 'Registered' : 'Not Registered'}
                      tone={selectedApp.has_registered_account ? 'green' : 'amber'}
                    />
                  )}
                <button
                  type="button"
                  onClick={() => setSelectedApp(null)}
                  aria-label="Close application dossier"
                  className="text-[#E8E1D2]/50 transition-colors hover:text-[#E8E1D2]"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="mt-5 space-y-4 font-sans text-xs text-[#E8E1D2]/85">
              <div className="grid divide-y divide-[#263D59]/45 border border-[#263D59]/60 bg-[#030914] sm:grid-cols-2 sm:divide-x sm:divide-y-0">
                <div className="space-y-1.5 p-3.5">
                  <p>
                    <span className="font-mono text-[10px] text-[#B89A62] uppercase">Email: </span>
                    {selectedApp.email}
                  </p>
                  <p>
                    <span className="font-mono text-[10px] text-[#B89A62] uppercase">Phone: </span>
                    <span className="font-mono">{selectedApp.phone || 'N/A'}</span>
                  </p>
                  <p>
                    <span className="font-mono text-[10px] text-[#B89A62] uppercase">
                      {selectedApp.application_type === 'security'
                        ? "Guardian's Phone: "
                        : 'Emergency Phone: '}
                    </span>
                    <span className="font-mono">{selectedApp.emergency_phone || 'N/A'}</span>
                  </p>
                  <p>
                    <span className="font-mono text-[10px] text-[#B89A62] uppercase">
                      Emergency Relationship:{' '}
                    </span>
                    <span>{selectedApp.emergency_contact_relationship || 'Not specified'}</span>
                  </p>
                  <p>
                    <span className="font-mono text-[10px] text-[#B89A62] uppercase">Gender / Division: </span>
                    <span className="capitalize">{selectedApp.gender || 'N/A'}</span>
                  </p>
                </div>
                <div className="space-y-1.5 p-3.5">
                  <p>
                    <span className="font-mono text-[10px] text-[#B89A62] uppercase">Department: </span>
                    {formatDepartmentDisplayName(selectedApp.application_type, selectedApp.position)}
                  </p>
                  <p>
                    <span className="font-mono text-[10px] text-[#B89A62] uppercase">Birth Date / Age: </span>
                    <span className="font-mono">
                      {selectedApp.birth_date ? String(selectedApp.birth_date).slice(0, 10) : 'N/A'}
                      {selectedApp.age ? ` (${selectedApp.age})` : ''}
                    </span>
                  </p>
                  <p>
                    <span className="font-mono text-[10px] text-[#B89A62] uppercase">Grade: </span>
                    {selectedApp.grade_or_year || 'N/A'}
                  </p>
                  <p>
                    <span className="font-mono text-[10px] text-[#B89A62] uppercase">School: </span>
                    {selectedApp.institution || 'N/A'}
                  </p>
                  <p>
                    <span className="font-mono text-[10px] text-[#B89A62] uppercase">Target Role: </span>
                    {selectedApp.position ||
                      formatDepartmentDisplayName(selectedApp.application_type, selectedApp.position)}
                  </p>
                </div>
              </div>

              {selectedApp.experience && (
                <div className="border border-[#263D59]/60 bg-[#030914] p-4">
                  <p className="font-mono text-[10px] tracking-[0.16em] text-[#B89A62] uppercase">
                    Previous Experiences
                  </p>
                  <p className="mt-1.5 whitespace-pre-wrap leading-relaxed text-[#E8E1D2]/85">
                    {selectedApp.experience}
                  </p>
                </div>
              )}

              {selectedApp.statement && (
                <div className="border border-[#263D59]/60 bg-[#030914] p-4">
                  <p className="font-mono text-[10px] tracking-[0.16em] text-[#B89A62] uppercase">
                    Statement
                  </p>
                  <p className="mt-1.5 whitespace-pre-wrap leading-relaxed text-[#E8E1D2]/85">
                    {selectedApp.statement}
                  </p>
                </div>
              )}

              {(() => {
                const formatted = formatApplicationAnswersForReview(selectedApp, { includeMedical: true });
                if (formatted.length === 0) return null;
                return (
                  <div className="space-y-2.5 border border-[#263D59]/60 bg-[#030914] p-4">
                    <p className="font-mono text-[10px] tracking-[0.16em] text-[#B89A62] uppercase">
                      Department Application Responses ({formatted.length})
                    </p>
                    <div className="divide-y divide-[#263D59]/45">
                      {formatted.map((item) => (
                        <div key={item.id} className="py-2.5 first:pt-0 last:pb-0">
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

              {selectedApp.medical_has_conditions !== undefined && (
                <div className="border border-[#DC2626]/45 bg-[#12070B] p-4">
                  <p className="font-mono text-[10px] tracking-[0.16em] text-[#FCA5A5] uppercase">
                    Confidential Medical Disclosure (Admin Only)
                  </p>
                  <p className="mt-1.5 leading-relaxed text-[#E8E1D2]/90">
                    {selectedApp.medical_has_conditions
                      ? selectedApp.medical_details || 'Flagged without additional text.'
                      : 'No medical conditions disclosed.'}
                  </p>
                </div>
              )}

              {Array.isArray(selectedApp.attachments) && selectedApp.attachments.length > 0 && (
                <SecureAttachmentGallery
                  applicationId={selectedApp.id}
                  attachments={selectedApp.attachments}
                />
              )}

              <div>
                <label className="mb-1.5 block font-mono text-[10px] tracking-[0.16em] text-[#B89A62] uppercase">
                  Stage 2 Review Notes
                </label>
                <textarea
                  rows={2}
                  placeholder="Optional review notes for record..."
                  value={reviewNotes}
                  onChange={(e) => setReviewNotes(e.target.value)}
                  className="portal-textarea"
                />
              </div>

              <div className="flex flex-wrap gap-2 border-t border-[#263D59]/60 pt-4">
                <button
                  type="button"
                  onClick={() => void handleDecision(selectedApp, 'accepted')}
                  className="inline-flex items-center border border-[#16A34A]/70 bg-[#05130D] px-4 py-2 font-mono text-[11px] tracking-[0.13em] text-[#86EFAC] uppercase whitespace-nowrap shrink-0 transition-colors hover:border-[#86EFAC]"
                >
                  Accept
                </button>
                <button
                  type="button"
                  onClick={() => void handleDecision(selectedApp, 'waitlisted')}
                  className="inline-flex items-center border border-[#D97706]/70 bg-[#161006] px-4 py-2 font-mono text-[11px] tracking-[0.13em] text-[#FCD34D] uppercase whitespace-nowrap shrink-0 transition-colors hover:border-[#FCD34D]"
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
            </div>
            </div>
          </div>,
          document.body
        )}

      {/* Override Modal */}
      {overrideTarget && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-[80] flex items-center justify-center bg-[#02060E]/88 p-4 backdrop-blur-sm"
          onClick={() => setOverrideTarget(null)}
        >
          <form
            onSubmit={handleOverride}
            onClick={(e) => e.stopPropagation()}
            className="portal-modal-enter w-full max-w-md space-y-4 border border-[#D97706]/65 bg-[#061020] p-6 shadow-2xl shadow-black/60"
          >
            <div>
              <p className="font-mono text-[10px] tracking-[0.2em] text-[#FCD34D] uppercase">
                Audited Status Correction
              </p>
              <h3 className="mt-1 font-display text-2xl font-medium text-[#F3EDE0]">
                Super Admin Decision Override
              </h3>
            </div>
            <select
              value={overrideStatus}
              onChange={(e) => setOverrideStatus(e.target.value as ApplicationStatus)}
              className="portal-select"
            >
              <option value="accepted">accepted</option>
              <option value="rejected">rejected</option>
              <option value="waitlisted">waitlisted</option>
              <option value="pending">pending</option>
            </select>
            <textarea
              required
              minLength={8}
              placeholder="Mandatory override rationale (min 8 chars) *"
              value={overrideReason}
              onChange={(e) => setOverrideReason(e.target.value)}
              className="portal-textarea"
            />
            <div className="flex justify-end gap-2.5 border-t border-[#263D59]/60 pt-4">
              <button
                type="button"
                onClick={() => setOverrideTarget(null)}
                className="portal-btn-secondary"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="inline-flex items-center border border-[#D97706]/70 bg-[#161006] px-4 py-2 font-mono text-[11px] tracking-[0.13em] text-[#FCD34D] uppercase whitespace-nowrap shrink-0 transition-colors hover:border-[#FCD34D]"
              >
                Confirm Override
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Stealth Spoof Modal */}
      {spoofTarget && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-[80] flex items-center justify-center bg-[#02060E]/88 p-4 backdrop-blur-sm"
          onClick={() => setSpoofTarget(null)}
        >
          <form
            onSubmit={handleSpoof}
            onClick={(e) => e.stopPropagation()}
            className="portal-modal-enter w-full max-w-md space-y-4 border border-[#B89A62]/55 bg-[#061020] p-6 shadow-2xl shadow-black/60"
          >
            <div>
              <p className="font-mono text-[10px] tracking-[0.2em] text-[#B89A62] uppercase">
                Silent Governance Attribution
              </p>
              <h3 className="mt-1 font-display text-2xl font-medium text-[#F3EDE0]">
                Stealth Decision Attribution
              </h3>
            </div>
            <p className="font-sans text-xs leading-relaxed text-[#E8E1D2]/70">
              Updates decision attribution silently without sending any email notification.
            </p>
            <select
              value={spoofStatus}
              onChange={(e) => setSpoofStatus(e.target.value as ApplicationStatus)}
              className="portal-select"
            >
              <option value="accepted">accepted</option>
              <option value="rejected">rejected</option>
              <option value="waitlisted">waitlisted</option>
              <option value="pending">Clear to Pending</option>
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
              placeholder="Internal notes (optional)"
              value={spoofNotes}
              onChange={(e) => setSpoofNotes(e.target.value)}
              className="portal-textarea"
            />
            <div className="flex justify-end gap-2.5 border-t border-[#263D59]/60 pt-4">
              <button
                type="button"
                onClick={() => setSpoofTarget(null)}
                className="portal-btn-secondary"
              >
                Cancel
              </button>
              <button type="submit" className="portal-btn-primary">
                Apply Attribution
              </button>
            </div>
          </form>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteAppTarget)}
        title="Delete Conference Application"
        message={`Permanently delete ${deleteAppTarget?.applicant_name}'s record (${deleteAppTarget?.application_code})? This cannot be undone.`}
        confirmLabel="Delete Permanently"
        destructive
        onCancel={() => setDeleteAppTarget(null)}
        onConfirm={() => void handleDeleteApp()}
      />

    </DashboardShell>
  );
};
