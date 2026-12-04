import { expect, test } from '@playwright/test';
import { authenticateTestUser, clearAuth } from '../utils/auth-helpers';
import { generateTestData } from '../utils/helpers';

/**
 * Two redirect contracts that hold today.
 *
 * A third test used to live here, "user with null onboardingCompleted is
 * NOT redirected to onboarding". Its premise is gone: the column is
 * `Boolean @default(false)`, not nullable (organization.prisma), and
 * [locale]/page.tsx redirects on `onboardingCompleted === false`. The
 * product now does exactly what that test forbade, so it was asserting
 * the opposite of the intended behaviour. The live version of that
 * contract is in onboarding-gate.spec.ts.
 */
test.describe('middleware redirects', () => {
  test.beforeEach(async ({ page }) => {
    await clearAuth(page);
  });

  // Skipped, and the reason is worth keeping rather than deleting the
  // test: /setup stores its session in Redis, and with the placeholder
  // Upstash credentials the route hangs and renders blank. The obvious
  // fix, MOCK_REDIS=true, gives each process its own in-memory store and
  // broke three other specs that write through server actions — one
  // test gained, three lost. Un-skip this once the suite has a real
  // Redis, or once the mock is shared across processes.
  test.skip('a user without an organisation is sent to setup', async ({ page }) => {
    const testData = generateTestData();

    await authenticateTestUser(page, {
      email: testData.email,
      name: testData.userName,
      skipOrg: true,
    });

    // '/en', not '/'. Production 307s the bare root to /en correctly,
    // but under `next dev` the first request can land before that route
    // has compiled and come back 404, which reads like a broken app.
    await page.goto('/en');

    // Wait for the redirect rather than sleeping through it. The setup
    // id is generated per session, hence the pattern.
    await page.waitForURL(/\/setup\/[a-zA-Z0-9]+/, { timeout: 30_000 });
  });

  test('an unauthenticated user is sent to auth', async ({ page }) => {
    // The organisation does not exist, and that is deliberate: the auth
    // check must come first. If it did not, this would 404 instead.
    await page.goto('/en/org_123/frameworks');

    await page.waitForURL(/\/auth/, { timeout: 15_000 });
  });
});
