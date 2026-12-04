import { env } from '@/env.mjs';
import { isDemoSandboxEmail } from '@matproof/email/lib/demo-recipient';
import { auth } from '@/utils/auth';
import * as Sentry from '@sentry/nextjs';
import { Forbidden } from 'dub/models/errors';
import { PageHeader, PageLayout } from '@matproof/ui';
import { getTranslations } from 'next-intl/server';
import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { DubReferral } from './components/DubReferral';
import { dub } from './lib/dub';

export default async function ReferralsPage() {
  const publicToken = await createPublicToken();
  const t = await getTranslations('navigation');

  return (
    <PageLayout>
      <PageHeader title={t('referrals')} />
      <DubReferral publicToken={publicToken} />
    </PageLayout>
  );
}

async function createPublicToken(): Promise<string | null> {
  const session = await auth.api.getSession({ headers: await headers() });

  if (!session) {
    redirect('/');
  }

  // Demo sandbox users are synthetic accounts: never register them as Dub partners.
  if (!env.DUB_API_KEY || isDemoSandboxEmail(session.user.email)) {
    return null;
  }

  try {
    const { publicToken } = await dub.embedTokens.referrals({
      partner: {
        tenantId: session.user.id,
        name: session.user.name || session.user.email.split('@')[0],
        email: session.user.email,
        image: session.user.image,
      },
    });

    return publicToken;
  } catch (error) {
    // Dub embed token creation can fail for non-fatal reasons (rate limit,
    // partner upsert race, transient network). Capture so we can
    // investigate — but skip Forbidden, which means the workspace's Dub
    // plan doesn't include the referrals product (expected, not actionable).
    if (!(error instanceof Forbidden)) {
      Sentry.captureException(error, { tags: { surface: 'referrals-embed-token' } });
    }
    return null;
  }
}
