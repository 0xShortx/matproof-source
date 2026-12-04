import { AppOnboarding } from '@/components/app-onboarding';
import { getServersideSession } from '@/lib/get-session';
import { SecondaryMenu } from '@matproof/ui/secondary-menu';
import { db } from '@db/server';
import { getTranslations } from 'next-intl/server';
import { headers } from 'next/headers';
import { Suspense, cache } from 'react';
import { CreateVendorSheet } from '../components/create-vendor-sheet';

export default async function Layout({ children }: { children: React.ReactNode }) {
  const {
    session: { activeOrganizationId },
  } = await getServersideSession({
    headers: await headers(),
  });

  const t = await getTranslations('vendors');
  const tc = await getTranslations('common');
  const orgId = activeOrganizationId;
  const overview = await getVendorOverview();
  const assignees = await getAssignees();

  if (overview?.vendors === 0) {
    return (
      <div className="m-auto max-w-[1200px]">
        <Suspense fallback={<div>{tc('loading')}</div>}>
          <div className="mt-8">
            <AppOnboarding
              title={t('vendorManagement')}
              description={t('vendorManagementOnboardingDescription')}
              cta={t('addVendorCta')}
              imageSrcDark="/onboarding/vendor-management.webp"
              imageSrcLight="/onboarding/vendor-management-light.webp"
              imageAlt={t('vendorManagement')}
              sheetName="createVendorSheet"
              faqs={[
                {
                  questionKey: t('faqWhatIsVendorManagement'),
                  answerKey: t('faqWhatIsVendorManagementAnswer'),
                },
                {
                  questionKey: t('faqWhyIsVendorManagementImportant'),
                  answerKey: t('faqWhyIsVendorManagementImportantAnswer'),
                },
                {
                  questionKey: t('faqKeyStepsInVendorManagement'),
                  answerKey: t('faqKeyStepsInVendorManagementAnswer'),
                },
              ]}
            />
            {orgId && <CreateVendorSheet assignees={assignees} organizationId={orgId} />}
          </div>
        </Suspense>
      </div>
    );
  }

  return (
    <div className="m-auto max-w-[1200px]">
      <Suspense fallback={<div>{tc('loading')}</div>}>
        <SecondaryMenu
          items={[
            {
              path: `/${orgId}/vendors`,
              label: t('overview'),
            },
            {
              path: `/${orgId}/vendors/register`,
              label: t('title'),
            },
          ]}
        />

        <div>{children}</div>
      </Suspense>
    </div>
  );
}

const getAssignees = cache(async () => {
  const {
    session: { activeOrganizationId },
  } = await getServersideSession({
    headers: await headers(),
  });

  if (!activeOrganizationId) {
    return [];
  }

  const assignees = await db.member.findMany({
    where: {
      organizationId: activeOrganizationId,
      role: {
        notIn: ['employee', 'contractor'],
      },
      deactivated: false,
    },
    include: {
      user: true,
    },
  });

  return assignees;
});

const getVendorOverview = cache(async () => {
  const {
    session: { activeOrganizationId },
  } = await getServersideSession({
    headers: await headers(),
  });

  const orgId = activeOrganizationId;

  if (!orgId) {
    return { vendors: 0 };
  }

  return await db.$transaction(async (tx) => {
    const [vendors] = await Promise.all([
      tx.vendor.count({
        where: { organizationId: orgId },
      }),
    ]);

    return {
      vendors,
    };
  });
});
