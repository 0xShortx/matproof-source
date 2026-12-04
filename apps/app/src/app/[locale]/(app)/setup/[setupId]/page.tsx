import { MinimalHeader } from '@/components/layout/MinimalHeader';
import { auth } from '@/utils/auth';
import { db } from '@db/server';
import { Metadata } from 'next';
import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { OnboardingSidebar } from '../components/OnboardingSidebar';
import { OrganizationSetupForm } from '../components/OrganizationSetupForm';
import { getSetupSession } from '../lib/setup-session';

export const metadata: Metadata = {
  title: 'Setup Your Organization | Matproof',
};

interface SetupPageProps {
  params: Promise<{ setupId: string }>;
  searchParams: Promise<{ inviteCode?: string; intent?: string }>;
}

export default async function SetupWithIdPage({ params, searchParams }: SetupPageProps) {
  const { setupId } = await params;
  const session = await auth.api.getSession({
    headers: await headers(),
  });
  const user = session?.user;

  if (!session || !session.session || !user) {
    return redirect('/auth');
  }

  // Verify the setup session exists and belongs to this user
  const setupSession = await getSetupSession(setupId);

  if (!setupSession || setupSession.userId !== user.id) {
    // Invalid or expired session, redirect to regular setup
    return redirect('/setup');
  }

  // If there's an inviteCode in the URL, redirect to the new invitation route
  const { inviteCode, intent } = await searchParams;
  if (inviteCode) {
    return redirect(`/invite/${inviteCode}`);
  }

  // Someone who already has an organisation normally has no business on
  // setup, so send them back to it — unless they said they are here to
  // create another one. The organisation switcher links to
  // /setup?intent=create-additional for exactly that.
  //
  // This check lives here rather than in setup/layout.tsx because
  // layouts do not receive searchParams in the App Router. The layout
  // read `x-intent` off the request headers instead, expecting some
  // middleware to copy the query parameter across. That middleware was
  // never written, so the intent never arrived, and every attempt to
  // add a second organisation bounced the user back to their first one.
  if (intent !== 'create-additional') {
    const existingOrg = await db.organization.findFirst({
      where: { members: { some: { userId: user.id } } },
      orderBy: { createdAt: 'desc' },
      select: { id: true, onboardingCompleted: true },
    });

    if (existingOrg) {
      return redirect(
        existingOrg.onboardingCompleted
          ? `/${existingOrg.id}/frameworks`
          : `/onboarding/${existingOrg.id}`,
      );
    }
  }

  return (
    <div className="flex flex-1 min-h-0">
      {/* Form Section - Left Side */}
      <div className="flex-1 flex flex-col">
        <MinimalHeader user={user} organizations={[]} currentOrganization={null} variant="setup" />

        <OrganizationSetupForm
          setupId={setupId}
          initialData={setupSession.formData}
          currentStep={setupSession.currentStep}
        />
      </div>

      {/* Sidebar Section - Right Side, Hidden on Mobile */}
      <div className="hidden md:flex md:w-1/2 min-h-screen bg-[#FAFAFA] items-end justify-center py-16 px-8">
        <OnboardingSidebar className="w-full max-w-xl mx-auto h-1/2 mt-auto" />
      </div>
    </div>
  );
}
