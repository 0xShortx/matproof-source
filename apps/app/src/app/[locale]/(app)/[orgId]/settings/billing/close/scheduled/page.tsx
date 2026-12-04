import { serverApi } from '@/lib/api-server';
import { Link } from '@/i18n/navigation';
import { redirect } from 'next/navigation';
import { Button } from '@matproof/ui';
import { Card, CardContent, CardHeader, CardTitle } from '@matproof/ui/card';
import { getTranslations } from 'next-intl/server';
import { auth } from '@/utils/auth';
import { headers } from 'next/headers';
import { db } from '@db/server';
import { KeepAccountButton } from '@/components/forms/billing/keep-account-button';
import { DeleteNowButton } from '@/components/forms/billing/delete-now-button';

interface PageProps {
  params: Promise<{ locale: string; orgId: string }>;
}

export default async function CloseAccountScheduledPage({ params }: PageProps) {
  const { locale, orgId } = await params;
  const t = await getTranslations({ locale, namespace: 'billing' });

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
  if (!ownerMember) redirect(`/${locale}/${orgId}/settings/billing`);

  const org = await db.organization.findUnique({
    where: { id: orgId },
    select: { name: true },
  });

  const closure = await serverApi.get<{
    closureRequestedAt: string | null;
    closureScheduledFor: string | null;
  }>('/v1/plan-billing/close/status', orgId);

  if (!closure.data?.closureRequestedAt || !closure.data?.closureScheduledFor) {
    redirect(`/${locale}/${orgId}/settings/billing/close`);
  }

  const scheduledFor = new Date(closure.data.closureScheduledFor);
  const dateText = scheduledFor.toLocaleDateString(locale, {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });

  const exportSubject = encodeURIComponent(
    t('closeAccountExportEmailSubject', { orgName: org?.name ?? '' }),
  );

  return (
    <div className="container max-w-3xl space-y-6 py-8">
      <Card className="border-amber-500">
        <CardHeader>
          <CardTitle>{t('closeAccountStep3Heading', { date: dateText })}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <p className="text-sm">{t('closeAccountStep3Body', { date: dateText })}</p>

          <div className="flex flex-wrap gap-3 pt-2">
            <KeepAccountButton organizationId={orgId} />
            <Button asChild variant="outline">
              <a href={`mailto:support@matproof.com?subject=${exportSubject}`}>
                {t('closeAccountStep3ExportButton')}
              </a>
            </Button>
            <DeleteNowButton organizationId={orgId} locale={locale} />
          </div>

          <div className="pt-4">
            <Link
              href={`/${orgId}/settings/billing`}
              className="text-sm text-muted-foreground underline"
            >
              ← Back to billing
            </Link>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
