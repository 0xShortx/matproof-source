import { auth } from '@/app/lib/auth';
import { headers } from 'next/headers';
import { redirect } from 'next/navigation';

export default async function Layout({ children }: { children: React.ReactNode }) {
  // DEV MODE: Skip auth check
  if (process.env.NEXT_PUBLIC_SKIP_AUTH === 'true') {
    return <div className="mx-auto max-w-3xl">{children}</div>;
  }

  const session = await auth.api.getSession({ headers: await headers() });

  if (!session) {
    return redirect('/auth');
  }

  return <div className="mx-auto max-w-3xl">{children}</div>;
}
