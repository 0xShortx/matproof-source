'use client';

import { Badge } from '@matproof/ui/badge';
import { Link, usePathname } from '@/i18n/navigation';
import { Button } from '@matproof/ui/button';
import { cn } from '@matproof/ui/cn';
import { Icons } from '@matproof/ui/icons';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@matproof/ui/tooltip';
import {
  AlertCircle,
  BookOpen,
  Bot,
  ClipboardCheck,
  ClipboardList,
  FileTextIcon,
  FlaskConical,
  Gauge,
  Gift,
  Globe,
  LayoutDashboard,
  ListCheck,
  MailQuestion,
  NotebookText,
  Package,
  ScrollText,
  Shield,
  ShieldAlert,
  ShieldCheck,
  ShieldEllipsis,
  Siren,
  Store,
  Users,
  Zap,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';

// Define menu item types with icon component
type MenuItem = {
  id: string;
  path: string;
  name: string;
  disabled: boolean;
  icon: React.FC<{ size?: number }>;
  protected: boolean;
  badge?: {
    text: string;
    variant: 'default' | 'secondary' | 'outline' | 'destructive';
  };
  hidden?: boolean;
  section?: string;
  /** Framework names (matching FrameworkEditorFramework.name) that make this
   *  item relevant. If set, the item is hidden unless the org has one of these
   *  frameworks active — or the user force-enabled it in Settings → Features. */
  frameworks?: string[];
};

interface ItemProps {
  organizationId?: string;
  item: MenuItem;
  isActive: boolean;
  disabled: boolean;
  isCollapsed?: boolean;
  onItemClick?: () => void;
  itemRef: (el: HTMLDivElement | null) => void;
}

export type Props = {
  organizationId?: string;
  organization?: { advancedModeEnabled?: boolean } | null;
  isCollapsed?: boolean;
  onItemClick?: () => void;
  isQuestionnaireEnabled?: boolean;
  isTrustNdaEnabled?: boolean;
  hasAuditorRole?: boolean;
  isOnlyAuditor?: boolean;
  /** Framework names (FrameworkEditorFramework.name) the org currently has
   *  active — drives framework-scoped nav. Empty/undefined = show all (safe
   *  default for orgs whose frameworks haven't loaded). */
  activeFrameworks?: string[];
};

/** localStorage key for per-org "force-show this framework-gated feature"
 *  overrides set in Settings → Features. */
export const navFeatureOverrideKey = (orgId?: string) =>
  `matproof:navFeatureOverrides:${orgId ?? 'default'}`;

export function MainMenu({
  organizationId,
  organization,
  isCollapsed = false,
  onItemClick,
  isQuestionnaireEnabled = false,
  isTrustNdaEnabled = false,
  hasAuditorRole = false,
  isOnlyAuditor = false,
  activeFrameworks,
}: Props) {
  const pathname = usePathname();
  // Per-org feature overrides (force-show framework-gated items). Read from
  // localStorage; re-read on cross-tab changes + a custom event from Settings.
  const [featureOverrides, setFeatureOverrides] = useState<string[]>([]);
  useEffect(() => {
    const read = () => {
      try {
        const raw = localStorage.getItem(navFeatureOverrideKey(organizationId));
        setFeatureOverrides(raw ? (JSON.parse(raw) as string[]) : []);
      } catch {
        setFeatureOverrides([]);
      }
    };
    read();
    window.addEventListener('storage', read);
    window.addEventListener('matproof:navFeatureOverrides', read);
    return () => {
      window.removeEventListener('storage', read);
      window.removeEventListener('matproof:navFeatureOverrides', read);
    };
  }, [organizationId]);
  const [activeStyle, setActiveStyle] = useState({ top: '0px', height: '0px' });
  const itemRefs = useRef<(HTMLDivElement | null)[]>([]);

  const items: MenuItem[] = [
    // ── COMPLIANCE ──
    {
      id: 'frameworks',
      path: '/:organizationId/frameworks',
      name: 'Overview',
      disabled: false,
      icon: Gauge,
      protected: false,
      section: 'Compliance',
    },
    {
      id: 'controls',
      path: '/:organizationId/controls',
      name: 'Controls',
      disabled: false,
      icon: ShieldEllipsis,
      protected: false,
      hidden: !organization?.advancedModeEnabled,
      section: 'Compliance',
    },
    {
      id: 'policies',
      path: '/:organizationId/policies',
      name: 'Policies',
      disabled: false,
      icon: NotebookText,
      protected: false,
      section: 'Compliance',
    },
    {
      id: 'tasks',
      path: '/:organizationId/tasks',
      name: 'Evidence',
      disabled: false,
      icon: ListCheck,
      protected: false,
      section: 'Compliance',
    },

    // ── AUDIT & REPORTING ──
    {
      id: 'findings',
      path: '/:organizationId/findings',
      name: 'Findings',
      disabled: false,
      icon: AlertCircle,
      protected: false,
      section: 'Audit & Reporting',
    },
    {
      id: 'audit-dashboard',
      path: '/:organizationId/audit-dashboard',
      name: 'Audit Dashboard',
      disabled: false,
      icon: LayoutDashboard,
      protected: false,
      hidden: !organization?.advancedModeEnabled,
      section: 'Audit & Reporting',
    },
    {
      id: 'audit-programs',
      path: '/:organizationId/audit-programs',
      name: 'Audit Programs',
      disabled: false,
      icon: ClipboardCheck,
      protected: false,
      section: 'Audit & Reporting',
    },
    {
      id: 'audit-reports',
      path: '/:organizationId/audit-reports',
      name: 'Audit Reports',
      disabled: false,
      icon: ScrollText,
      protected: false,
      section: 'Audit & Reporting',
    },
    {
      id: 'audit-trail',
      path: '/:organizationId/audit-trail',
      name: 'Audit Trail',
      disabled: false,
      icon: FileTextIcon,
      protected: false,
      section: 'Audit & Reporting',
    },
    {
      id: 'auditor',
      path: '/:organizationId/auditor',
      name: 'Auditor View',
      disabled: false,
      icon: ClipboardCheck,
      protected: false,
      hidden: !hasAuditorRole,
      section: 'Audit & Reporting',
    },

    // ── RISK & OPERATIONS ──
    {
      id: 'people',
      path: '/:organizationId/people/all',
      name: 'People',
      disabled: false,
      icon: Users,
      protected: false,
      section: 'Risk & Operations',
    },
    {
      id: 'risk',
      path: '/:organizationId/risk',
      name: 'Risks',
      disabled: false,
      icon: Icons.Risk,
      protected: false,
      section: 'Risk & Operations',
    },
    {
      id: 'vendors',
      path: '/:organizationId/vendors',
      name: 'Vendors',
      disabled: false,
      icon: Store,
      protected: false,
      section: 'Risk & Operations',
    },
    {
      id: 'incidents',
      path: '/:organizationId/incidents',
      name: 'Incidents',
      disabled: false,
      icon: Siren,
      protected: false,
      section: 'Risk & Operations',
    },

    // ── REGULATORY ──
    {
      id: 'ai-systems',
      path: '/:organizationId/ai-systems',
      name: 'AI Systems',
      disabled: false,
      icon: Bot,
      protected: false,
      section: 'Regulatory',
      frameworks: ['EU AI Act'],
    },
    {
      id: 'csrd',
      path: '/:organizationId/csrd',
      name: 'CSRD',
      disabled: false,
      icon: Globe,
      protected: false,
      section: 'Regulatory',
      frameworks: ['CSRD Supply Chain'],
    },
    {
      id: 'products',
      path: '/:organizationId/products',
      name: 'Products (CRA)',
      disabled: false,
      icon: Package,
      protected: false,
      section: 'Regulatory',
      frameworks: ['Cyber Resilience Act'],
    },
    {
      id: 'ropa',
      path: '/:organizationId/privacy/ropa',
      name: 'Records of Processing',
      disabled: false,
      icon: ClipboardList,
      protected: false,
      section: 'Regulatory',
      frameworks: ['GDPR'],
    },
    {
      id: 'dsar',
      path: '/:organizationId/privacy/dsar',
      name: 'Data Subject Requests',
      disabled: false,
      icon: MailQuestion,
      protected: false,
      section: 'Regulatory',
      frameworks: ['GDPR'],
    },
    {
      id: 'breach',
      path: '/:organizationId/privacy/breach',
      name: 'Data Breaches',
      disabled: false,
      icon: ShieldAlert,
      protected: false,
      section: 'Regulatory',
      frameworks: ['GDPR'],
    },

    // ── TOOLS ──
    {
      id: 'questionnaire',
      path: '/:organizationId/questionnaire',
      name: 'Questionnaire',
      disabled: false,
      icon: FileTextIcon,
      protected: false,
      hidden: !isQuestionnaireEnabled,
      section: 'Tools',
    },
    {
      id: 'tests',
      path: '/:organizationId/cloud-tests',
      name: 'Cloud Tests',
      disabled: false,
      icon: FlaskConical,
      protected: false,
      section: 'Tools',
    },
    {
      id: 'integrations',
      path: '/:organizationId/integrations',
      name: 'Integrations',
      disabled: false,
      icon: Zap,
      protected: false,
      hidden: isOnlyAuditor,
      section: 'Tools',
    },
    {
      id: 'security',
      path: '/:organizationId/security',
      name: 'Security',
      disabled: false,
      icon: Shield,
      protected: false,
      section: 'Tools',
    },
    {
      id: 'trust',
      path: '/:organizationId/trust',
      name: 'Trust',
      disabled: false,
      icon: ShieldCheck,
      protected: false,
      section: 'Tools',
    },

    // ── RESOURCES ──
    {
      id: 'knowledge-base',
      path: '/:organizationId/knowledge-base',
      name: 'Knowledge Base',
      disabled: false,
      icon: BookOpen,
      protected: false,
      section: 'Resources',
    },
    {
      id: 'resources',
      path: '/:organizationId/resources',
      name: 'Guides',
      disabled: false,
      icon: FileTextIcon,
      protected: false,
      section: 'Resources',
    },
    {
      id: 'referrals',
      path: '/:organizationId/referrals',
      name: 'Referrals',
      disabled: false,
      icon: Gift,
      protected: false,
      section: 'Resources',
    },

    // ── SETTINGS ──
    {
      id: 'settings',
      path: '/:organizationId/settings',
      name: 'Settings',
      disabled: false,
      icon: Icons.Settings,
      protected: true,
      hidden: isOnlyAuditor,
    },
  ];

  // Helper function to check if a path is active
  const isPathActive = (itemPath: string) => {
    const normalizedItemPath = itemPath.replace(':organizationId', organizationId ?? '');

    // Extract the base path from the menu item (first two segments after normalization)
    const itemPathParts = normalizedItemPath.split('/').filter(Boolean);
    const itemBaseSegment = itemPathParts.length > 1 ? itemPathParts[1] : '';

    // Extract the current path parts
    const currentPathParts = pathname.split('/').filter(Boolean);
    const currentBaseSegment = currentPathParts.length > 1 ? currentPathParts[1] : '';

    // Special case for root organization path
    if (
      normalizedItemPath === `/${organizationId}` ||
      normalizedItemPath === `/${organizationId}/implementation`
    ) {
      return (
        pathname === `/${organizationId}` ||
        pathname?.startsWith(`/${organizationId}/implementation`)
      );
    }

    return itemBaseSegment === currentBaseSegment;
  };

  // Framework-scoped nav: hide framework-tagged items unless the org has one
  // of those frameworks active, OR the user force-enabled the feature in
  // Settings → Features. If activeFrameworks is undefined (not yet loaded),
  // don't hide anything — never hide a real feature on a loading race.
  const isFrameworkVisible = (item: MenuItem): boolean => {
    if (!item.frameworks || item.frameworks.length === 0) return true;
    if (featureOverrides.includes(item.id)) return true;
    if (!activeFrameworks) return true;
    return item.frameworks.some((f) => activeFrameworks.includes(f));
  };

  const filteredItems = items.filter(
    (item) => !item.disabled && !item.hidden && isFrameworkVisible(item),
  );

  // DORA grouping: when the org runs DORA, surface the ICT-resilience pillars
  // (incidents, ICT third-party register/vendors, risk, resilience testing,
  // assessment cycles) as one "ICT Resilience (DORA)" section that mirrors how
  // a financial entity is audited — instead of scattering them across Risk &
  // Operations / Tools / Audit. No-op for non-DORA orgs.
  const DORA_SECTION = 'ICT Resilience (DORA)';
  const DORA_PILLAR_IDS = ['incidents', 'vendors', 'risk', 'tests', 'audit-programs'];
  const doraActive = !!activeFrameworks?.includes('DORA');
  const sectionOrder = [
    'Compliance',
    ...(doraActive ? [DORA_SECTION] : []),
    'Audit & Reporting',
    'Risk & Operations',
    'Regulatory',
    'Tools',
    'Resources',
    'Settings',
  ];
  const scoped = filteredItems.map((item) =>
    doraActive && DORA_PILLAR_IDS.includes(item.id)
      ? { ...item, section: DORA_SECTION }
      : item,
  );
  // Stable sort by section order (preserves within-section order). For
  // non-DORA orgs sectionOrder matches the array order, so this is a no-op.
  const visibleItems = scoped
    .map((item, i) => ({ item, i }))
    .sort((a, b) => {
      const sa = sectionOrder.indexOf(a.item.section ?? '');
      const sb = sectionOrder.indexOf(b.item.section ?? '');
      return sa !== sb ? sa - sb : a.i - b.i;
    })
    .map(({ item }) => item);

  const activeIndex = visibleItems.findIndex((item) => isPathActive(item.path));

  // Update active indicator position
  useEffect(() => {
    if (activeIndex >= 0) {
      const activeElement = itemRefs.current[activeIndex];
      if (activeElement) {
        const { offsetTop, offsetHeight } = activeElement;
        setActiveStyle({
          top: `${offsetTop}px`,
          height: `${offsetHeight}px`,
        });
      }
    }
  }, [activeIndex, pathname]);

  // Handle window resize to recalculate positions
  useEffect(() => {
    const handleResize = () => {
      if (activeIndex >= 0) {
        requestAnimationFrame(() => {
          const activeElement = itemRefs.current[activeIndex];
          if (activeElement) {
            const { offsetTop, offsetHeight } = activeElement;
            setActiveStyle({
              top: `${offsetTop}px`,
              height: `${offsetHeight}px`,
            });
          }
        });
      }
    };

    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, [activeIndex]);

  // Group items by section for rendering
  let lastSection: string | undefined;

  return (
    <nav className="relative space-y-0.5">
      {/* Active Indicator */}
      <div
        className="bg-primary absolute -right-4 w-0.5 rounded-l-xs transition-all duration-300 ease-out"
        style={activeStyle}
      />

      {visibleItems.map((item, index) => {
        const isActive = isPathActive(item.path);
        const showSectionHeader = item.section && item.section !== lastSection;
        lastSection = item.section;

        return (
          <div key={item.id}>
            {showSectionHeader && !isCollapsed && (
              <div
                className={cn(
                  'text-muted-foreground px-3 py-1.5 text-[10px] font-medium uppercase tracking-wider',
                  index > 0 && 'mt-3',
                )}
              >
                {item.section}
              </div>
            )}
            {showSectionHeader && isCollapsed && index > 0 && (
              <div className="bg-border mx-2 my-2 h-px" />
            )}
            <Item
              organizationId={organizationId ?? ''}
              item={item}
              isActive={isActive}
              disabled={item.disabled}
              isCollapsed={isCollapsed}
              onItemClick={onItemClick}
              itemRef={(el) => {
                itemRefs.current[index] = el;
              }}
            />
          </div>
        );
      })}
    </nav>
  );
}

const Item = ({
  organizationId,
  item,
  isActive,
  disabled,
  isCollapsed = false,
  onItemClick,
  itemRef,
}: ItemProps) => {
  const Icon = item.icon;
  const linkDisabled = disabled || item.disabled;
  const itemPath = item.path.replace(':organizationId', organizationId ?? '');

  if (linkDisabled) {
    return (
      <div ref={itemRef}>
        <TooltipProvider>
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant="default"
                size={isCollapsed ? 'icon' : 'default'}
                className={cn(
                  'w-full cursor-not-allowed opacity-50',
                  isCollapsed ? 'justify-center' : 'justify-start',
                )}
                disabled
              >
                <Icon size={16} />
                {!isCollapsed && <span className="ml-2 truncate">Coming Soon</span>}
              </Button>
            </TooltipTrigger>
            {isCollapsed && <TooltipContent side="right">Coming Soon</TooltipContent>}
          </Tooltip>
        </TooltipProvider>
      </div>
    );
  }

  return (
    <div ref={itemRef}>
      <TooltipProvider>
        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              variant={isActive ? 'secondary' : 'ghost'}
              size={isCollapsed ? 'icon' : 'default'}
              className={cn('w-full', isCollapsed ? 'justify-center' : 'justify-start')}
              asChild
            >
              <Link href={itemPath} onClick={onItemClick}>
                <Icon size={16} />
                {!isCollapsed && (
                  <>
                    <span className="ml-2 flex-1 truncate text-left">{item.name}</span>
                    {item.badge && (
                      <Badge variant={item.badge.variant} className="ml-auto text-xs">
                        {item.badge.text}
                      </Badge>
                    )}
                  </>
                )}
              </Link>
            </Button>
          </TooltipTrigger>
          {isCollapsed && (
            <TooltipContent side="right" sideOffset={8}>
              <div className="flex items-center gap-2">
                {item.name}
                {item.badge && (
                  <Badge variant={item.badge.variant} className="text-xs">
                    {item.badge.text}
                  </Badge>
                )}
              </div>
            </TooltipContent>
          )}
        </Tooltip>
      </TooltipProvider>
    </div>
  );
};
