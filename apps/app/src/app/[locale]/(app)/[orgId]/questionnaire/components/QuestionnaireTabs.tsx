'use client';

import { AppOnboarding } from '@/components/app-onboarding';
import { PageHeader, PageLayout, Text } from '@matproof/ui';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@matproof/ui';
import { useTranslations } from 'next-intl';
import { AdditionalDocumentsSection } from '../knowledge-base/additional-documents/components';
import { KnowledgeBaseHeader } from '../knowledge-base/components/KnowledgeBaseHeader';
import { ContextSection } from '../knowledge-base/context/components';
import type {
  getContextEntries,
  getKnowledgeBaseDocuments,
  getManualAnswers,
  getPublishedPolicies,
} from '../knowledge-base/data/queries';
import { ManualAnswersSection } from '../knowledge-base/manual-answers/components';
import { PublishedPoliciesSection } from '../knowledge-base/published-policies/components';
import { SOAFrameworkTable } from '../soa/components/SOAFrameworkTable';
import { QuestionnaireOverview } from '../start_page/components';
import type { getQuestionnaires } from '../start_page/data/queries';
import type { PublishGate } from '../lib/publish-gate';
import { PublishCorePoliciesCard } from './PublishCorePoliciesCard';

// Use type inference from SOAFrameworkTable props
type SOAFrameworkTableProps = Parameters<typeof SOAFrameworkTable>[0];

interface SOAData {
  framework: SOAFrameworkTableProps['framework'];
  configuration: SOAFrameworkTableProps['configuration'];
  document: SOAFrameworkTableProps['document'];
  isFullyRemote: boolean;
  canApprove: boolean;
  approver: SOAFrameworkTableProps['approver'];
  isPendingApproval: boolean;
  canCurrentUserApprove: boolean;
  currentMemberId: string | null;
  ownerAdminMembers: SOAFrameworkTableProps['ownerAdminMembers'];
}

interface QuestionnaireTabsProps {
  organizationId: string;
  // Questionnaires tab
  questionnaires: Awaited<ReturnType<typeof getQuestionnaires>>;
  hasPublishedPolicies: boolean;
  /** State of "Publish core policies and continue" on the empty state. */
  publishGate: PublishGate;
  // SOA tab (conditional)
  showSOATab: boolean;
  soaData?: SOAData | null;
  soaError?: string | null;
  // Knowledge Base tab
  policies: Awaited<ReturnType<typeof getPublishedPolicies>>;
  contextEntries: Awaited<ReturnType<typeof getContextEntries>>;
  manualAnswers: Awaited<ReturnType<typeof getManualAnswers>>;
  documents: Awaited<ReturnType<typeof getKnowledgeBaseDocuments>>;
}

export function QuestionnaireTabs({
  organizationId,
  questionnaires,
  hasPublishedPolicies,
  publishGate,
  showSOATab,
  soaData,
  soaError,
  policies,
  contextEntries,
  manualAnswers,
  documents,
}: QuestionnaireTabsProps) {
  const t = useTranslations('questionnaire');

  // Show onboarding if no published policies exist
  if (!hasPublishedPolicies) {
    return (
      <PageLayout header={<PageHeader title={t('questionnaires')} />}>
        <PublishCorePoliciesCard organizationId={organizationId} gate={publishGate} />
        <AppOnboarding
          title={t('securityQuestionnaire')}
          description={t('questionnaireOnboardingDescription')}
          // No CTA here: PublishCorePoliciesCard above is the one action.
          imageSrcLight="/questionaire/questionnaire-onboarding.svg"
          imageSrcDark="/questionaire/questionnaire-onboarding.svg"
          imageAlt={t('securityQuestionnaire')}
          faqs={[
            {
              questionKey: t('faqWhatIsQuestionnaire'),
              answerKey: t('faqWhatIsQuestionnaireAnswer'),
            },
            {
              questionKey: t('faqWhyPublishedPolicies'),
              answerKey: t('faqWhyPublishedPoliciesAnswer'),
            },
            {
              questionKey: t('faqHowDoesItWork'),
              answerKey: t('faqHowDoesItWorkAnswer'),
            },
          ]}
        />
      </PageLayout>
    );
  }

  return (
    <Tabs defaultValue="questionnaires">
      <PageLayout
        header={
          <PageHeader
            title={t('questionnaires')}
            tabs={
              <TabsList>
                <TabsTrigger value="questionnaires">{t('securityQuestionnaire')}</TabsTrigger>
                {showSOATab && <TabsTrigger value="soa">{t('statementOfApplicability')}</TabsTrigger>}
                <TabsTrigger value="knowledge-base">{t('knowledgeBase')}</TabsTrigger>
              </TabsList>
            }
          />
        }
      >
        {/* Questionnaires Tab */}
        <TabsContent value="questionnaires">
          <QuestionnaireOverview questionnaires={questionnaires} />
        </TabsContent>

        {/* SOA Tab (conditional) */}
        {showSOATab && (
          <TabsContent value="soa">
            {soaError ? (
              <div className="flex flex-col gap-8">
                <div className="flex flex-col gap-2">
                  <h2 className="text-lg font-semibold text-foreground lg:text-xl">
                    {t('statementOfApplicability')}
                  </h2>
                  <Text variant="muted" size="sm">
                    {t('soaDescription')}
                  </Text>
                </div>
                <div className="flex items-center justify-center rounded-lg border py-12">
                  <Text variant="muted">{soaError}</Text>
                </div>
              </div>
            ) : soaData ? (
              <div className="flex flex-col gap-8">
                <div className="flex flex-col gap-2">
                  <h2 className="text-lg font-semibold text-foreground lg:text-xl">
                    {t('statementOfApplicability')}
                  </h2>
                  <Text variant="muted" size="sm">
                    {t('soaDescription')}
                  </Text>
                </div>
                <SOAFrameworkTable
                  framework={soaData.framework}
                  configuration={soaData.configuration}
                  document={soaData.document}
                  organizationId={organizationId}
                  isFullyRemote={soaData.isFullyRemote}
                  canApprove={soaData.canApprove}
                  approver={soaData.approver as Parameters<typeof SOAFrameworkTable>[0]['approver']}
                  isPendingApproval={soaData.isPendingApproval}
                  canCurrentUserApprove={soaData.canCurrentUserApprove}
                  currentMemberId={soaData.currentMemberId}
                  ownerAdminMembers={
                    soaData.ownerAdminMembers as Parameters<
                      typeof SOAFrameworkTable
                    >[0]['ownerAdminMembers']
                  }
                />
              </div>
            ) : (
              <div className="flex flex-col gap-8">
                <div className="flex flex-col gap-2">
                  <h2 className="text-lg font-semibold text-foreground lg:text-xl">
                    {t('statementOfApplicability')}
                  </h2>
                  <Text variant="muted" size="sm">
                    {t('soaDescription')}
                  </Text>
                </div>
                <div className="flex items-center justify-center py-12">
                  <div className="h-6 w-6 animate-spin rounded-full border-2 border-muted-foreground border-t-transparent" />
                </div>
              </div>
            )}
          </TabsContent>
        )}

        {/* Knowledge Base Tab */}
        <TabsContent value="knowledge-base">
          <KnowledgeBaseHeader organizationId={organizationId} />
          <div className="mt-6 flex flex-col gap-6">
            {/* Published Policies and Context Sections - Side by Side */}
            <div className="grid grid-cols-1 items-stretch gap-6 lg:grid-cols-2">
              <PublishedPoliciesSection policies={policies} />
              <ContextSection contextEntries={contextEntries} />
            </div>
            {/* Manual Answers Section */}
            <ManualAnswersSection manualAnswers={manualAnswers} />
            {/* Additional Documents Section */}
            <AdditionalDocumentsSection organizationId={organizationId} documents={documents} />
          </div>
        </TabsContent>
      </PageLayout>
    </Tabs>
  );
}
