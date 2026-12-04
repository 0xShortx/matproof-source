import { env } from '@/env.mjs';
import { maskEmailForLogs } from '@/lib/mask-email';
import { MagicLinkEmail, OTPVerificationEmail } from '@matproof/email';
import { sendInviteMemberEmail } from '@matproof/email/lib/invite-member';
import { buildInviteLink, getAppBaseUrl } from '@matproof/email/lib/app-url';
import { sendEmail } from '@matproof/email/lib/resend';
import { isDemoSandboxEmail } from '@matproof/email/lib/demo-recipient';
import { DEMO_BLOCKED_MESSAGE, isDemoOrganization } from '@/lib/demo-guard';
import { APIError } from 'better-auth/api';
import { db } from '@db/server';
import { dubAnalytics } from '@dub/better-auth';
import { betterAuth } from 'better-auth';
import { prismaAdapter } from 'better-auth/adapters/prisma';
import { nextCookies } from 'better-auth/next-js';
import { bearer, emailOTP, jwt, magicLink, mcp, multiSession, organization } from 'better-auth/plugins';
import { Dub } from 'dub';
import { ac, allRoles } from './permissions';

const dub = env.DUB_API_KEY
  ? new Dub({
      token: env.DUB_API_KEY,
    })
  : undefined;

const MAGIC_LINK_EXPIRES_IN_SECONDS = 24 * 60 * 60; // 24 hours

let socialProviders = {};

if (env.AUTH_GOOGLE_ID && env.AUTH_GOOGLE_SECRET) {
  socialProviders = {
    ...socialProviders,
    google: {
      clientId: env.AUTH_GOOGLE_ID,
      clientSecret: env.AUTH_GOOGLE_SECRET,
    },
  };
}

if (env.AUTH_GITHUB_ID && env.AUTH_GITHUB_SECRET) {
  socialProviders = {
    ...socialProviders,
    github: {
      clientId: env.AUTH_GITHUB_ID,
      clientSecret: env.AUTH_GITHUB_SECRET,
    },
  };
}

if (env.AUTH_MICROSOFT_CLIENT_ID && env.AUTH_MICROSOFT_CLIENT_SECRET) {
  socialProviders = {
    ...socialProviders,
    microsoft: {
      clientId: env.AUTH_MICROSOFT_CLIENT_ID,
      clientSecret: env.AUTH_MICROSOFT_CLIENT_SECRET,
      tenantId: 'common', // Allows any Microsoft account
      prompt: 'select_account', // Forces account selection
    },
  };
}

export const auth = betterAuth({
  database: prismaAdapter(db, {
    provider: 'postgresql',
  }),
  baseURL: process.env.NEXT_PUBLIC_BETTER_AUTH_URL,
  trustedOrigins: process.env.AUTH_TRUSTED_ORIGINS
    ? process.env.AUTH_TRUSTED_ORIGINS.split(',').map((o) => o.trim())
    : ['http://localhost:3000', 'https://*.matproof.com', 'https://editor.matproof.com', 'http://localhost:3002'],
  emailAndPassword: {
    enabled: true,
    // No session is issued until the user clicks the verification link. Closes
    // a signup vuln where `.invalid` TLD emails got 7-day session cookies.
    requireEmailVerification: true,
    sendResetPassword: async ({ user, url }) => {
      await sendEmail({
        to: user.email,
        subject: 'Reset your Matproof password',
        react: MagicLinkEmail({ email: user.email, url }),
      });
    },
  },
  emailVerification: {
    sendOnSignUp: true,
    autoSignInAfterVerification: true,
    sendVerificationEmail: async ({ user, url }) => {
      await sendEmail({
        to: user.email,
        subject: 'Verify your Matproof email address',
        react: MagicLinkEmail({ email: user.email, url }),
      });
    },
  },
  advanced: {
    database: {
      // This will enable us to fall back to DB for ID generation.
      // It's important so we can use custom IDs specified in Prisma Schema.
      generateId: false,
    },
    // Prevent cookie collisions between environments.
    // Production keeps the default 'better-auth' prefix (unchanged).
    ...(process.env.NEXT_PUBLIC_BETTER_AUTH_URL?.includes('dev.matproof.com') && {
      cookiePrefix: 'staging',
    }),
    ...(process.env.NODE_ENV === 'development' && {
      cookiePrefix: 'local',
    }),
    // Share session cookies across all *.matproof.com subdomains
    // (app, portal, editor) in production
    ...(process.env.NODE_ENV === 'production' && {
      crossSubDomainCookies: {
        enabled: true,
        domain: '.matproof.com',
      },
    }),
  },
  databaseHooks: {
    user: {
      create: {
        after: async (user) => {
          // Pull signup attribution from the short-lived cookie set on /auth
          // (populated from query params written by matproof-landing), persist
          // it on the User row. Non-blocking.
          try {
            const { headers } = await import('next/headers');
            const cookieStore = await headers();
            const cookieHeader = cookieStore.get('cookie') ?? '';
            const match = cookieHeader.match(/(?:^|;\s*)mp_auth_attribution=([^;]+)/);
            const raw = match ? decodeURIComponent(match[1]) : null;
            const attr = raw ? JSON.parse(raw) : null;
            if (attr && typeof attr === 'object') {
              await db.user
                .update({
                  where: { id: user.id },
                  data: {
                    signupSource: typeof attr.src === 'string' ? attr.src.slice(0, 100) : null,
                    signupProduct: typeof attr.p === 'string' ? attr.p.slice(0, 32) : null,
                    signupReferrer: typeof attr.ref === 'string' ? attr.ref.slice(0, 500) : null,
                    signupUtm: attr.utm ?? null,
                    signupLandingUrl:
                      typeof attr.landing === 'string' ? attr.landing.slice(0, 500) : null,
                  },
                })
                .catch((err) => {
                  console.error('[signup-attribution] failed to write fields:', err);
                });
            }
          } catch (err) {
            console.error('[signup-attribution] hook error:', err);
          }
        },
      },
    },
    session: {
      create: {
        before: async (session) => {
          console.log('[Better Auth] Session creation hook called for user:', session.userId);

          // Fire-and-forget update of User.lastLogin. Don't block login on it.
          db.user
            .update({
              where: { id: session.userId },
              data: { lastLogin: new Date() },
            })
            .catch((error) => {
              console.error('[Better Auth] Failed to update lastLogin:', error);
            });

          try {
            // Find the user's first organization to set as active
            const userOrganization = await db.organization.findFirst({
              where: {
                members: {
                  some: {
                    userId: session.userId,
                  },
                },
              },
              orderBy: {
                createdAt: 'desc', // Get the most recently joined organization
              },
              select: {
                id: true,
                name: true,
              },
            });

            if (userOrganization) {
              console.log(
                `[Better Auth] Setting activeOrganizationId to ${userOrganization.id} (${userOrganization.name}) for user ${session.userId}`,
              );
              return {
                data: {
                  ...session,
                  activeOrganizationId: userOrganization.id,
                },
              };
            } else {
              console.log(`[Better Auth] No organization found for user ${session.userId}`);
              return {
                data: session,
              };
            }
          } catch (error) {
            console.error('[Better Auth] Session creation hook error:', error);
            // Fallback: create session without organization
            return {
              data: session,
            };
          }
        },
      },
    },
  },
  secret: process.env.AUTH_SECRET!,
  rateLimit: {
    window: 60, // 60 seconds
    max: 10, // 10 requests per window (default is 3 for auth endpoints)
  },
  plugins: [
    organization({
      membershipLimit: 100000000000,
      // Demo sandbox users (synthetic @demo.matproof.invalid accounts) never
      // create orgs, and sandboxes never take invitations or new members.
      allowUserToCreateOrganization: async (user) => !isDemoSandboxEmail(user.email),
      organizationHooks: {
        beforeCreateInvitation: async ({ organization }) => {
          if (await isDemoOrganization(organization.id)) {
            throw new APIError('FORBIDDEN', { message: DEMO_BLOCKED_MESSAGE });
          }
        },
        beforeAddMember: async ({ organization }) => {
          if (await isDemoOrganization(organization.id)) {
            throw new APIError('FORBIDDEN', { message: DEMO_BLOCKED_MESSAGE });
          }
        },
      },
      async sendInvitationEmail(data) {
        const inviteLink = buildInviteLink(data.invitation.id);

        // Get organization locale
        const org = await db.organization.findUnique({
          where: { id: data.organization.id },
          select: { locale: true },
        });

        await sendInviteMemberEmail({
          inviteeEmail: data.email,
          inviteLink,
          organizationName: data.organization.name,
          locale: (org?.locale ?? 'en') as 'en' | 'de',
        });
      },
      ac,
      roles: allRoles,
      schema: {
        organization: {
          modelName: 'Organization',
        },
      },
    }),
    magicLink({
      expiresIn: MAGIC_LINK_EXPIRES_IN_SECONDS,
      // GHSA-965c-763c-88jm: with plain storage an OAuth `state` value is accepted
      // as a magic-link token (account takeover by email). Hashed storage blocks it
      // until better-auth >= 1.7.7. Keep verification.storeIdentifier unset.
      storeToken: 'hashed',
      sendMagicLink: async ({ email, url }) => {
        const requestId = crypto.randomUUID();
        const startTime = Date.now();
        const safeEmail = maskEmailForLogs(email);
        const urlWithInviteCode = `${url}`;

        console.info('[magicLink] send start', {
          requestId,
          email: safeEmail,
          expiresInSec: MAGIC_LINK_EXPIRES_IN_SECONDS,
        });

        try {
          await sendEmail({
            to: email,
            subject: 'Login to Matproof',
            react: MagicLinkEmail({
              email,
              url: urlWithInviteCode,
            }),
          });

          console.info('[magicLink] send success', {
            requestId,
            email: safeEmail,
            durationMs: Date.now() - startTime,
          });
        } catch (error) {
          console.error('[magicLink] send failure', {
            requestId,
            email: safeEmail,
            durationMs: Date.now() - startTime,
            error: error instanceof Error ? error.message : String(error),
          });
          throw error;
        }
      },
    }),
    emailOTP({
      otpLength: 6,
      expiresIn: 10 * 60,
      async sendVerificationOTP({ email, otp, type }) {
        await sendEmail({
          to: email,
          subject: type === 'forget-password' 
            ? 'Reset Your Matproof Password'
            : 'One-Time Password for Matproof',
          react: OTPVerificationEmail({ email, otp }),
        });
      },
    }),
    jwt({
      jwt: {
        definePayload: ({ user }) => {
          // Only include essential user information for API authentication
          return {
            id: user.id,
            email: user.email,
            name: user.name,
            emailVerified: user.emailVerified,
          };
        },
        expirationTime: '15m', // 15 minutes for security - refresh tokens handle session continuity
      },
    }), // Enable JWT token generation and JWKS endpoints
    bearer(), // Enable Bearer token authentication for client-side API calls
    ...(dub ? [dubAnalytics({ dubClient: dub })] : []),
    multiSession(),
    // Hosted MCP OAuth provider (v2 Slice 2). Issues per-user OAuth tokens for
    // POST /v1/mcp on the API. `resource` is the MCP resource server (the API
    // origin); `loginPage` is where users authenticate during the OAuth flow.
    // MUST be registered BEFORE nextCookies() (which has to stay last).
    mcp({
      loginPage: '/auth',
      resource:
        process.env.NEXT_PUBLIC_API_URL ?? 'https://api.matproof.com',
    }),
    nextCookies(), // MUST stay last — anything after silently drops Set-Cookie headers
  ],
  socialProviders,
  user: {
    modelName: 'User',
  },
  organization: {
    modelName: 'Organization',
  },
  member: {
    modelName: 'Member',
  },
  invitation: {
    modelName: 'Invitation',
  },
  session: {
    modelName: 'Session',
  },
  account: {
    modelName: 'Account',
    accountLinking: {
      enabled: true,
      trustedProviders: ['google', 'github', 'microsoft'],
    },
  },
  verification: {
    modelName: 'Verification',
  },
});

export type Session = typeof auth.$Infer.Session;
export type ActiveOrganization = typeof auth.$Infer.ActiveOrganization;
export type Member = typeof auth.$Infer.Member;
export type Organization = typeof auth.$Infer.Organization;
export type Invitation = typeof auth.$Infer.Invitation;
export type Role = typeof auth.$Infer.Member.role;
