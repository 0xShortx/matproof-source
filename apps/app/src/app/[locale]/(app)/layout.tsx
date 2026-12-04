import { SentryUserContext } from '@/components/sentry-user-context';
import { auth } from '@/utils/auth';
import { db } from '@db/server';
import * as Sentry from '@sentry/nextjs';
import { headers } from 'next/headers';
import { redirect } from 'next/navigation';

export default async function Layout({ children }: { children: React.ReactNode }) {
  // DEV MODE: Skip auth check
  if (process.env.NEXT_PUBLIC_SKIP_AUTH === 'true') {
    return <>{children}</>;
  }

  const hdrs = await headers();
  const session = await auth.api.getSession({
    headers: hdrs,
  });

  if (!session) {
    return redirect('/auth');
  }

  // Attribute every server-side Sentry event in this request to the
  // authenticated user. The [orgId] layout adds the org/plan tags.
  Sentry.setUser({
    id: session.user.id,
    email: session.user.email,
  });

  const pendingInvite = await db.invitation.findFirst({
    where: {
      email: session.user.email,
      status: 'pending',
    },
  });

  if (pendingInvite) {
    let path = hdrs.get('x-pathname') || hdrs.get('referer') || '';
    // normalize potential locale prefix
    path = path.replace(/\/([a-z]{2})\//, '/');
    const target = `/invite/${pendingInvite.id}`;
    if (!path.startsWith(target)) {
      return redirect(target);
    }
  }

  return (
    <>
      <SentryUserContext userId={session.user.id} email={session.user.email} />
      {children}
    </>
  );
}
