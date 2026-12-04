import { auth } from '@/utils/auth';
import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { NextRequest } from 'next/server';
import { createSetupSession } from './lib/setup-session';

export async function GET(request: NextRequest) {
  const session = await auth.api.getSession({
    headers: await headers(),
  });

  // Extract locale from the URL pathname (e.g., /en/setup -> en)
  const pathname = request.nextUrl.pathname;
  const locale = pathname.split('/')[1] || 'en';

  // Get search params from the request
  const searchParams = request.nextUrl.searchParams.toString();
  const queryString = searchParams ? `?${searchParams}` : '';

  if (!session?.user?.id) {
    redirect(`/${locale}/auth${queryString}`);
  }

  const setupSession = await createSetupSession(session.user.id);
  redirect(`/${locale}/setup/${setupSession.id}${queryString}`);
}
