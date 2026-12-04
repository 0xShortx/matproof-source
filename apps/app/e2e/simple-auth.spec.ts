import { expect, test } from '@playwright/test';
import { signInWithOrg } from './utils/session';

/**
 * The smallest possible check that signing in works at all: a session
 * cookie exists, and an authenticated user cannot sit on /auth.
 *
 * The previous version looked for a cookie literally named
 * `better-auth.session_token`. Better Auth prefixes it per environment
 * — `local` under NODE_ENV=development — so that lookup could not
 * succeed against a dev server. It then accepted any of five different
 * destinations, which made it pass even if every user were dumped on
 * /no-access.
 */
test('signing in gives a session and keeps you off the auth page', async ({ page, context }) => {
  const orgId = await signInWithOrg(page, 'Simple Auth');

  const cookies = await context.cookies();
  const sessionCookie = cookies.find((c) => c.name.endsWith('session_token'));
  expect(
    sessionCookie,
    `no session cookie among: ${cookies.map((c) => c.name).join(', ')}`,
  ).toBeDefined();

  // An authenticated user asking for the login page is sent onward.
  await page.goto('/en/auth');
  await page.waitForURL(new RegExp(`/${orgId}/`), { timeout: 15_000 });
});
