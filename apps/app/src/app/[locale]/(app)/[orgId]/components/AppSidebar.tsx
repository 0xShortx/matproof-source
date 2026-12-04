'use client';

import {
  Analytics,
  Asset,
  Bookmark,
  Bot,
  Building,
  Chemistry,
  Checkmark,
  Dashboard,
  DataStructured,
  Document,
  DocumentAdd,
  DocumentDownload,
  Gift,
  Group,
  Integration,
  ListChecked,
  Notebook,
  Policy,
  Product,
  Report,
  Security,
  ShoppingBag,
  Task,
  TaskComplete,
  Time,
  Warning,
  WarningAlt,
  Book,
  ChevronDown,
} from '@carbon/icons-react';
import type { Organization } from '@db';
import { Link, usePathname } from '@/i18n/navigation';
import { AppShellNav, AppShellNavItem } from '@matproof/ui';
import { cn } from '@matproof/ui/cn';
import { useTranslations } from 'next-intl';
import { useState } from 'react';

interface NavItem {
  id: string;
  path: string;
  name: string;
  icon: React.ReactNode;
  hidden?: boolean;
  section?: string;
  // Framework-scoped: item is shown only if the org has ≥1 of these
  // frameworks active. Omit → universal (always shown).
  frameworks?: string[];
}

interface SectionConfig {
  collapsible: boolean;
  defaultOpen: boolean;
}

interface AppSidebarProps {
  organization: Organization;
  isQuestionnaireEnabled: boolean;
  isTrustNdaEnabled: boolean;
  hasAuditorRole: boolean;
  isOnlyAuditor: boolean;
  // Names of the org's active FrameworkInstances (e.g. "NIS 2", "ISO 27001").
  activeFrameworks: string[];
}

export function AppSidebar({
  organization,
  isQuestionnaireEnabled,
  isTrustNdaEnabled,
  hasAuditorRole,
  isOnlyAuditor,
  activeFrameworks,
}: AppSidebarProps) {
  const pathname = usePathname() ?? '';
  const t = useTranslations('navigation');

  // Sections that are always open vs collapsible (collapsed by default)
  const sectionConfig: Record<string, SectionConfig> = {
    compliance: { collapsible: false, defaultOpen: true },
    riskOperations: { collapsible: false, defaultOpen: true },
    regulatory: { collapsible: true, defaultOpen: false },
    tools: { collapsible: true, defaultOpen: false },
    auditReporting: { collapsible: true, defaultOpen: false },
    resources: { collapsible: true, defaultOpen: false },
  };

  const [openSections, setOpenSections] = useState<Record<string, boolean | undefined>>(() => {
    const initial: Record<string, boolean | undefined> = {};
    for (const [key, config] of Object.entries(sectionConfig)) {
      // Collapsible sections start as undefined (auto-expand if active)
      initial[key] = config.collapsible ? undefined : true;
    }
    return initial;
  });

  const toggleSection = (section: string) => {
    setOpenSections((prev) => {
      const current = prev[section] ?? (activeSection === section);
      return { ...prev, [section]: !current };
    });
  };

  const navItems: NavItem[] = [
    // ── COMPLIANCE ──
    {
      id: 'frameworks',
      path: `/${organization.id}/frameworks`,
      name: t('overview'),
      icon: <Dashboard className="size-4" />,
      section: 'compliance',
    },
    {
      id: 'controls',
      path: `/${organization.id}/controls`,
      name: t('controls'),
      icon: <Security className="size-4" />,
      hidden: !organization.advancedModeEnabled,
      section: 'compliance',
    },
    {
      id: 'policies',
      path: `/${organization.id}/policies`,
      name: t('policies'),
      icon: <Policy className="size-4" />,
      section: 'compliance',
    },
    {
      id: 'tasks',
      path: `/${organization.id}/tasks`,
      name: t('evidence'),
      icon: <ListChecked className="size-4" />,
      section: 'compliance',
    },
    {
      id: 'documents',
      path: `/${organization.id}/documents`,
      name: t('documents'),
      icon: <DocumentAdd className="size-4" />,
      section: 'compliance',
    },

    // ── RISK & OPERATIONS ──
    {
      id: 'people',
      path: `/${organization.id}/people/all`,
      name: t('people'),
      icon: <Group className="size-4" />,
      section: 'riskOperations',
    },
    {
      id: 'risk',
      path: `/${organization.id}/risk`,
      name: t('risks'),
      icon: <Warning className="size-4" />,
      section: 'riskOperations',
    },
    {
      id: 'vendors',
      path: `/${organization.id}/vendors`,
      name: t('vendors'),
      icon: <ShoppingBag className="size-4" />,
      section: 'riskOperations',
    },
    {
      id: 'incidents',
      path: `/${organization.id}/incidents`,
      name: t('incidents'),
      icon: <WarningAlt className="size-4" />,
      section: 'riskOperations',
    },
    {
      // Asset register is multi-framework (ISO 27001 A.5.9, SOC 2, DORA Art.8,
      // BSI Schutzbedarf). Label is just "Assets" except for BSI orgs, where
      // the BSI-specific Schutzbedarf (protection-needs) layer applies — so
      // only they see "& Schutzbedarf". (Schutzbedarf is a BSI-only concept.)
      id: 'assets',
      path: `/${organization.id}/assets`,
      name: activeFrameworks.includes('BSI IT-Grundschutz')
        ? `${t('assets')} & Schutzbedarf`
        : t('assets'),
      icon: <Asset className="size-4" />,
      section: 'riskOperations',
      frameworks: ['BSI IT-Grundschutz', 'ISO 27001', 'SOC 2', 'DORA'],
    },
    {
      // BSI-only: Informationsverbund is a Grundschutz concept.
      id: 'information-domains',
      path: `/${organization.id}/information-domains`,
      name: t('informationDomains'),
      icon: <Building className="size-4" />,
      section: 'riskOperations',
      frameworks: ['BSI IT-Grundschutz'],
    },
    {
      // BSI-only: Gefährdungskatalog.
      id: 'threat-catalog',
      path: `/${organization.id}/threat-catalog`,
      name: t('threatCatalog'),
      icon: <Notebook className="size-4" />,
      section: 'riskOperations',
      frameworks: ['BSI IT-Grundschutz'],
    },
    {
      // BSI-only: IT-Grundschutz-Kompendium.
      id: 'bsi-kompendium',
      path: `/${organization.id}/bsi-kompendium`,
      name: t('bsiKompendium'),
      icon: <Bookmark className="size-4" />,
      section: 'riskOperations',
      frameworks: ['BSI IT-Grundschutz'],
    },

    // ── REGULATORY (collapsible) ──
    {
      id: 'ai-systems',
      path: `/${organization.id}/ai-systems`,
      name: t('aiSystems'),
      icon: <Bot className="size-4" />,
      section: 'regulatory',
      frameworks: ['EU AI Act'],
    },
    {
      id: 'csrd',
      path: `/${organization.id}/csrd`,
      name: t('csrd'),
      icon: <DataStructured className="size-4" />,
      section: 'regulatory',
      frameworks: ['CSRD Supply Chain'],
    },
    {
      id: 'products',
      path: `/${organization.id}/products`,
      name: t('products'),
      icon: <Product className="size-4" />,
      section: 'regulatory',
      frameworks: ['Cyber Resilience Act'],
    },

    // ── TOOLS (collapsible) ──
    {
      id: 'questionnaire',
      path: `/${organization.id}/questionnaire`,
      name: t('questionnaire'),
      icon: <Document className="size-4" />,
      hidden: !isQuestionnaireEnabled,
      section: 'tools',
    },
    {
      id: 'tests',
      path: `/${organization.id}/cloud-tests`,
      name: t('cloudTests'),
      icon: <Chemistry className="size-4" />,
      section: 'tools',
    },
    {
      id: 'integrations',
      path: `/${organization.id}/integrations`,
      name: t('integrations'),
      icon: <Integration className="size-4" />,
      hidden: isOnlyAuditor,
      section: 'tools',
    },
    {
      id: 'trust',
      path: `/${organization.id}/trust`,
      name: t('trust'),
      icon: <Task className="size-4" />,
      section: 'tools',
    },

    // ── AUDIT & REPORTING (collapsible) ──
    {
      id: 'findings',
      path: `/${organization.id}/findings`,
      name: t('findings'),
      icon: <WarningAlt className="size-4" />,
      section: 'auditReporting',
    },
    {
      id: 'audit-dashboard',
      path: `/${organization.id}/audit-dashboard`,
      name: t('auditDashboard'),
      icon: <Analytics className="size-4" />,
      hidden: !organization.advancedModeEnabled,
      section: 'auditReporting',
    },
    {
      id: 'audit-programs',
      path: `/${organization.id}/audit-programs`,
      name: t('auditPrograms'),
      icon: <Checkmark className="size-4" />,
      section: 'auditReporting',
    },
    {
      id: 'audit-reports',
      path: `/${organization.id}/audit-reports`,
      name: t('auditReports'),
      icon: <Report className="size-4" />,
      section: 'auditReporting',
    },
    {
      id: 'audit-trail',
      path: `/${organization.id}/audit-trail`,
      name: t('auditTrail'),
      icon: <Time className="size-4" />,
      section: 'auditReporting',
    },
    {
      id: 'auditor',
      path: `/${organization.id}/auditor`,
      name: t('auditorView'),
      icon: <TaskComplete className="size-4" />,
      hidden: !hasAuditorRole,
      section: 'auditReporting',
    },

    // ── RESOURCES (collapsible) ──
    {
      id: 'knowledge-base',
      path: `/${organization.id}/knowledge-base`,
      name: t('knowledgeBase'),
      icon: <Book className="size-4" />,
      section: 'resources',
    },
    {
      id: 'resources',
      path: `/${organization.id}/resources`,
      name: t('resources'),
      icon: <DocumentDownload className="size-4" />,
      section: 'resources',
    },
    {
      id: 'referrals',
      path: `/${organization.id}/referrals`,
      name: t('referrals'),
      icon: <Gift className="size-4" />,
      section: 'resources',
    },
  ];

  const sectionLabels: Record<string, string> = {
    compliance: t('sectionCompliance'),
    auditReporting: t('sectionAuditReporting'),
    riskOperations: t('sectionRiskOperations'),
    regulatory: t('sectionRegulatory'),
    tools: t('sectionTools'),
    resources: t('sectionResources'),
  };

  const isPathActive = (itemPath: string) => {
    const itemPathParts = itemPath.split('/').filter(Boolean);
    const itemBaseSegment = itemPathParts.length > 1 ? itemPathParts[1] : '';

    const currentPathParts = pathname.split('/').filter(Boolean);
    const currentBaseSegment = currentPathParts.length > 1 ? currentPathParts[1] : '';

    if (itemPath === `/${organization.id}` || itemPath === `/${organization.id}/implementation`) {
      return (
        pathname === `/${organization.id}` ||
        pathname?.startsWith(`/${organization.id}/implementation`)
      );
    }

    return itemBaseSegment === currentBaseSegment;
  };

  const visibleItems = navItems.filter((item) => {
    if (item.hidden) return false;
    // Framework-scoped items show only when the org has a matching framework.
    if (item.frameworks && !item.frameworks.some((f) => activeFrameworks.includes(f))) {
      return false;
    }
    return true;
  });

  // Auto-expand a collapsed section if it has an active item
  const activeSection = visibleItems.find((item) => isPathActive(item.path))?.section;

  // Group items by section
  const sections: { key: string; items: NavItem[] }[] = [];
  let currentSection: string | undefined;
  for (const item of visibleItems) {
    if (item.section !== currentSection) {
      currentSection = item.section;
      sections.push({ key: currentSection!, items: [] });
    }
    sections[sections.length - 1].items.push(item);
  }

  return (
    <AppShellNav>
      {sections.map((section, sectionIndex) => {
        const config = sectionConfig[section.key];
        const isOpen = config?.collapsible
          ? openSections[section.key] ?? (activeSection === section.key)
          : true;

        return (
          <div key={section.key}>
            {config?.collapsible ? (
              <button
                type="button"
                onClick={() => toggleSection(section.key)}
                className={cn(
                  'flex w-full items-center justify-between px-3 pb-1 pt-2 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground',
                  sectionIndex > 0 && 'mt-2',
                )}
              >
                {sectionLabels[section.key] || section.key}
                <ChevronDown
                  className={cn(
                    'size-3 transition-transform duration-200',
                    isOpen && 'rotate-180',
                  )}
                />
              </button>
            ) : (
              <div
                className={cn(
                  'px-3 pb-1 pt-2 text-xs font-medium text-muted-foreground',
                  sectionIndex > 0 && 'mt-2',
                )}
              >
                {sectionLabels[section.key] || section.key}
              </div>
            )}

            {isOpen &&
              section.items.map((item) => (
                <Link key={item.id} href={item.path}>
                  <AppShellNavItem isActive={isPathActive(item.path)} icon={item.icon}>
                    {item.name}
                  </AppShellNavItem>
                </Link>
              ))}
          </div>
        );
      })}
    </AppShellNav>
  );
}
