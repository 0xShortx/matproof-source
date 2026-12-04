import { getFeatureFlags } from '@/app/posthog';
import { auth } from '@/utils/auth';
import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { SettingsTabs } from './components/SettingsTabs';
import { isFeatureEnabled } from '@/lib/feature-flags';

export default async function Layout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ orgId: string }>;
}) {
  const { orgId } = await params;

  const session = await auth.api.getSession({
    headers: await headers(),
  });

  if (!session) {
    return redirect('/');
  }

  let isWebAutomationsEnabled = false;
  if (session.user?.id) {
    const flags = await getFeatureFlags(session.user.id);
    isWebAutomationsEnabled = isFeatureEnabled(
      flags,
      'is-web-automations-enabled',
      process.env.WEB_AUTOMATIONS_ENABLED,
    );
  }

  return (
    <SettingsTabs orgId={orgId} showBrowserTab={isWebAutomationsEnabled}>
      {children}
    </SettingsTabs>
  );
}
