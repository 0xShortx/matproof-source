'use client';

import { AppShellNav, AppShellNavItem } from '@matproof/ui';
import { Link } from '@/i18n/navigation';
import { usePathname } from 'next/navigation';

interface PentestSidebarProps {
  orgId: string;
}

// Renamed from SecuritySidebar conceptually — pen-testing is now a first-class
// top-level "system" parallel to compliance, not a sub-area of "Security".
// File name kept (re-exported below as SecuritySidebar) to avoid touching
// every import site.
function PentestSidebar({ orgId }: PentestSidebarProps) {
  const pathname = usePathname() ?? '';
  const isPathActive = (path: string) => pathname.includes(path);

  return (
    <AppShellNav>
      <Link href={`/${orgId}/security/penetration-tests`}>
        <AppShellNavItem isActive={isPathActive('/security/penetration-tests')}>
          Tests
        </AppShellNavItem>
      </Link>
    </AppShellNav>
  );
}

export { PentestSidebar as SecuritySidebar };
