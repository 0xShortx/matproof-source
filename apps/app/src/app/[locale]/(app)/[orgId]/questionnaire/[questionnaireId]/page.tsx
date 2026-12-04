import PageWithBreadcrumb from '@/components/pages/PageWithBreadcrumb';
import { auth } from '@/utils/auth';
import { headers } from 'next/headers';
import { notFound } from 'next/navigation';
import {
  SAMPLE_QUESTIONNAIRE_FILE_TYPE,
  SAMPLE_QUESTIONNAIRE_FILENAME,
} from '../lib/sample-questionnaire';
import { getQuestionnaireById } from './data/queries';
import { QuestionnaireDetailClient } from './components/QuestionnaireDetailClient';

export default async function QuestionnaireDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ questionnaireId: string; orgId: string }>;
  searchParams: Promise<{ autofill?: string | string[] }>;
}) {
  const { questionnaireId, orgId } = await params;
  const { autofill } = await searchParams;

  const session = await auth.api.getSession({
    headers: await headers(),
  });

  if (!session?.user?.id || !session?.session?.activeOrganizationId) {
    return notFound();
  }

  const organizationId = session.session.activeOrganizationId;

  if (organizationId !== orgId) {
    return notFound();
  }

  const questionnaire = await getQuestionnaireById(questionnaireId, organizationId);

  if (!questionnaire) {
    return notFound();
  }

  // The built-in sample starts answering on its own the first time it opens
  // (?autofill=1 from SampleQuestionnaireCard). Only while no question has an
  // answer yet, so a later visit or a refresh never re-runs it.
  const isSample =
    questionnaire.filename === SAMPLE_QUESTIONNAIRE_FILENAME &&
    questionnaire.s3Key === '' &&
    questionnaire.fileType === SAMPLE_QUESTIONNAIRE_FILE_TYPE;
  const autoFillOnOpen =
    autofill === '1' &&
    isSample &&
    questionnaire.questions.every(
      (q) => q.status === 'untouched' && (!q.answer || q.answer.trim().length === 0),
    );

  return (
    <PageWithBreadcrumb
      breadcrumbs={[
        { label: 'Overview', href: `/${organizationId}/questionnaire` },
        { label: questionnaire.filename, current: true },
      ]}
    >
      <QuestionnaireDetailClient
        questionnaireId={questionnaireId}
        organizationId={organizationId}
        initialQuestions={questionnaire.questions}
        filename={questionnaire.filename}
        autoFillOnOpen={autoFillOnOpen}
      />
    </PageWithBreadcrumb>
  );
}

