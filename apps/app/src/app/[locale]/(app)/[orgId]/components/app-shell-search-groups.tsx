import {
  Chemistry,
  Dashboard,
  Document,
  Group,
  Integration,
  ListChecked,
  Policy,
  Security,
  Settings,
  ShoppingBag,
  Task,
  TaskComplete,
  Warning,
} from '@carbon/icons-react';
import type { CommandSearchGroup } from '@matproof/ui';
import type { ReactNode } from 'react';

interface AppShellSearchGroupsParams {
  organizationId: string;
  router: {
    push: (href: string) => void;
  };
  hasAuditorRole: boolean;
  isOnlyAuditor: boolean;
  isQuestionnaireEnabled: boolean;
  isTrustNdaEnabled: boolean;
  isSecurityEnabled: boolean;
  isAdvancedModeEnabled: boolean;
  t: (key: string) => string;
}

interface NavigationItemParams {
  id: string;
  label: string;
  icon: ReactNode;
  path: string;
  keywords: string[];
  router: {
    push: (href: string) => void;
  };
}

const createNavItem = ({
  id,
  label,
  icon,
  path,
  keywords,
  router,
}: NavigationItemParams): CommandSearchGroup['items'][number] => ({
  id,
  label,
  icon,
  keywords,
  onSelect: () => router.push(path),
});

export const getAppShellSearchGroups = ({
  organizationId,
  router,
  hasAuditorRole,
  isOnlyAuditor,
  isQuestionnaireEnabled,
  isTrustNdaEnabled,
  isSecurityEnabled,
  isAdvancedModeEnabled,
  t,
}: AppShellSearchGroupsParams): CommandSearchGroup[] => {
  const baseItems = [
    createNavItem({
      id: 'overview',
      label: t('overview'),
      icon: <Dashboard size={16} />,
      path: `/${organizationId}/frameworks`,
      keywords: t('searchKeywords.overview').split(','),
      router,
    }),
    ...(hasAuditorRole
      ? [
          createNavItem({
            id: 'auditor',
            label: t('auditorView'),
            icon: <TaskComplete size={16} />,
            path: `/${organizationId}/auditor`,
            keywords: t('searchKeywords.auditor').split(','),
            router,
          }),
        ]
      : []),
    ...(isAdvancedModeEnabled
      ? [
          createNavItem({
            id: 'controls',
            label: t('controls'),
            icon: <Security size={16} />,
            path: `/${organizationId}/controls`,
            keywords: t('searchKeywords.controls').split(','),
            router,
          }),
        ]
      : []),
    createNavItem({
      id: 'policies',
      label: t('policies'),
      icon: <Policy size={16} />,
      path: `/${organizationId}/policies`,
      keywords: t('searchKeywords.policies').split(','),
      router,
    }),
    createNavItem({
      id: 'evidence',
      label: t('evidence'),
      icon: <ListChecked size={16} />,
      path: `/${organizationId}/tasks`,
      keywords: t('searchKeywords.evidence').split(','),
      router,
    }),
    createNavItem({
      id: 'trust',
      label: t('trust'),
      icon: <Task size={16} />,
      path: `/${organizationId}/trust`,
      keywords: t('searchKeywords.trust').split(','),
      router,
    }),
    createNavItem({
      id: 'people',
      label: t('people'),
      icon: <Group size={16} />,
      path: `/${organizationId}/people/all`,
      keywords: t('searchKeywords.people').split(','),
      router,
    }),
    createNavItem({
      id: 'risks',
      label: t('risks'),
      icon: <Warning size={16} />,
      path: `/${organizationId}/risk`,
      keywords: t('searchKeywords.risks').split(','),
      router,
    }),
    createNavItem({
      id: 'vendors',
      label: t('vendors'),
      icon: <ShoppingBag size={16} />,
      path: `/${organizationId}/vendors`,
      keywords: t('searchKeywords.vendors').split(','),
      router,
    }),
    ...(isQuestionnaireEnabled
      ? [
          createNavItem({
            id: 'questionnaire',
            label: t('questionnaire'),
            icon: <Document size={16} />,
            path: `/${organizationId}/questionnaire`,
            keywords: t('searchKeywords.questionnaire').split(','),
            router,
          }),
        ]
      : []),
    ...(!isOnlyAuditor
      ? [
          createNavItem({
            id: 'integrations',
            label: t('integrations'),
            icon: <Integration size={16} />,
            path: `/${organizationId}/integrations`,
            keywords: t('searchKeywords.integrations').split(','),
            router,
          }),
        ]
      : []),
    createNavItem({
      id: 'cloud-tests',
      label: t('cloudTests'),
      icon: <Chemistry size={16} />,
      path: `/${organizationId}/cloud-tests`,
      keywords: t('searchKeywords.cloudTests').split(','),
      router,
    }),
    ...(isSecurityEnabled
      ? [
          createNavItem({
            id: 'security',
            label: 'Security',
            icon: <Security size={16} />,
            path: `/${organizationId}/security`,
            keywords: ['security', 'penetration', 'pentest', 'vulnerability'],
            router,
          }),
        ]
      : []),
  ];

  return [
    {
      id: 'navigation',
      label: t('searchGroupNavigation'),
      items: baseItems,
    },
    ...(!isOnlyAuditor
      ? [
          {
            id: 'settings',
            label: t('settings'),
            items: [
              createNavItem({
                id: 'settings-general',
                label: t('generalSettings'),
                icon: <Settings size={16} />,
                path: `/${organizationId}/settings`,
                keywords: t('searchKeywords.settings').split(','),
                router,
              }),
            ],
          },
        ]
      : []),
  ];
};
