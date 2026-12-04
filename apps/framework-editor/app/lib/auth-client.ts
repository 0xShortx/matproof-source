/**
 * Auth client for browser-side authentication.
 *
 * Points at the main app where better-auth runs.
 * Cross-subdomain cookies (.matproof.com) handle session sharing.
 */
import { createAuthClient } from 'better-auth/react';

const BASE_URL = process.env.NEXT_PUBLIC_BETTER_AUTH_URL || 'http://localhost:3000';

export const authClient = createAuthClient({
  baseURL: BASE_URL,
});

export const { signIn, signOut, useSession } = authClient;
