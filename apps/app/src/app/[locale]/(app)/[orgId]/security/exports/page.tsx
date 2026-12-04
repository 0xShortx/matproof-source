import { auth } from '@/utils/auth';
import { db } from '@db/server';
import { Card, CardContent, CardDescription, CardHeader, CardTitle, PageHeader, PageLayout } from '@matproof/ui';
import { Button } from '@matproof/ui/button';
import { FileSpreadsheet, FileText, ShieldCheck } from 'lucide-react';
import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { headers } from 'next/headers';
import Link from 'next/link';
import { redirect } from 'next/navigation';

import { XlsxExportButton } from './xlsx-export-button';

export default async function ExportsPage({
  params,
}: {
  params: Promise<{ locale: string; orgId: string }>;
}) {
  const { orgId, locale } = await params;
  const session = await auth.api.getSession({ headers: await headers() });

  if (!session?.user.id) {
    redirect('/auth');
  }
  const member = await db.member.findFirst({
    where: { organizationId: orgId, userId: session.user.id, deactivated: false },
  });
  if (!member) {
    redirect('/');
  }

  const [domainCount, assetCount, strideCount, bausteinCount, threatCount] = await Promise.all([
    db.informationDomain.count({ where: { organizationId: orgId } }),
    db.asset.count({ where: { organizationId: orgId } }),
    db.assetStrideAnalysis.count({ where: { asset: { organizationId: orgId } } }),
    db.bsiBaustein.count(),
    db.bsiThreatCatalog.count(),
  ]);

  const t = await getTranslations('securityHub.exports');

  return (
    <PageLayout>
      <PageHeader title={t('title')} description={t('description')} />

      <Card>
        <CardHeader>
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-5 w-5 text-primary" />
            <CardTitle>{t('summary.title')}</CardTitle>
          </div>
          <CardDescription>{t('summary.description')}</CardDescription>
        </CardHeader>
        <CardContent className="grid grid-cols-2 gap-4 sm:grid-cols-5">
          <Stat label={t('summary.domains')} value={domainCount} />
          <Stat label={t('summary.assets')} value={assetCount} />
          <Stat label={t('summary.stride')} value={strideCount} />
          <Stat label={t('summary.bausteine')} value={bausteinCount} />
          <Stat label={t('summary.threats')} value={threatCount} />
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <FileText className="h-5 w-5 text-muted-foreground" />
              <CardTitle>{t('pdf.title')}</CardTitle>
            </div>
            <CardDescription>{t('pdf.description')}</CardDescription>
          </CardHeader>
          <CardContent>
            <Link
              href={`/${locale}/${orgId}/security/exports/audit-report`}
              target="_blank"
              rel="noopener"
            >
              <Button>
                <FileText className="mr-1.5 h-4 w-4" />
                {t('pdf.button')}
              </Button>
            </Link>
            <p className="mt-3 text-xs text-muted-foreground">{t('pdf.hint')}</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <FileSpreadsheet className="h-5 w-5 text-muted-foreground" />
              <CardTitle>{t('xlsx.title')}</CardTitle>
            </div>
            <CardDescription>{t('xlsx.description')}</CardDescription>
          </CardHeader>
          <CardContent>
            <XlsxExportButton />
            <p className="mt-3 text-xs text-muted-foreground">{t('xlsx.hint')}</p>
          </CardContent>
        </Card>
      </div>
    </PageLayout>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div>
      <p className="text-xs uppercase text-muted-foreground">{label}</p>
      <p className="mt-1 text-2xl font-semibold">{value}</p>
    </div>
  );
}

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('securityHub.exports');
  return { title: t('title') };
}
