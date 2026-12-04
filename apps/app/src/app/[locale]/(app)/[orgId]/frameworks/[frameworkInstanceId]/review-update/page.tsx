import { auth } from '@/utils/auth';
import { db } from '@db/server';
import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { PageLayout } from '@matproof/ui';
import type { UpdatePreview } from '@/types/framework-versioning';
import { serverApi } from '@/lib/api-server';
import { ReviewUpdateContent } from './components/ReviewUpdateContent';

interface PageProps {
  params: Promise<{
    orgId: string;
    frameworkInstanceId: string;
  }>;
}

export default async function ReviewUpdatePage({ params }: PageProps) {
  const { orgId, frameworkInstanceId } = await params;
  const t = await getTranslations('frameworkVersioning.review');

  // Auth + org scoping. Matproof reads framework instance metadata via
  // direct Prisma in server components — there's no GET /v1/frameworks/:id
  // controller, only the four versioning endpoints (PR-C). This page
  // therefore reads the framework name directly and only hits the API
  // for the (org-scoped, permission-checked) update preview.
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.session.activeOrganizationId) {
    redirect('/');
  }
  if (session.session.activeOrganizationId !== orgId) {
    redirect(`/${session.session.activeOrganizationId}/frameworks`);
  }

  const instance = await db.frameworkInstance.findUnique({
    where: { id: frameworkInstanceId, organizationId: orgId },
    include: { framework: { select: { name: true } } },
  });

  if (!instance) {
    redirect(`/${orgId}/frameworks`);
  }

  const previewRes = await serverApi.get<{ data: UpdatePreview }>(
    `/v1/frameworks/${frameworkInstanceId}/update-preview`,
  );

  // No update available (latest version matches current) → bounce back.
  if (!previewRes.data?.data) {
    redirect(`/${orgId}/frameworks/${frameworkInstanceId}`);
  }

  const frameworkName = instance.framework?.name ?? t('frameworkFallback');

  return (
    <PageLayout fillHeight>
      <ReviewUpdateContent
        orgId={orgId}
        frameworkInstanceId={frameworkInstanceId}
        frameworkName={frameworkName}
        initialPreview={previewRes.data.data}
      />
    </PageLayout>
  );
}
