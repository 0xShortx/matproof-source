'use server';

import { auth } from '@/app/lib/auth';
import { createSafeActionClient } from 'next-safe-action';
import { cookies } from 'next/headers';
import { headers } from 'next/headers';
import { z } from 'zod';

const handleServerError = (e: Error) => {
  if (e instanceof Error) {
    // Check for common OTP-related error messages
    const errorMessage = e.message.toLowerCase();
    console.error('Error message (lowercase):', errorMessage);

    if (errorMessage.includes('invalid') && errorMessage.includes('otp')) {
      return 'Invalid OTP code. Please check your code and try again.';
    }

    if (errorMessage.includes('expired') && errorMessage.includes('otp')) {
      return 'OTP code has expired. Please request a new code.';
    }

    if (errorMessage.includes('not found') || errorMessage.includes('user not found')) {
      return 'No account found with this email address.';
    }

    // For other authentication errors, provide a more specific message
    if (errorMessage.includes('unauthorized') || errorMessage.includes('authentication')) {
      return 'Authentication failed. Please try again.';
    }

    if (errorMessage.includes('too many attempts')) {
      return 'Too many requests. Please try again later.';
    }

    // If we can't match a specific error, throw a generic but helpful message
    return 'Login failed. Please check your OTP code and try again.';
  }

  return 'Something went wrong while executing the operation';
};

export const login = createSafeActionClient({ handleServerError })
  .inputSchema(
    z.object({
      otp: z.string(),
      email: z.string().email(),
    }),
  )
  .action(async ({ parsedInput }) => {
    // DEV MODE: Skip actual auth and set fake cookie
    if (process.env.NEXT_PUBLIC_SKIP_AUTH === 'true') {
      console.log('DEV MODE: Bypassing auth for', parsedInput.email);
      // Set fake session cookie
      const cookieStore = await cookies();
      cookieStore.set('dev_session', 'logged_in', {
        httpOnly: true,
        secure: false,
        sameSite: 'lax',
        maxAge: 60 * 60 * 24, // 1 day
      });
      return { success: true };
    }

    const headersList = await headers();

    // Don't pass asResponse: true here. With asResponse the SDK returns a
    // Response object instead of throwing on invalid OTP, and our server
    // action then unconditionally returned {success: true} — so any
    // garbage code rendered "OTP verified" client-side. asResponse also
    // bypasses the nextCookies() plugin hook, which means even a *valid*
    // OTP wouldn't actually set the session cookie. Letting the SDK
    // throw + return data lets nextCookies persist the cookie via Next's
    // cookies() API and surfaces real errors back to the client.
    await auth.api.signInEmailOTP({
      headers: headersList,
      body: {
        email: parsedInput.email,
        otp: parsedInput.otp,
      },
    });

    return {
      success: true,
    };
  });
