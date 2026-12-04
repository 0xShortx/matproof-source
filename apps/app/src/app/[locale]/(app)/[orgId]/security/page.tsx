import { PageHeader, PageLayout } from '@matproof/ui';
import {
  Bot,
  ClipboardCheck,
  Cloud,
  Crosshair,
  Download,
  FileSearch,
  Shield,
  ShieldAlert,
  ShieldCheck,
  Store,
} from 'lucide-react';
import { db } from '@db/server';
import { hasModule, type ModuleKey } from '@matproof/db';
import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { SecurityHubCard, type SecurityCardStatus } from './components/SecurityHubCard';

interface SubmoduleSpec {
  id: string;
  status: SecurityCardStatus;
  href?: (orgId: string) => string;
  icon: React.ComponentType<{ size?: number; className?: string }>;
  /**
   * Module entitlement required to see this card. Undefined = always shown
   * (utility). Cards are hidden entirely when the org hasn't booked the module
   * — the module's own page handles any upsell CTA.
   */
  moduleKey?: ModuleKey;
}

// Order = launch sequence. Pentest + Threat Catalog are live; the rest
// land per ~/.claude/plans/2026-05-06-security-module-expansion.md.
const SUBMODULES: SubmoduleSpec[] = [
  {
    id: 'pentest',
    status: 'live',
    href: (orgId) => `/${orgId}/security/penetration-tests`,
    icon: ShieldCheck,
    moduleKey: 'pentest',
  },
  {
    id: 'cloudPosture',
    status: 'live',
    href: (orgId) => `/${orgId}/security/cloud-posture`,
    icon: Cloud,
    moduleKey: 'cloud-posture',
  },
  {
    id: 'scenarios',
    status: 'live',
    href: (orgId) => `/${orgId}/security/scenarios`,
    icon: Crosshair,
    moduleKey: 'threat-led-testing',
  },
  // ictThirdParties (DORA ICT register) + Assets/Threat Catalog/etc. are
  // Compliance concepts — surfaced in the Compliance area, not the security hub.
  {
    id: 'exports',
    status: 'live',
    href: (orgId) => `/${orgId}/security/exports`,
    icon: Download,
  },
  { id: 'threatModeling', status: 'coming-soon', icon: Shield },
  { id: 'designReviews', status: 'coming-soon', icon: FileSearch },
  { id: 'vulnManagement', status: 'coming-soon', icon: ShieldAlert },
  { id: 'aiRisk', status: 'coming-soon', icon: Bot },
  { id: 'privacy', status: 'coming-soon', icon: ClipboardCheck },
  { id: 'vendorSecurity', status: 'coming-soon', icon: Store },
];

export default async function SecurityHubPage({
  params,
}: {
  params: Promise<{ locale: string; orgId: string }>;
}) {
  const { orgId } = await params;
  const t = await getTranslations('securityHub');

  // Shipped submodules only (coming-soon = roadmap, never rendered). A gated
  // add-on the org has booked shows as 'live' (clickable); one it hasn't booked
  // shows as 'available' with a sales-assisted "contact us" CTA — not hidden, so
  // customers can discover + request it. Utilities (no moduleKey) are always
  // live. Booked cards sort before available ones.
  const shipped = SUBMODULES.filter((sub) => sub.status === 'live');
  const entitled = await Promise.all(
    shipped.map((sub) =>
      sub.moduleKey ? hasModule(db, orgId, sub.moduleKey) : Promise.resolve(true),
    ),
  );
  const cards = shipped
    .map((sub, i) => ({
      sub,
      effectiveStatus: (!sub.moduleKey || entitled[i]
        ? 'live'
        : 'available') as SecurityCardStatus,
    }))
    .sort(
      (a, b) =>
        Number(a.effectiveStatus === 'available') -
        Number(b.effectiveStatus === 'available'),
    );

  return (
    <PageLayout>
      <PageHeader title={t('title')} description={t('description')} />
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
        {cards.map(({ sub, effectiveStatus }) => (
          <SecurityHubCard
            key={sub.id}
            title={t(`submodules.${sub.id}.title`)}
            description={t(`submodules.${sub.id}.description`)}
            icon={sub.icon}
            status={effectiveStatus}
            href={sub.href?.(orgId)}
            liveLabel={t('badges.live')}
            availableLabel={t('badges.available')}
            comingSoonLabel={t('badges.comingSoon')}
            comingSoonText={t(`submodules.${sub.id}.comingSoon`)}
            contactLabel={t('badges.contactToEnable')}
          />
        ))}
      </div>
    </PageLayout>
  );
}

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('securityHub');
  return { title: t('title') };
}
