'use client';

import { updateSidebarState } from '@/actions/sidebar';
import { Link, usePathname, useRouter } from '@/i18n/navigation';
import Chat from '@/components/ai/chat';
import { CheckoutCompleteDialog } from '@/components/dialogs/checkout-complete-dialog';
import { HelpPanel } from '@/components/help-panel';
import { NotificationBell } from '@/components/notifications/notification-bell';
import { OrganizationSwitcher } from '@/components/organization-switcher';
import { SidebarProvider, useSidebar } from '@/context/sidebar-context';
import { authClient } from '@/utils/auth-client';
import {
  CertificateCheck,
  Logout,
  Security as SecurityIcon,
  Settings,
} from '@carbon/icons-react';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@matproof/ui/dropdown-menu';
import type { Onboarding, Organization } from '@db';
import {
  AppShell,
  AppShellAIChatTrigger,
  AppShellBody,
  AppShellContent,
  AppShellMain,
  AppShellNavbar,
  AppShellNavItem,
  AppShellSidebar,
  AppShellUserMenu,
  CommandSearch,
  HStack,
  Text,
  ThemeSwitcher,
} from '@matproof/ui';
import Image from 'next/image';
import {
  Avatar,
  AvatarFallback,
  AvatarImage,
} from '@matproof/ui';
import { useAction } from 'next-safe-action/hooks';
import { useTheme } from 'next-themes';
import { useTranslations } from 'next-intl';
import { Suspense, useCallback, useRef } from 'react';
import { LanguageSwitcherButtons } from '@/components/language-switcher';
import { SettingsSidebar } from '../settings/components/SettingsSidebar';
import { SecurityHubSidebar } from '../security/components/SecurityHubSidebar';
import { getAppShellSearchGroups } from './app-shell-search-groups';
import { AppSidebar } from './AppSidebar';
import { ConditionalOnboardingTracker } from './ConditionalOnboardingTracker';

interface AppShellWrapperProps {
  children: React.ReactNode;
  organization: Organization;
  isCloudPostureEnabled: boolean;
  organizations: Organization[];
  logoUrls: Record<string, string>;
  onboarding: Onboarding | null;
  isCollapsed: boolean;
  isQuestionnaireEnabled: boolean;
  isTrustNdaEnabled: boolean;
  isWebAutomationsEnabled: boolean;
  isSecurityEnabled: boolean;
  hasAuditorRole: boolean;
  isOnlyAuditor: boolean;
  activeFrameworks: string[];
  user: {
    name: string | null;
    email: string;
    image: string | null;
  };
}

type AppShellWrapperContentProps = Omit<AppShellWrapperProps, 'isCollapsed'>;

export function AppShellWrapper({ isCollapsed, ...props }: AppShellWrapperProps) {
  return (
    <SidebarProvider initialIsCollapsed={isCollapsed}>
      <AppShellWrapperContent {...props} />
    </SidebarProvider>
  );
}

function AppShellWrapperContent({
  children,
  organization,
  isCloudPostureEnabled,
  organizations,
  logoUrls,
  onboarding,
  isQuestionnaireEnabled,
  isTrustNdaEnabled,
  isWebAutomationsEnabled,
  isSecurityEnabled,
  hasAuditorRole,
  isOnlyAuditor,
  activeFrameworks,
  user,
}: AppShellWrapperContentProps) {
  const { theme, resolvedTheme, setTheme } = useTheme();
  const pathname = usePathname();
  const router = useRouter();
  const { isCollapsed, setIsCollapsed } = useSidebar();
  const previousIsCollapsedRef = useRef(isCollapsed);
  const isSettingsActive = pathname?.startsWith(`/${organization.id}/settings`);
  // The security workspace is ONE unified module: Tests (pentest), Scenarios,
  // Continuous, Vulnerabilities, Cloud Posture, Exports all live under
  // /security and share the SecurityHubSidebar (folded in the old standalone
  // Pen-Testing rail so you never leave Security). Compliance concepts (asset
  // register, BSI Informationsverbund/threat-catalog/Kompendium) now live at
  // top-level routes (/assets, …) — NOT under /security — so they render in
  // the Compliance workspace by route, no exclusion list needed.
  const isSecurityHubActive = pathname?.startsWith(`/${organization.id}/security`);
  const t = useTranslations('navigation');

  const { execute } = useAction(updateSidebarState, {
    onError: () => {
      setIsCollapsed(previousIsCollapsedRef.current);
    },
  });

  const handleSidebarOpenChange = useCallback(
    (open: boolean) => {
      const nextIsCollapsed = !open;
      previousIsCollapsedRef.current = isCollapsed;
      setIsCollapsed(nextIsCollapsed);
      execute({ isCollapsed: nextIsCollapsed });
    },
    [execute, isCollapsed, setIsCollapsed],
  );

  const searchGroups = getAppShellSearchGroups({
    organizationId: organization.id,
    router,
    hasAuditorRole,
    isOnlyAuditor,
    isQuestionnaireEnabled,
    isTrustNdaEnabled,
    isSecurityEnabled,
    isAdvancedModeEnabled: organization.advancedModeEnabled,
    t,
  });

  return (
    <AppShell
      showAIChat
      aiChatContent={<Chat />}
      sidebarOpen={!isCollapsed}
      onSidebarOpenChange={handleSidebarOpenChange}
    >
      <AppShellNavbar
        startContent={
          <HStack gap="xs" align="center">
            <Link href="/" className="flex items-center gap-2">
              <Image
                src="/logo.png"
                alt="Matproof"
                width={22}
                height={22}
                className="h-[22px] w-auto"
              />
              <span className="text-sm font-semibold">Matproof</span>
            </Link>
            <span className="pl-3 pr-1 text-muted-foreground">/</span>
            <OrganizationSwitcher
              organizations={organizations}
              organization={organization}
              logoUrls={logoUrls}
            />
          </HStack>
        }
        centerContent={<CommandSearch groups={searchGroups} placeholder={t('search')} />}
        endContent={
          <AppShellUserMenu>
            <AppShellAIChatTrigger />
            <HelpPanel organizationId={organization.id} />
            <NotificationBell />
            <DropdownMenu>
              <DropdownMenuTrigger className="inline-flex size-7 cursor-pointer items-center justify-center rounded-full transition-colors hover:bg-muted">
                <Avatar>
                  {user.image && <AvatarImage src={user.image} />}
                  <AvatarFallback>
                    {user.name?.charAt(0)?.toUpperCase() || user.email?.charAt(0)?.toUpperCase()}
                  </AvatarFallback>
                </Avatar>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" style={{ minWidth: '200px' }}>
                <div className="px-2 py-1.5">
                  <Text size="sm" weight="medium">
                    {user.name}
                  </Text>
                  <Text size="xs" variant="muted">
                    {user.email}
                  </Text>
                </div>
                <DropdownMenuSeparator />
                <DropdownMenuGroup>
                  <Link href={`/${organization.id}/settings`}>
                    <DropdownMenuItem>
                      <Settings size={16} />
                      {t('settings')}
                    </DropdownMenuItem>
                  </Link>
                </DropdownMenuGroup>
                <DropdownMenuSeparator />
                <div className="flex items-center justify-between px-2 py-1.5">
                  <Text size="sm">{t('theme')}</Text>
                  <ThemeSwitcher
                    size="sm"
                    value={(theme ?? 'system') as 'light' | 'dark' | 'system'}
                    defaultValue="system"
                    onChange={(value) => setTheme(value)}
                    showSystem
                  />
                </div>
                <div className="flex items-center justify-between px-2 py-1.5">
                  <Text size="sm">{t('language')}</Text>
                  <LanguageSwitcherButtons />
                </div>
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  onClick={async () => {
                    await authClient.signOut({
                      fetchOptions: {
                        onSuccess: () => {
                          router.push('/auth');
                        },
                      },
                    });
                  }}
                >
                  <Logout size={16} />
                  {t('logout')}
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </AppShellUserMenu>
        }
      />
      <AppShellBody>
        {/* Linear-style layout: one sidebar outside the content card. The
            workspace switch (Compliance / Security) sits at the top of the
            sidebar, Settings at the bottom. No icon rail. */}
        <AppShellSidebar collapsible variant="transparent">
          <div className="space-y-1 pt-2">
            {organization.hasComplianceAccess && (
              <Link href={`/${organization.id}/frameworks`}>
                <AppShellNavItem
                  isActive={!isSettingsActive && !isSecurityHubActive}
                  icon={<CertificateCheck className="size-4" />}
                >
                  {t('compliance')}
                </AppShellNavItem>
              </Link>
            )}
            <Link href={`/${organization.id}/security`}>
              <AppShellNavItem
                isActive={isSecurityHubActive}
                icon={<SecurityIcon className="size-4" />}
              >
                {t('security')}
              </AppShellNavItem>
            </Link>
          </div>
          <div className="mx-3 my-2 border-t border-border" />
          <div className="min-h-0 flex-1 overflow-y-auto">
            {isSecurityHubActive ? (
              <SecurityHubSidebar
                orgId={organization.id}
                hasPentestAccess={Boolean(organization.hasPentestAccess)}
                hasCloudSecurityAccess={isCloudPostureEnabled}
                hasComplianceAccess={organization.hasComplianceAccess !== false}
              />
            ) : isSettingsActive ? (
              <SettingsSidebar orgId={organization.id} showBrowserTab={isWebAutomationsEnabled} />
            ) : (
              <AppSidebar
                organization={organization}
                isQuestionnaireEnabled={isQuestionnaireEnabled}
                isTrustNdaEnabled={isTrustNdaEnabled}
                hasAuditorRole={hasAuditorRole}
                isOnlyAuditor={isOnlyAuditor}
                activeFrameworks={activeFrameworks}
              />
            )}
          </div>
          {!isOnlyAuditor && (
            <div className="border-t border-border pt-2">
              <Link href={`/${organization.id}/settings`}>
                <AppShellNavItem isActive={isSettingsActive} icon={<Settings className="size-4" />}>
                  {t('settings')}
                </AppShellNavItem>
              </Link>
            </div>
          )}
        </AppShellSidebar>
        <AppShellMain>
          <AppShellContent>
            {onboarding?.triggerJobId && <ConditionalOnboardingTracker onboarding={onboarding} />}
            {children}
          </AppShellContent>
        </AppShellMain>

        <Suspense fallback={null}>
          <CheckoutCompleteDialog orgId={organization.id} />
        </Suspense>
      </AppShellBody>
    </AppShell>
  );
}
