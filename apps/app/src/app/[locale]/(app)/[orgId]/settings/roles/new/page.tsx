import { Breadcrumb } from "@matproof/design-system";
import { PageHeader, PageLayout } from '@matproof/ui';
import type { Metadata } from 'next';
import { Link } from '@/i18n/navigation';
import { NewRoleForm } from './components/NewRoleForm';

export default async function NewRolePage({
  params,
}: {
  params: Promise<{ orgId: string }>;
}) {
  const { orgId } = await params;

  return (
    <PageLayout>
      <Breadcrumb
        items={[
          {
            label: 'Roles',
            href: `/${orgId}/settings/roles`,
            props: { render: <Link href={`/${orgId}/settings/roles`} /> },
          },
          { label: 'Create Role', isCurrent: true },
        ]}
      />
      <PageHeader title="Create Custom Role" />
      <NewRoleForm orgId={orgId} />
    </PageLayout>
  );
}

export const metadata: Metadata = {
  title: 'Create Custom Role',
};
