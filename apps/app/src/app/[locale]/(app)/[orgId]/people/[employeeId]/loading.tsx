import Loader from '@/components/ui/loader';
import { PageHeader, PageLayout } from '@matproof/ui';

export default function Loading() {
  return (
    <PageLayout loading header={<PageHeader title="Employee" />} padding="default">
      <Loader />
    </PageLayout>
  );
}
