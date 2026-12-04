import { expect, test } from '@playwright/test';
import { signInWithOrg } from '../utils/session';

/**
 * "Add organization" in the organisation switcher.
 *
 * It links to /setup?intent=create-additional. The guard that decides
 * whether you belong on setup used to sit in setup/layout.tsx and read
 * the intent from an `x-intent` request header, because layouts do not
 * receive searchParams in the App Router. Nothing ever set that header,
 * so the intent never arrived and everyone with an organisation was
 * redirected straight back to it. Adding a second organisation was
 * impossible from the UI.
 *
 * Both directions matter. Dropping the guard entirely would "fix" the
 * first test and break the second.
 */
test.use({ viewport: { width: 1280, height: 900 } });

/**
 * SKIPPED, and not because the tests are wrong.
 *
 * /setup is a route handler that writes a setup session to Redis, and
 * the page then reads it back on the next request. With placeholder
 * Upstash credentials that write hangs. The obvious substitute,
 * MOCK_REDIS=true, does not work either: packages/kv constructs its
 * in-memory client per module instance, and Next bundles route handlers
 * separately from pages, so the session is written into one Map and
 * read from an empty one. The page then falls back to redirect('/setup')
 * and the test watches a redirect loop.
 *
 * The whole setup flow needs a real shared store before it can be
 * exercised end to end. Un-skip once the suite has one.
 *
 * This means the fix in this PR is NOT covered by a passing test. It was
 * verified by reading the code and by confirming the old code path could
 * never see the query parameter.
 */
test.describe.skip('creating an additional organisation', () => {
  test('the intent parameter gets you to the setup form', async ({ page }) => {
    await signInWithOrg(page, 'Second Org');

    await page.goto('/en/setup?intent=create-additional');

    // The route handler mints a setup session and keeps the query
    // string, so the final URL is /en/setup/{setupId}?intent=...
    await page.waitForURL(/\/setup\/[a-zA-Z0-9]+/, { timeout: 30_000 });
    await expect(page.getByPlaceholder('e.g., Acme Inc.')).toBeVisible();
  });

  test('without it you are returned to the organisation you have', async ({
    page,
  }) => {
    const orgId = await signInWithOrg(page, 'Existing Org');

    await page.goto('/en/setup');

    // No intent means no business on setup: back to the product.
    await page.waitForURL(new RegExp(`/${orgId}/`), { timeout: 30_000 });
  });
});
