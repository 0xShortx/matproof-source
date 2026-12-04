import {
  emailOTPClient,
  inferAdditionalFields,
  multiSessionClient,
  organizationClient,
} from 'better-auth/client/plugins';
import { createAuthClient } from 'better-auth/react';
import { auth } from './auth';

console.log('process.env.NEXT_PUBLIC_BETTER_AUTH_URL', process.env.NEXT_PUBLIC_BETTER_AUTH_URL);

const skipAuth = true; // Force dev mode - bypass auth

const devUser = {
  id: 'dev-user-001',
  email: process.env.NEXT_PUBLIC_DEV_USER_EMAIL || 'dev@matproof.com',
  name: process.env.NEXT_PUBLIC_DEV_USER_NAME || 'Developer',
  image: null,
  emailVerified: true,
  createdAt: new Date(),
  updatedAt: new Date(),
};

const mockAuthClient = {
  signIn: {
    email: async () => ({ data: devUser, error: null }),
    social: async () => ({ data: devUser, error: null }),
  },
  emailOtp: {
    sendVerificationOtp: async () => ({ data: { success: true }, error: null }),
  },
  signOut: async () => ({ data: null, error: null }),
  useSession: () => ({
    data: {
      user: devUser,
      session: {
        id: 'dev-session-001',
        userId: devUser.id,
        token: 'dev-token-001',
        expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
        ipAddress: '127.0.0.1',
        userAgent: 'dev',
        createdAt: new Date(),
        updatedAt: new Date(),
      },
    },
    isPending: false,
    error: null,
  }),
  useActiveOrganization: () => ({
    data: {
      id: 'dev-org-001',
      name: 'Dev Organization',
      slug: 'dev-org',
      logo: null,
      metadata: {},
      createdAt: new Date(),
      updatedAt: new Date(),
    },
    isPending: false,
    error: null,
  }),
  organization: {
    list: async () => ({ data: [], error: null }),
    create: async () => ({ data: null, error: null }),
  },
  useListOrganizations: () => ({
    data: [],
    isPending: false,
    error: null,
  }),
  useActiveMember: () => ({
    data: {
      id: 'dev-member-001',
      organizationId: 'dev-org-001',
      userId: devUser.id,
      role: 'owner',
      createdAt: new Date(),
      updatedAt: new Date(),
    },
    isPending: false,
    error: null,
  }),
};

export const authClient = skipAuth
  ? (mockAuthClient as any)
  : createAuthClient({
      baseURL: process.env.NEXT_PUBLIC_BETTER_AUTH_URL,
      plugins: [
        organizationClient(),
        inferAdditionalFields<typeof auth>(),
        emailOTPClient(),
        multiSessionClient(),
      ],
    });

export const {
  signIn,
  signOut,
  useSession,
  useActiveOrganization,
  organization,
  useListOrganizations,
  useActiveMember,
} = authClient;
