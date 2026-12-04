import { PageHeader, PageLayout } from '@matproof/ui';

export default function Loading() {
  return (
    <PageLayout loading header={<PageHeader title="Controls" />} padding="default" />
  );
}
