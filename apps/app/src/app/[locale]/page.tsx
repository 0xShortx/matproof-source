import { auth } from '@/utils/auth';
import { db } from '@db/server';
import { cookies, headers } from 'next/headers';
import { redirect } from 'next/navigation';

const VALID_LOCALES = ['en', 'de', 'fr', 'es', 'nl', 'it'];

export default async function LocaleRootPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const { locale: urlLocale } = await params;

  // Prefer the user's stored locale preference over whatever is in the URL.
  // This ensures a German-speaking user landing on /en (e.g. via a hardcoded
  // link from the landing page) still gets redirected to /de/...
  const cookieStore = await cookies();
  const cookieLocale = cookieStore.get('NEXT_LOCALE')?.value;
  const locale =
    cookieLocale && VALID_LOCALES.includes(cookieLocale) ? cookieLocale : urlLocale;
  
  const session = await auth.api.getSession({
    headers: await headers(),
  });

  // Helper function to build URL with search params
  const buildUrlWithParams = async (path: string): Promise<string> => {
    const params = new URLSearchParams();
    Object.entries(await searchParams).forEach(([key, value]) => {
      if (value !== undefined) {
        if (Array.isArray(value)) {
          value.forEach((v) => params.append(key, v));
        } else {
          params.append(key, value);
        }
      }
    });
    const queryString = params.toString();
    return queryString ? `${path}?${queryString}` : path;
  };

  if (!session) {
    return redirect(await buildUrlWithParams(`/${locale}/auth`));
  }

  const intent = (await searchParams)?.intent;
  const orgId = session.session.activeOrganizationId;

  if (!orgId) {
    // If the user has no active org, check for pending invitations for this email
    const pendingInvite = await db.invitation.findFirst({
      where: {
        email: session.user.email,
        status: 'pending',
      },
    });

    if (pendingInvite?.id) {
      return redirect(await buildUrlWithParams(`/${locale}/invite/${pendingInvite!.id}`));
    }

    return redirect(await buildUrlWithParams(`/${locale}/setup`));
  }

  // If user is explicitly creating an additional org, go to setup regardless of current org state
  if (intent === 'create-additional') {
    return redirect(await buildUrlWithParams(`/${locale}/setup`));
  }

  // Honour product intent from landing-page URLs even for returning users:
  // ?product=pentest means "I want the pentest product right now", so route
  // them straight to the pentest upgrade page regardless of compliance state.
  const sp = await searchParams;
  if (sp?.product === 'pentest') {
    return redirect(await buildUrlWithParams(`/${locale}/upgrade/${orgId}/pentest`));
  }

  // If org exists but hasn't completed onboarding, route to onboarding flow
  // DEV MODE: Skip onboarding redirect
  const org = await db.organization.findUnique({
    where: { id: orgId },
    select: { onboardingCompleted: true, hasComplianceAccess: true, hasPentestAccess: true },
  });
  if (org?.onboardingCompleted === false && process.env.NEXT_PUBLIC_SKIP_AUTH !== 'true') {
    return redirect(await buildUrlWithParams(`/${locale}/onboarding/${orgId}`));
  }

  const member = await db.member.findFirst({
    where: {
      organizationId: orgId,
      userId: session.user.id,
      deactivated: false,
    },
  });

  if (!member) {
    return redirect(await buildUrlWithParams(`/${locale}/setup`));
  }

  // Pentest-only customers land on their pentest dashboard, not /frameworks.
  // Compliance customers (and dual-product) keep the existing /frameworks landing.
  if (org && org.hasPentestAccess && !org.hasComplianceAccess) {
    return redirect(await buildUrlWithParams(`/${locale}/${orgId}/security/penetration-tests`));
  }

  return redirect(await buildUrlWithParams(`/${locale}/${orgId}/frameworks`));
}
