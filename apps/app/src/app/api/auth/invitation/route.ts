import { routing } from '@/i18n/routing';
import { auth } from '@/utils/auth';
import { headers } from 'next/headers';
import { redirect } from 'next/navigation';

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const inviteCode = searchParams.get('code');
  const locale = routing.defaultLocale;

  if (!inviteCode) {
    return redirect(`/${locale}/`);
  }

  const session = await auth.api.getSession({
    headers: await headers(),
  });

  if (!session?.user?.id) {
    // If not logged in, redirect to auth with the invite code
    return redirect(`/${locale}/auth?inviteCode=${encodeURIComponent(inviteCode)}`);
  }

  // If logged in, redirect to the invitation page, which will handle validation
  return redirect(`/${locale}/invite/${inviteCode}`);
}
