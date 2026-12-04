'use client';

import { OnboardingLoadingAnimation } from '@/components/onboarding-loading-animation';
import { useTranslations } from 'next-intl';

export function RisksLoadingAnimation() {
  const t = useTranslations('risks');
  return (
    <OnboardingLoadingAnimation
      itemType="risks"
      title={t('aiWorkingOnRisks')}
      description={t('aiWorkingOnRisksDescription')}
    />
  );
}
