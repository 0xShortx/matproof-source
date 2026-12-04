import { AppOnboarding } from '@/components/app-onboarding';
import { RiskImportButton } from '@/components/risks/risk-import-button';
import { CreateRiskSheet } from '@/components/sheets/create-risk-sheet';
import { getValidFilters } from '@/lib/data-table';
import { db } from '@db/server';
import { PageHeader, PageLayout } from '@matproof/ui';
import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { cache } from 'react';
import { getRisks } from './data/getRisks';
import { searchParamsCache } from './data/validations';
import { RisksTable } from './RisksTable';

export default async function RiskRegisterPage(props: {
  params: Promise<{ orgId: string }>;
  searchParams: Promise<{
    search: string;
    page: string;
    perPage: string;
    status: string;
    department: string;
    assigneeId: string;
  }>;
}) {
  const { params } = props;
  const { orgId } = await params;

  const searchParams = await props.searchParams;
  const search = searchParamsCache.parse(searchParams);
  const validFilters = getValidFilters(search.filters);

  const searchParamsForTable = {
    ...search,
    filters: validFilters,
  };

  const t = await getTranslations('risks');

  const [risksResult, assignees, onboarding] = await Promise.all([
    getRisks({ orgId, searchParams: searchParamsForTable }),
    getAssignees(orgId),
    db.onboarding.findFirst({
      where: { organizationId: orgId },
      select: { triggerJobId: true },
    }),
  ]);

  const isEmpty = risksResult.data?.length === 0;
  const isDefaultView = search.page === 1 && search.title === '' && validFilters.length === 0;
  const isOnboardingActive = Boolean(onboarding?.triggerJobId);

  // Show AppOnboarding only if empty, default view, AND onboarding is not active
  if (isEmpty && isDefaultView && !isOnboardingActive) {
    return (
      <PageLayout padding="sm" container={false}>
        <PageHeader
        title={t('title')}
        actions={
          <div className="flex gap-2">
            <RiskImportButton />
            <CreateRiskSheet assignees={assignees} />
          </div>
        }
      />
        <AppOnboarding
          title={t('riskManagement')}
          description={t('riskManagementDescription')}
          cta={t('createRisk')}
          imageSrcLight="/onboarding/risk-light.webp"
          imageSrcDark="/onboarding/risk-dark.webp"
          imageAlt="Risk Management"
          sheetName="create-risk-sheet"
          faqs={[
            {
              questionKey: t('faqWhatIsRiskManagement'),
              answerKey: t('faqWhatIsRiskManagementAnswer'),
            },
            {
              questionKey: t('faqWhyImportant'),
              answerKey: t('faqWhyImportantAnswer'),
            },
            {
              questionKey: t('faqKeySteps'),
              answerKey: t('faqKeyStepsAnswer'),
            },
          ]}
        />
      </PageLayout>
    );
  }

  return (
    <PageLayout>
      <PageHeader
        title={t('title')}
        actions={
          <div className="flex gap-2">
            <RiskImportButton />
            <CreateRiskSheet assignees={assignees} />
          </div>
        }
      />
      <RisksTable
        risks={risksResult?.data || []}
        pageCount={risksResult.pageCount}
        assignees={assignees}
        onboardingRunId={onboarding?.triggerJobId ?? null}
        searchParams={searchParamsForTable}
        orgId={orgId}
      />
    </PageLayout>
  );
}

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('navigation');
  return {
    title: t('risks'),
  };
}

const getAssignees = cache(async (orgId: string) => {
  if (!orgId) {
    return [];
  }

  return await db.member.findMany({
    where: {
      organizationId: orgId,
      isActive: true,
      deactivated: false,
      role: {
        notIn: ['employee', 'contractor'],
      },
    },
    include: {
      user: true,
    },
  });
});
