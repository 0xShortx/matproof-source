'use client';

import {
  Analytics,
  Asset,
  Bot,
  Dashboard,
  Report,
  Security,
  Time,
  WarningAlt,
} from '@carbon/icons-react';
import { AppShellNav, AppShellNavItem } from '@matproof/ui';
import { Link } from '@/i18n/navigation';
import { usePathname } from 'next/navigation';
import { useTranslations } from 'next-intl';

interface SecurityHubSidebarProps {
  orgId: string;
  hasPentestAccess: boolean;
  hasCloudSecurityAccess?: boolean;
  hasComplianceAccess?: boolean;
}

interface SecNavItem {
  id: string;
  path: string;
  name: string;
  icon: React.ReactNode;
  section: string;
  hidden?: boolean;
}

// Inner sidebar for the Security rail icon — sister module to Compliance
// (mirrors the compliance AppSidebar's sectioned layout). This workspace stays
// PURELY OFFENSIVE: no compliance/DORA views here. The DORA programme + evidence
// live in the Compliance module — pentest findings flow there only if the org
// has it, and the upsell CTA at the bottom nudges security-only orgs to unlock it.
export function SecurityHubSidebar({
  orgId,
  hasPentestAccess,
  hasCloudSecurityAccess,
  hasComplianceAccess,
}: SecurityHubSidebarProps) {
  const pathname = usePathname() ?? '';
  const t = useTranslations('navigation');

  const base = `/${orgId}/security`;
  const onHubExactly = pathname.endsWith(base);
  const isActive = (slug: string) => pathname.includes(`/security/${slug}`);

  const items: SecNavItem[] = [
    // ── OVERVIEW ──
    { id: 'overview', path: base, name: t('overview'), icon: <Dashboard className="size-4" />, section: 'overview' },

    // ── TESTING ──
    { id: 'targets', path: `${base}/targets`, name: 'Targets', icon: <Asset className="size-4" />, section: 'testing' },
    { id: 'tests', path: `${base}/penetration-tests`, name: 'Tests', icon: <Security className="size-4" />, section: 'testing', hidden: !hasPentestAccess },
    { id: 'scenarios', path: `${base}/scenarios`, name: 'Scenarios', icon: <Bot className="size-4" />, section: 'testing', hidden: !hasPentestAccess },
    { id: 'continuous', path: `${base}/continuous`, name: 'Continuous', icon: <Time className="size-4" />, section: 'testing', hidden: true /* 'Coming soon' page: hide until it ships */ },

    // ── FINDINGS ──
    { id: 'vulnerabilities', path: `${base}/vulnerabilities`, name: 'Vulnerabilities', icon: <WarningAlt className="size-4" />, section: 'findings', hidden: true /* 'Coming soon' page: hide until it ships */ },
    // Exports hub (existing /security/exports — XLSX + audit-report). Will grow
    // into the auditor-package / DORA-evidence export with WS3.
    { id: 'exports', path: `${base}/exports`, name: 'Exports', icon: <Report className="size-4" />, section: 'findings' },

    // ── POSTURE ──
    { id: 'cloud-posture', path: `${base}/cloud-posture`, name: 'Cloud Posture', icon: <Analytics className="size-4" />, section: 'posture', hidden: !hasCloudSecurityAccess },
  ];

  const sectionLabels: Record<string, string> = {
    overview: '',
    testing: 'Testing',
    findings: 'Findings',
    posture: 'Posture',
  };

  const visible = items.filter((i) => !i.hidden);
  const sections: { key: string; items: SecNavItem[] }[] = [];
  let current: string | undefined;
  for (const item of visible) {
    if (item.section !== current) {
      current = item.section;
      sections.push({ key: current, items: [] });
    }
    sections[sections.length - 1].items.push(item);
  }

  return (
    <AppShellNav>
      {sections.map((section) => (
        <div key={section.key}>
          {sectionLabels[section.key] && (
            <div className="px-3 pb-1 pt-2 text-xs font-medium text-muted-foreground">
              {sectionLabels[section.key]}
            </div>
          )}
          {section.items.map((item) => (
            <Link key={item.id} href={item.path}>
              <AppShellNavItem
                isActive={item.id === 'overview' ? onHubExactly : isActive(item.path.split('/security/')[1] ?? '')}
                icon={item.icon}
              >
                {item.name}
              </AppShellNavItem>
            </Link>
          ))}
        </div>
      ))}

      {/* Upsell: security-only orgs → unlock the Compliance module to turn
          findings into auditor-ready DORA Art. 24–27 evidence. Modules stay
          separate; this is just the bridge CTA. */}
      {hasComplianceAccess === false && (
        <Link href={`/upgrade/${orgId}`}>
          <div className="mx-2 mt-3 rounded-lg border border-primary/30 bg-primary/5 p-3 transition-colors hover:bg-primary/10">
            <p className="text-xs font-medium">Turn findings into DORA evidence</p>
            <p className="mt-0.5 text-[11px] text-muted-foreground">
              Unlock Compliance to map pentests to auditor-ready Art. 24–27 evidence.
            </p>
          </div>
        </Link>
      )}
    </AppShellNav>
  );
}
