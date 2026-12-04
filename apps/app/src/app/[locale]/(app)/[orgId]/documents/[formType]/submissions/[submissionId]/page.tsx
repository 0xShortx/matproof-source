import { Breadcrumb } from "@matproof/design-system";
import { CompanySubmissionDetailPageClient } from '@/app/[locale]/(app)/[orgId]/documents/components/CompanySubmissionDetailPageClient';
import { auth } from '@/utils/auth';
import { db } from '@db/server';
import { PageHeader, PageLayout } from '@matproof/ui';
import { headers } from 'next/headers';
import { Link } from '@/i18n/navigation';
import { notFound } from 'next/navigation';
import { evidenceFormDefinitions, evidenceFormTypeSchema } from '../../../forms';

export default async function CompanySubmissionDetailPage({
  params,
}: {
  params: Promise<{ orgId: string; formType: string; submissionId: string; locale: string }>;
}) {
  const { orgId, formType, submissionId } = await params;
  const parsedType = evidenceFormTypeSchema.safeParse(formType);

  if (!parsedType.success) {
    notFound();
  }

  const parsedFormType = parsedType.data;
  const formDefinition = evidenceFormDefinitions[parsedFormType];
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
          {
            label: formDefinition.title,
            href: `/${orgId}/documents/${parsedFormType}`,
            props: { render: <Link href={`/${orgId}/documents/${parsedFormType}`} /> },
          },
          { label: 'Submission Details', isCurrent: true },
        ]}
      />
      <PageHeader title={`${formDefinition.title} Submission`} />
      <CompanySubmissionDetailPageClient
        organizationId={orgId}
        formType={parsedFormType}
        submissionId={submissionId}
        isPlatformAdmin={isPlatformAdmin}
        isAuditor={isAuditor}
        isAdminOrOwner={isAdminOrOwner}
      />
    </PageLayout>
  );
}
