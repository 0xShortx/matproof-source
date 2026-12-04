import { Breadcrumb } from "@matproof/design-system";
import { CompanySubmissionWizard } from '@/app/[locale]/(app)/[orgId]/documents/components/CompanySubmissionWizard';
import { conciseFormDescriptions } from '@/app/[locale]/(app)/[orgId]/documents/form-descriptions';
import { PageHeader, PageLayout, Text } from '@matproof/ui';
import { Link } from '@/i18n/navigation';
import { notFound } from 'next/navigation';
import { evidenceFormDefinitions, evidenceFormTypeSchema } from '../../forms';

export default async function NewCompanySubmissionPage({
  params,
}: {
  params: Promise<{ orgId: string; formType: string; locale: string }>;
}) {
  const { orgId, formType } = await params;
  const parsedType = evidenceFormTypeSchema.safeParse(formType);

  if (!parsedType.success) {
    notFound();
  }

  const parsedFormType = parsedType.data;
  const formDefinition = evidenceFormDefinitions[parsedFormType];

  // An integration writes these. A blank form would record a snapshot that was
  // never taken, which is exactly the kind of evidence an auditor throws out.
  if (formDefinition.systemManaged) {
    notFound();
  }

  return (
    <PageLayout>
      <Breadcrumb
        items={[
          {
            label: 'Documents',
            href: `/${orgId}/documents`,
            props: { render: <Link href={`/${orgId}/documents`} /> },
          },
          {
            label: formDefinition.title,
            href: `/${orgId}/documents/${parsedFormType}`,
            props: { render: <Link href={`/${orgId}/documents/${parsedFormType}`} /> },
          },
          { label: 'New Submission', isCurrent: true },
        ]}
      />
      <PageHeader title={`New ${formDefinition.title} Submission`} />
      <div className="space-y-6">
        <Text variant="muted">
          {conciseFormDescriptions[parsedFormType] ?? formDefinition.description}
        </Text>
        <CompanySubmissionWizard organizationId={orgId} formType={parsedFormType} />
      </div>
    </PageLayout>
  );
}
