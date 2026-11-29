import React, { useState } from 'react';
import {
  QrCode,
  Shield,
} from 'lucide-react';
import { useAuth } from '../client/AuthContext';
import { DashboardShell, type ShellNavItem } from '../client/components/DashboardShell';

import { LiveQrScannerWorkspace, MyQrPassView } from './ScannerAndPassPages';
import {
  canonicalDepartmentForStorage,
  formatDepartmentDisplayName,
  isSecurityAccount,
  normalizeDepartment,
} from '../shared/permissions';

export const StaffPortal: React.FC<{ routeDepartment?: string }> = ({
  routeDepartment,
}) => {
  const { effectiveActor, departments } = useAuth();
  const actorDept = normalizeDepartment(effectiveActor?.department_slug || '');
  const resolvedDept = normalizeDepartment(routeDepartment) || actorDept || 'general';
  const canonDept = canonicalDepartmentForStorage(resolvedDept);
  const isSecurity =
    canonDept === 'security' ||
    (effectiveActor ? isSecurityAccount(effectiveActor, departments) : false);
  const isSimplifiedOperational = ['volunteers', 'media_press', 'media', 'press'].includes(canonDept);
  const deptTitle = formatDepartmentDisplayName(resolvedDept, effectiveActor?.title);

  const [activeTab, setActiveTab] = useState(isSecurity ? 'scanner' : 'my_qr');

  const navItems: ShellNavItem[] = isSecurity
    ? [
        { id: 'scanner', label: 'Security QR Scanner', group: 'Security Desk', icon: Shield },
        { id: 'my_qr', label: 'My QR Credential', group: 'Security Desk', icon: QrCode },
      ]
    : isSimplifiedOperational
    ? [
        { id: 'my_qr', label: 'My QR Credential', group: 'Pass & Duty', icon: QrCode },
      ]
    : [
        { id: 'my_qr', label: 'My QR Credential', group: 'Overview', icon: QrCode },
      ];

  return (
    <DashboardShell
      portalLabel={isSecurity ? 'Security Entrance Terminal' : `${deptTitle} Staff Portal`}
      breadcrumbSection={navItems.find((n) => n.id === activeTab)?.label || 'Credential'}
      departmentTheme={isSecurity ? 'security' : canonDept}
      navItems={navItems}
      activeTab={activeTab}
      onSelectTab={setActiveTab}
    >
      {activeTab === 'scanner' && isSecurity && <LiveQrScannerWorkspace />}
      {activeTab === 'my_qr' && <MyQrPassView />}
    </DashboardShell>
  );
};
