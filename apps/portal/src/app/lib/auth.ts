import { env } from '@/env.mjs';
import { OTPVerificationEmail, buildInviteLink, sendEmail, sendInviteMemberEmail } from '@matproof/email';
import { db } from '@db/server';
import { betterAuth } from 'better-auth';
import { prismaAdapter } from 'better-auth/adapters/prisma';
import { nextCookies } from 'better-auth/next-js';
import { emailOTP, multiSession, organization } from 'better-auth/plugins';
import { ac, admin, auditor, contractor, employee, owner } from './permissions';

export const auth = betterAuth({
  database: prismaAdapter(db, {
    provider: 'postgresql',
  }),
  emailAndPassword: {
    enabled: true,
  },
  advanced: {
    database: {
      // This will enable us to fall back to DB for ID generation.
      // It's important so we can use custom IDs specified in Prisma Schema.
      generateId: false,
    },
  },
  trustedOrigins: ['http://localhost:3000', 'http://localhost:3002', 'https://*.matproof.com'],
  secret: env.AUTH_SECRET!,
  plugins: [
    organization({
      membershipLimit: 100000000000,
      async sendInvitationEmail(data) {
        const inviteLink = buildInviteLink(data.invitation.id);

        await sendInviteMemberEmail({
          inviteeEmail: data.email,
          inviteLink,
          organizationName: data.organization.name,
        });
      },
      ac,
      roles: {
        owner,
        admin,
        auditor,
        employee,
        contractor,
      },
      schema: {
        organization: {
          modelName: 'Organization',
        },
      },
    }),
    emailOTP({
      otpLength: 6,
      expiresIn: 10 * 60,
      // Prevent automatic user creation on OTP sign-in
      disableSignUp: true,
      async sendVerificationOTP({ email, otp }) {
        await sendEmail({
          to: email,
          subject: 'One-Time Password for Matproof',
          react: OTPVerificationEmail({ email, otp }),
        });
      },
    }),
    multiSession(),
    // nextCookies MUST be the last plugin per Better Auth docs — anything
    // registered after it doesn't get its Set-Cookie headers picked up by
    // Next.js's cookies() API, so logins succeed server-side but no
    // session cookie reaches the browser.
    nextCookies(),
  ],
  socialProviders: {
    google: {
      clientId: process.env.AUTH_GOOGLE_ID!,
      clientSecret: process.env.AUTH_GOOGLE_SECRET!,
    },
    ...(process.env.AUTH_MICROSOFT_CLIENT_ID && process.env.AUTH_MICROSOFT_CLIENT_SECRET
      ? {
          microsoft: {
            clientId: process.env.AUTH_MICROSOFT_CLIENT_ID,
            clientSecret: process.env.AUTH_MICROSOFT_CLIENT_SECRET,
            tenantId: 'common',
            prompt: 'select_account',
          },
        }
      : {}),
  },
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
      trustedProviders: ['google', 'microsoft'],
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
