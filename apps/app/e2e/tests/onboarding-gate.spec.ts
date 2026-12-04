import { expect, test } from '@playwright/test';
import { signInWithOrg } from '../utils/session';

/**
 * Salvaged from split-onboarding.spec.ts, which tested a product that no
 * longer exists: new organisations used to be parked behind a "book a
 * call, we approve you" wall before they could use anything. They are
 * not — create-organization-minimal.ts hardcodes `hasAccess: true`.
 *
 * One contract from that file is still live and worth keeping: an
 * organisation that has not finished onboarding cannot reach product
 * routes. See apps/app/src/app/[locale]/(app)/[orgId]/layout.tsx, which
 * redirects to /onboarding when onboardingCompleted is false.
 */
test.use({ viewport: { width: 1280, height: 900 } });

test.describe('the onboarding gate', () => {
  test('product routes bounce an organisation that has not onboarded', async ({ page }) => {
    // Access and trial are opened so the paywall does not redirect
    // first and mask the gate this test is about; onboarding is left
    // unfinished on purpose.
    const orgId = await signInWithOrg(page, 'Gate', {
      completeOnboarding: false,
    });

    for (const route of ['frameworks', 'policies']) {
      await page.goto(`/en/${orgId}/${route}`);
      await expect(page).toHaveURL(/\/onboarding\/org_/);
    }
  });
});
