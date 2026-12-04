import { PageHeader, PageLayout } from '@matproof/ui';

export default function Loading() {
  return <PageLayout header={<PageHeader title="People" />} loading={true} />;
}
