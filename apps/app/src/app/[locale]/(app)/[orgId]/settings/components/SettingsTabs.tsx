'use client';

import { PageHeader, PageLayout } from '@matproof/ui';
import { useTranslations } from 'next-intl';
import { usePathname } from '@/i18n/navigation';

interface SettingsTabsProps {
  orgId: string;
  showBrowserTab: boolean;
  children: React.ReactNode;
}

export function SettingsTabs({ orgId, children }: SettingsTabsProps) {
  const pathname = usePathname() ?? '';
  const t = useTranslations('navigation');

  const title = (() => {
    if (pathname === `/${orgId}/settings`) return t('generalSettings');
    if (pathname.startsWith(`/${orgId}/settings/context-hub`)) return t('context');
    if (pathname.startsWith(`/${orgId}/settings/api-keys`)) return t('apiKeys');
    if (pathname.startsWith(`/${orgId}/settings/secrets`)) return t('secrets');
    if (pathname.startsWith(`/${orgId}/settings/ai-assistant`)) return t('aiAssistant');
    if (pathname.startsWith(`/${orgId}/settings/browser-connection`)) return t('browser');
    if (pathname.startsWith(`/${orgId}/settings/user`)) return t('userSettings');
    if (pathname.startsWith(`/${orgId}/settings/billing`)) return t('billing');
    // Matches the hardcoded label in SettingsSidebar.
    if (pathname.startsWith(`/${orgId}/settings/compliance-privacy`)) return 'Compliance & Privacy';
    return t('settings');
  })();

  return (
    <PageLayout header={<PageHeader title={title} />}>
      {children}
    </PageLayout>
  );
}
