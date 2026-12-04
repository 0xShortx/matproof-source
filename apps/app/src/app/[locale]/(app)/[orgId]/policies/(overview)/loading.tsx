import { PageHeader, PageLayout } from '@matproof/ui';

export default function Loading() {
  return (
    <PageLayout
      loading
      padding="default"
      header={<PageHeader title="Policies" />}
    />
  );
}
