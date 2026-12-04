import { serverApi } from '@/lib/api-server';
import { Link } from '@/i18n/navigation';
import { redirect } from 'next/navigation';
import { Button } from '@matproof/ui';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@matproof/ui/card';
import { getTranslations } from 'next-intl/server';
import { CloseAccountWizard } from '@/components/forms/billing/close-account-wizard';
import { Download } from 'lucide-react';
import { auth } from '@/utils/auth';
import { headers } from 'next/headers';
import { db } from '@db/server';

interface PageProps {
  params: Promise<{ locale: string; orgId: string }>;
}

export default async function CloseAccountPage({ params }: PageProps) {
  const { locale, orgId } = await params;
  const t = await getTranslations({ locale, namespace: 'billing' });

  // Only owners can open this page.
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user) redirect(`/${locale}/auth`);

  const ownerMember = await db.member.findFirst({
    where: {
      organizationId: orgId,
      userId: session.user.id,
      role: { contains: 'owner' },
    },
    select: { id: true },
  });
  if (!ownerMember) {
    redirect(`/${locale}/${orgId}/settings/billing`);
  }

  // If a closure is already scheduled, jump to step 3.
  const closure = await serverApi.get<{
    closureRequestedAt: string | null;
    closureScheduledFor: string | null;
  }>('/v1/plan-billing/close/status', orgId);
  if (closure.data?.closureRequestedAt && closure.data?.closureScheduledFor) {
    redirect(`/${locale}/${orgId}/settings/billing/close/scheduled`);
  }

  return (
    <div className="container max-w-3xl space-y-6 py-8">
      <div>
        <h1 className="text-2xl font-bold">{t('closeAccountStep1Title')}</h1>
        <p className="text-muted-foreground mt-2">{t('closeAccountStep1IntroLine1')}</p>
      </div>

      <Card className="border-emerald-200 bg-emerald-50/30 dark:bg-emerald-950/10">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Download className="h-4 w-4" />
            Step 0 — Download your data first
          </CardTitle>
          <CardDescription>
            Before you cancel or close, grab a portable copy of your
            organization data (Art. 20 GDPR). After hard-deletion, this data
            is gone — we don&apos;t keep shadow copies.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Link href={`/${orgId}/settings/user/data-export`}>
            <Button variant="outline">
              <Download className="mr-2 h-4 w-4" />
              Open data export
            </Button>
          </Link>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>{t('closeAccountStep1OptionACancelTitle')}</CardTitle>
          <CardDescription>{t('closeAccountStep1OptionACancelDesc')}</CardDescription>
        </CardHeader>
        <CardContent>
          <Link href={`/${orgId}/settings/billing`}>
            <Button variant="outline">{t('closeAccountStep1OptionACancelCta')}</Button>
          </Link>
        </CardContent>
      </Card>

      <Card className="border-destructive">
        <CardHeader>
          <CardTitle>{t('closeAccountStep1OptionBCloseTitle')}</CardTitle>
          <CardDescription>{t('closeAccountStep1OptionBCloseDesc')}</CardDescription>
        </CardHeader>
        <CardContent>
          <CloseAccountWizard organizationId={orgId} locale={locale} />
        </CardContent>
      </Card>

      <div className="text-center">
        <Link
          href={`/${orgId}/settings/billing`}
          className="text-sm text-muted-foreground underline"
        >
          {t('closeAccountStep2BackButton')}
        </Link>
      </div>
    </div>
  );
}
