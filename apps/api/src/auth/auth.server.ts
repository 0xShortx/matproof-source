import { db } from '@db';
import { betterAuth } from 'better-auth';
import { prismaAdapter } from 'better-auth/adapters/prisma';
import { bearer, organization } from 'better-auth/plugins';

const isProd = process.env.NODE_ENV === 'production';
const isDevEnv = process.env.BETTER_AUTH_URL?.includes('dev.matproof.com');

// apps/app exposes the secret as AUTH_SECRET in its Kamal config; apps/api
// exposes the same value as BETTER_AUTH_SECRET. Both must point at the same
// op secret so this verifier resolves sessions issued by the app.
const AUTH_SECRET = process.env.AUTH_SECRET || process.env.BETTER_AUTH_SECRET;

if (!AUTH_SECRET) {
  throw new Error(
    'AUTH_SECRET / BETTER_AUTH_SECRET environment variable is required for the device-agent auth path',
  );
}

export const auth = betterAuth({
  database: prismaAdapter(db, { provider: 'postgresql' }),
  baseURL: process.env.BETTER_AUTH_URL || 'http://localhost:3000',
  secret: AUTH_SECRET,
  advanced: {
    database: { generateId: false },
    ...(isDevEnv && { cookiePrefix: 'staging' }),
    ...(process.env.NODE_ENV === 'development' && { cookiePrefix: 'local' }),
    ...(isProd && {
      crossSubDomainCookies: { enabled: true, domain: '.matproof.com' },
    }),
  },
  plugins: [bearer(), organization()],
  user: { modelName: 'User' },
  session: { modelName: 'Session' },
  account: { modelName: 'Account' },
  verification: { modelName: 'Verification' },
});

export type Auth = typeof auth;
