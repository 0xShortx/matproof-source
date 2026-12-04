import { PageHeader, PageLayout, Skeleton, Stack } from '@matproof/ui';

export default function Loading() {
  return (
    <PageLayout>
      <PageHeader title="Findings" />
      <Stack gap="md">
        <Skeleton className="h-10 w-full" />
        {Array.from({ length: 8 }).map((_, i) => (
          <Skeleton key={i} className="h-12 w-full" />
        ))}
      </Stack>
    </PageLayout>
  );
}
