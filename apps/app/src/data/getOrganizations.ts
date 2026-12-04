'use server';

import { auth } from '@/utils/auth';
import { db } from '@db/server';
import { headers } from 'next/headers';

export async function getOrganizations() {
  let user: { id: string; name?: string | null; email: string } | null = null;

  // DEV MODE: Get dev user directly from DB
  if (process.env.NEXT_PUBLIC_SKIP_AUTH === 'true') {
    const devUser = await db.user.findFirst({
      where: { email: 'dev@local.test' },
    });
    if (devUser) {
      user = { id: devUser.id, name: devUser.name, email: devUser.email };
    }
  }

  // Normal auth check
  if (!user) {
    const session = await auth.api.getSession({
      headers: await headers(),
    });
    user = session?.user ?? null;
  }

  if (!user) {
    throw new Error('Not authenticated');
  }

  const memberOrganizations = await db.member.findMany({
    where: {
      userId: user.id,
      // Match the layout's check (`deactivated: false`) so a user whose
      // member.isActive happens to be false still sees their own org in the
      // switcher. Without this the layout loads the org but the switcher
      // shows "Select organization" because the current org isn't in its
      // list.
      deactivated: false,
    },
    include: {
      organization: true,
    },
  });

  const organizations = memberOrganizations.map((member) => member.organization);

  return {
    organizations,
  };
}
