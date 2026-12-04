import { PageHeader, PageLayout } from '@matproof/ui';
import { serverApi } from '@/lib/server-api-client';
import { getTranslations } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { GenerateDocButton } from './components/GenerateDocButton';
import { DeclarationForm } from './components/DeclarationForm';
import { CeMarkingToggle } from './components/CeMarkingToggle';

export default async function DocumentsPage(props: {
  params: Promise<{ orgId: string; aiSystemId: string }>;
}) {
  const { orgId, aiSystemId } = await props.params;
  const t = await getTranslations('aiSystems');

  const systemRes = await serverApi.get(`/v1/ai-systems/${aiSystemId}`, orgId);

  if (!systemRes.data) {
    notFound();
  }

  const system = systemRes.data as any;
  const assessment =
    system.conformityAssessments && system.conformityAssessments.length > 0
      ? system.conformityAssessments[0]
      : null;

  if (!assessment) {
    return (
      <PageLayout>
        <PageHeader
          title={t('documents.title')}
          description={t('documents.pageDescription')}
        />
        <div className="rounded-lg border p-8 text-center">
          <p className="text-muted-foreground">
            {t('documents.noAssessment')}
          </p>
          <p className="mt-2 text-sm text-muted-foreground">
            {t('documents.classifyFirst')}
          </p>
        </div>
      </PageLayout>
    );
  }

  // Fetch documents
  const docsRes = await serverApi.get(
    `/v1/ai-systems/${aiSystemId}/assessments/${assessment.id}/documents`,
    orgId,
  );
  const docsData = docsRes.data as any;

  return (
    <PageLayout>
      <PageHeader
        title={t('documents.title')}
        description={`${system.name} - ${t('documents.pageDescription')}`}
      />

      <div className="space-y-6">
        {/* Technical Documentation Card */}
        <section className="rounded-lg border p-6">
          <div className="mb-4 flex items-start justify-between">
            <div>
              <h3 className="text-base font-semibold">
                {t('documents.technicalDoc')}
              </h3>
              <p className="mt-1 text-sm text-muted-foreground">
                {t('documents.technicalDocDescription')}
              </p>
            </div>
            <span className="rounded-full bg-muted px-2.5 py-0.5 text-xs font-medium">
              Art. 11
            </span>
          </div>

          <GenerateDocButton
            aiSystemId={aiSystemId}
            assessmentId={assessment.id}
            orgId={orgId}
            documentType="technical-doc"
            isGenerated={!!assessment.technicalDocS3Key}
            s3Key={assessment.technicalDocS3Key}
          />
        </section>

        {/* Declaration of Conformity Card */}
        <section className="rounded-lg border p-6">
          <div className="mb-4 flex items-start justify-between">
            <div>
              <h3 className="text-base font-semibold">
                {t('documents.declaration')}
              </h3>
              <p className="mt-1 text-sm text-muted-foreground">
                {t('documents.declarationDescription')}
              </p>
            </div>
            <span className="rounded-full bg-muted px-2.5 py-0.5 text-xs font-medium">
              Art. 47
            </span>
          </div>

          <DeclarationForm
            aiSystemId={aiSystemId}
            assessmentId={assessment.id}
            orgId={orgId}
            isGenerated={assessment.declarationGenerated}
            signatory={assessment.signatory}
            signatoryRole={assessment.signatoryRole}
            standardsApplied={assessment.standardsApplied}
            declarationGeneratedAt={assessment.declarationGeneratedAt}
            place={assessment.placeOfIssue}
            providerAddress={system.providerAddress}
            authorisedRepName={system.authorisedRepName}
            authorisedRepAddress={system.authorisedRepAddress}
            processesPersonalData={system.processesPersonalData}
            systemReference={system.systemReference}
          />
        </section>

        {/* CE Marking */}
        <section className="rounded-lg border p-6">
          <CeMarkingToggle
            aiSystemId={aiSystemId}
            assessmentId={assessment.id}
            orgId={orgId}
            ceMarkingApplied={assessment.ceMarkingApplied}
            ceMarkingAppliedAt={assessment.ceMarkingAppliedAt}
            assessmentPassed={assessment.status === 'passed'}
            declarationGenerated={assessment.declarationGenerated}
          />
        </section>

        {/* Documents list */}
        {docsData && docsData.documents && docsData.documents.length > 0 && (
          <section className="rounded-lg border p-6">
            <h3 className="mb-4 text-base font-semibold">
              {t('documents.allDocuments')}
            </h3>
            <div className="divide-y">
              {docsData.documents.map((doc: any, index: number) => (
                <div key={index} className="flex items-center justify-between py-3">
                  <div>
                    <p className="text-sm font-medium">{doc.name}</p>
                    {doc.generatedAt && (
                      <p className="text-xs text-muted-foreground">
                        {new Date(doc.generatedAt).toLocaleDateString()}
                      </p>
                    )}
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="rounded-full bg-muted px-2 py-0.5 text-xs capitalize">
                      {doc.type.replace(/_/g, ' ')}
                    </span>
                    {doc.downloadUrl && (
                      <a
                        href={doc.downloadUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-xs font-medium text-primary hover:underline"
                      >
                        {t('documents.download')}
                      </a>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {docsData?.declarationSignatures?.length > 0 && (
          <section className="rounded-lg border p-6">
            <h3 className="mb-4 text-base font-semibold">
              {t('documents.signatureRecord')}
            </h3>
            <div className="divide-y">
              {docsData.declarationSignatures.map((sig: any) => (
                <div key={sig.id} className="py-3 text-sm">
                  <p className="font-medium">
                    {sig.signerName || t('documents.unknownSigner')}
                    <span className="ml-2 text-xs uppercase text-muted-foreground">
                      {sig.algorithm}
                    </span>
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {new Date(sig.signedAt).toLocaleString()}
                  </p>
                  <p className="mt-1 break-all font-mono text-xs text-muted-foreground">
                    SHA-256: {sig.payloadHash}
                  </p>
                </div>
              ))}
            </div>
          </section>
        )}
      </div>
    </PageLayout>
  );
}
