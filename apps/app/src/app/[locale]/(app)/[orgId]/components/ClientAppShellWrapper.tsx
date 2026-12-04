'use client';

import type { Onboarding, Organization } from '@db';
import dynamic from 'next/dynamic';

// Dynamic import with SSR disabled to avoid navigator SSR errors from design system
const AppShellWrapper = dynamic(
  () => import('./AppShellWrapper').then((mod) => mod.AppShellWrapper),
  { ssr: false }
);

interface ClientAppShellWrapperProps {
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

export function ClientAppShellWrapper(props: ClientAppShellWrapperProps) {
  return <AppShellWrapper {...props} />;
}
