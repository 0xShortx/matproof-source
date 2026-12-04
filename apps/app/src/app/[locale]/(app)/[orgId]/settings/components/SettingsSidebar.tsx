'use client';

import { AppShellNav, AppShellNavItem } from '@matproof/ui';
import { Link, usePathname } from '@/i18n/navigation';
import { useTranslations } from 'next-intl';

interface SettingsSidebarProps {
  orgId: string;
  showBrowserTab: boolean;
}

type SettingsNavItem = {
  id: string;
  label: string;
  path: string;
  hidden?: boolean;
};

export function SettingsSidebar({ orgId, showBrowserTab }: SettingsSidebarProps) {
  const pathname = usePathname() ?? '';
  const t = useTranslations('navigation');

  const items: SettingsNavItem[] = [
    { id: 'general', label: t('general'), path: `/${orgId}/settings` },
    { id: 'context', label: t('context'), path: `/${orgId}/settings/context-hub` },
    { id: 'api', label: t('apiKeys'), path: `/${orgId}/settings/api-keys` },
    { id: 'secrets', label: t('secrets'), path: `/${orgId}/settings/secrets` },
    { id: 'ai-assistant', label: t('aiAssistant'), path: `/${orgId}/settings/ai-assistant` },
    {
      id: 'browser',
      label: t('browser'),
      path: `/${orgId}/settings/browser-connection`,
      hidden: !showBrowserTab,
    },
    { id: 'billing', label: t('billing'), path: `/${orgId}/settings/billing` },
    { id: 'user', label: t('userSettings'), path: `/${orgId}/settings/user` },
    { id: 'compliance-privacy', label: 'Compliance & Privacy', path: `/${orgId}/settings/compliance-privacy` },
  ];

  const isPathActive = (path: string) => {
    if (path === `/${orgId}/settings`) {
      return pathname === path;
    }
    return pathname.startsWith(`${path}`);
  };

  const visibleItems = items.filter((item) => !item.hidden);

  return (
    <AppShellNav>
      {visibleItems.map((item) => (
        <Link key={item.id} href={item.path}>
          <AppShellNavItem isActive={isPathActive(item.path)}>{item.label}</AppShellNavItem>
        </Link>
      ))}
    </AppShellNav>
  );
}
