import { auth } from '@/utils/auth';
import { headers } from 'next/headers';
import { notFound } from 'next/navigation';

// Pen-testing is now a top-level system. Access is gated by PentestSubscription
// per-org (created via Stripe checkout), not a global PostHog feature flag.
// The page itself surfaces an upgrade CTA when no subscription exists.
export default async function SecurityLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await auth.api.getSession({
    headers: await headers(),
  });

  if (!session?.user?.id) {
    return notFound();
  }

  return <>{children}</>;
}
