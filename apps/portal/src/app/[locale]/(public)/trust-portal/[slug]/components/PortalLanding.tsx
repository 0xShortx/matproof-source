'use client';

import { useTranslations } from 'next-intl';
import { FileText, Lock } from 'lucide-react';
import { TrustShell } from '../../../components/TrustShell';
import { FrameworkBadges } from '../../../components/FrameworkBadges';
import { RequestAccessForm } from './RequestAccessForm';
import { ReclaimAccessForm } from './ReclaimAccessForm';
import { FaqSection } from './FaqSection';
import type { PortalInfo, FaqItem } from '../../../types/trust';

interface PortalLandingProps {
  slug: string;
  portalInfo: PortalInfo;
  faqs: FaqItem[] | null;
}

export function PortalLanding({ slug, portalInfo, faqs }: PortalLandingProps) {
  const t = useTranslations('trust');

  return (
    <TrustShell
      organizationName={portalInfo.organizationName}
      primaryColor={portalInfo.primaryColor}
    >
      {/* Hero */}
      <div className="space-y-4 pb-8">
        <h1 className="text-3xl font-bold tracking-tight">
          {t('trustCenter', { organization: portalInfo.organizationName })}
        </h1>
        <p className="text-muted-foreground text-lg max-w-2xl">
          {t('trustCenterDescription')}
        </p>
      </div>

      {/* Framework Badges */}
      {portalInfo.frameworks.length > 0 && (
        <div className="pb-8">
          <h2 className="text-sm font-medium text-muted-foreground mb-3">
            {t('complianceFrameworks')}
          </h2>
          <FrameworkBadges frameworks={portalInfo.frameworks} />
        </div>
      )}

      {/* Published policies: titles only, content needs approved access */}
      {portalInfo.publishedPolicies && portalInfo.publishedPolicies.length > 0 && (
        <div className="pb-8" data-testid="trust-published-policies">
          <h2 className="text-sm font-medium text-muted-foreground mb-1">
            {t('publishedPolicies.title')}
          </h2>
          <p className="text-muted-foreground text-xs mb-3 flex items-center gap-1.5">
            <Lock className="h-3.5 w-3.5" />
            {t('publishedPolicies.hint')}
          </p>
          <ul className="grid gap-2 sm:grid-cols-2">
            {portalInfo.publishedPolicies.map((policy) => (
              <li
                key={policy.id}
                className="flex items-center gap-2 rounded-lg border bg-card px-3 py-2 text-sm"
              >
                <FileText className="h-4 w-4 shrink-0 text-muted-foreground" />
                <span className="truncate">{policy.name}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* FAQs above the form, so a buyer sees the answers first */}
      {faqs && faqs.length > 0 && (
        <div className="pb-8">
          <FaqSection faqs={faqs} />
        </div>
      )}

      {/* Request Access Form */}
      <div className="grid gap-8 lg:grid-cols-5">
        <div className="lg:col-span-3">
          <RequestAccessForm
            slug={slug}
            organizationName={portalInfo.organizationName}
          />
        </div>
        <div className="lg:col-span-2">
          <ReclaimAccessForm slug={slug} />
        </div>
      </div>

    </TrustShell>
  );
}
