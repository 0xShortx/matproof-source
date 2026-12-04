import {
  emailOTPClient,
  inferAdditionalFields,
  jwtClient,
  magicLinkClient,
  multiSessionClient,
  organizationClient,
} from 'better-auth/client/plugins';
import { createAuthClient } from 'better-auth/react';
import { auth } from './auth';
import { ac, allRoles } from './permissions';

// Log the actual base URL the client will use (handles build-time and runtime cases)

const resolvedBaseURL =
  process.env.NEXT_PUBLIC_BETTER_AUTH_URL ??
  (typeof window !== 'undefined' ? window.location.origin : 'http://localhost:3000');

export const authClient = createAuthClient({
  baseURL: resolvedBaseURL,
  plugins: [
    organizationClient({
      ac,
      roles: allRoles,
    }),
    inferAdditionalFields<typeof auth>(),
    emailOTPClient(),
    magicLinkClient(),
    jwtClient(),
    multiSessionClient(),
  ],
  fetchOptions: {
    onSuccess: (ctx) => {
      // Auth tokens are managed via HttpOnly cookies (better-auth nextCookies plugin)
      // No localStorage needed - cookies are sent automatically
    },
  },
});

// Check if we're in dev mode (client-side check)
const isDevMode = typeof window !== 'undefined' && process.env.NEXT_PUBLIC_SKIP_AUTH === 'true';

// Extract the real hooks from authClient
const realUseSession = authClient.useSession;
const realUseActiveOrganization = authClient.useActiveOrganization;
const realUseListOrganizations = authClient.useListOrganizations;
const realUseActiveMember = authClient.useActiveMember;

// Create wrapper hooks that return mock data in dev mode
export function useSession() {
  const realSession = realUseSession();

  if (isDevMode) {
    // Return mock session data in dev mode to prevent redirects
    const mockData = {
      user: {
        id: 'dev-user-id',
        name: 'Dev User',
        email: 'dev@local.test',
        emailVerified: true,
        image: null,
        createdAt: new Date(),
        updatedAt: new Date(),
      },
      session: {
        id: 'dev-session',
        userId: 'dev-user-id',
        token: 'dev-token',
        expiresAt: new Date(Date.now() + 86400000),
        activeOrganizationId: null,
      },
    };

    return {
      ...realSession,
      data: realSession.data ?? mockData,
      isPending: false,
      error: null,
    } as any;
  }

  return realSession;
}

export function useActiveOrganization() {
  const realOrg = realUseActiveOrganization();

  if (isDevMode && !realOrg.data) {
    // Return a mock organization in dev mode
    // Get org ID from URL if available
    const orgId = typeof window !== 'undefined'
      ? window.location.pathname.split('/')[2] // /en/{orgId}/...
      : null;

    return {
      ...realOrg,
      data: orgId ? {
        id: orgId,
        name: 'Dev Test Org',
        slug: 'dev-test-org',
        createdAt: new Date(),
      } : null,
      isPending: false,
    } as any;
  }

  return realOrg;
}

export function useListOrganizations() {
  const realOrgs = realUseListOrganizations();

  if (isDevMode && (!realOrgs.data || realOrgs.data.length === 0)) {
    const orgId = typeof window !== 'undefined'
      ? window.location.pathname.split('/')[2]
      : 'dev-org-id';

    return {
      ...realOrgs,
      data: [{
        id: orgId,
        name: 'Dev Test Org',
        slug: 'dev-test-org',
        createdAt: new Date(),
      }],
      isPending: false,
    } as any;
  }

  return realOrgs;
}

export function useActiveMember() {
  const realMember = realUseActiveMember();

  if (isDevMode && !realMember.data) {
    return {
      ...realMember,
      data: {
        id: 'dev-member-id',
        userId: 'dev-user-id',
        role: 'owner',
        createdAt: new Date(),
      },
      isPending: false,
    } as any;
  }

  return realMember;
}

export const {
  signIn,
  signOut,
  organization,
} = authClient;
