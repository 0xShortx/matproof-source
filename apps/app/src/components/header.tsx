import { getFeatureFlags } from '@/app/posthog';
import { UserMenu } from '@/components/user-menu';
import { getOrganizations } from '@/data/getOrganizations';
import { db } from '@db/server';
import { auth } from '@/utils/auth';
import { Skeleton } from '@matproof/ui/skeleton';
import { headers } from 'next/headers';
import { Suspense } from 'react';
import { AssistantButton } from './ai/chat-button';
import { MobileMenu } from './mobile-menu';
import { NotificationBell } from './notifications/notification-bell';

export async function Header({
  organizationId,
  hideChat = false,
}: {
  organizationId?: string;
  hideChat?: boolean;
}) {
  const { organizations } = await getOrganizations();

  // Check feature flags for menu items
  const session = await auth.api.getSession({
    headers: await headers(),
  });
  let isQuestionnaireEnabled = false;
  let isTrustNdaEnabled = false;
  if (session?.user?.id) {
    const flags = await getFeatureFlags(session.user.id);
    isQuestionnaireEnabled = flags['ai-vendor-questionnaire'] === true;
    isTrustNdaEnabled =
      flags['is-trust-nda-enabled'] === true || flags['is-trust-nda-enabled'] === 'true';
  }

  // Framework-scoped nav (mobile) — mirror the desktop sidebar.
  let activeFrameworks: string[] = [];
  if (organizationId) {
    const instances = await db.frameworkInstance.findMany({
      where: { organizationId, deletedAt: null },
      select: { framework: { select: { name: true } } },
    });
    activeFrameworks = [
      ...new Set(instances.map((i) => i.framework?.name).filter((n): n is string => !!n)),
    ];
  }

  return (
    <header className="border/40 sticky top-0 z-10 flex items-center justify-between border-b px-4 py-2 backdrop-blur-sm bg-card">
      <MobileMenu
        organizations={organizations}
        organizationId={organizationId}
        isQuestionnaireEnabled={isQuestionnaireEnabled}
        isTrustNdaEnabled={isTrustNdaEnabled}
        activeFrameworks={activeFrameworks}
      />

      {!hideChat && <AssistantButton />}

      <div className="ml-auto mr-2 flex items-center">
        <NotificationBell />
      </div>
      <div className="flex items-center space-x-2">
        <Suspense fallback={<Skeleton className="h-8 w-8 rounded-full" />}>
          <UserMenu orgId={organizationId} />
        </Suspense>
      </div>
    </header>
  );
}
