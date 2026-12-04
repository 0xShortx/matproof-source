import { PageHeader, PageLayout } from '@matproof/ui';
import { CompanyOverviewCards } from './components/CompanyOverviewCards';

export default async function CompanyPage({ params }: { params: Promise<{ orgId: string; locale: string }> }) {
  const { orgId } = await params;

  return (
    <PageLayout>
      <PageHeader title="Documents" />
      <CompanyOverviewCards organizationId={orgId} />
    </PageLayout>
  );
}
