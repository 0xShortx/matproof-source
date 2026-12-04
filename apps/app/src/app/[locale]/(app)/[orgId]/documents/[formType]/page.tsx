import { Breadcrumb } from "@matproof/design-system";
import { CompanyFormPageClient } from '@/app/[locale]/(app)/[orgId]/documents/components/CompanyFormPageClient';
import { auth } from '@/utils/auth';
import { db } from '@db/server';
import { PageLayout } from '@matproof/ui';
import { headers } from 'next/headers';
import { Link } from '@/i18n/navigation';
import { notFound } from 'next/navigation';
import { evidenceFormDefinitions, evidenceFormTypeSchema } from '../forms';

export default async function CompanyFormDetailPage({
  params,
}: {
  params: Promise<{ orgId: string; formType: string; locale: string }>;
}) {
  const { orgId, formType } = await params;
  const parsedType = evidenceFormTypeSchema.safeParse(formType);

  if (!parsedType.success) {
    notFound();
  }

  const formDefinition = evidenceFormDefinitions[parsedType.data];

  const session = await auth.api.getSession({
    headers: await headers(),
  });

  let isPlatformAdmin = false;
  let isAuditor = false;
  let isAdminOrOwner = false;
  if (session?.user?.id) {
    const [user, member] = await Promise.all([
      db.user.findUnique({
        where: { id: session.user.id },
        select: { isPlatformAdmin: true },
      }),
      db.member.findFirst({
        where: { userId: session.user.id, organizationId: orgId, deactivated: false },
        select: { role: true },
      }),
    ]);
    isPlatformAdmin = user?.isPlatformAdmin ?? false;
    const roles = member?.role?.split(',').map((r) => r.trim()) ?? [];
    isAuditor = roles.includes('auditor');
    isAdminOrOwner = roles.includes('admin') || roles.includes('owner');
  }

  return (
    <PageLayout>
      <Breadcrumb
        items={[
          {
            label: 'Documents',
            href: `/${orgId}/documents`,
            props: { render: <Link href={`/${orgId}/documents`} /> },
          },
          { label: formDefinition.title, isCurrent: true },
        ]}
      />
      <CompanyFormPageClient
        organizationId={orgId}
        formType={parsedType.data}
        isPlatformAdmin={isPlatformAdmin}
        isAuditor={isAuditor}
        isAdminOrOwner={isAdminOrOwner}
      />
    </PageLayout>
  );
}
