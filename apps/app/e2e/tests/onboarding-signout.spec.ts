import { expect, test } from '@playwright/test';
import { signInWithOrg } from '../utils/session';

/**
 * Signing out from inside onboarding.
 *
 * This is a real support path: someone signs up with the wrong address
 * and has to get back out to start again. Nothing else in the suite
 * touches the onboarding header or session teardown.
 *
 * The previous version walked the whole three-step setup wizard to get
 * here, and died on `input[type="checkbox"]:checked` — frameworks are
 * button pills now, so no checkbox has existed for months. It also
 * waited for /upgrade/org_, a hop the product removed, and asserted
 * "Step 1 of 9" when there is no step counter and 15 steps. Seeding an
 * organisation with onboarding unfinished skips all of that.
 */
test.use({ viewport: { width: 1280, height: 900 } });

test.describe('signing out of onboarding', () => {
  test('the avatar menu shows who is signed in', async ({ page }) => {
    const email = `e2e-signout-${Date.now()}@example.com`;
    const name = 'Wrong Address';

    const orgId = await signInWithOrg(page, name, {
      email,
      completeOnboarding: false,
    });

    await page.goto(`/en/onboarding/${orgId}`);

    await page.getByTestId('onboarding-user-menu-trigger').click();

    // The whole point: seeing which account you are in before deciding
    // to leave it.
    await expect(page.getByText(name)).toBeVisible();
    await expect(page.getByText(email)).toBeVisible();
  });

  test('signing out ends the session and locks the route', async ({ page }) => {
    const orgId = await signInWithOrg(page, 'Wrong Address', {
      completeOnboarding: false,
    });

    await page.goto(`/en/onboarding/${orgId}`);

    await page.getByTestId('onboarding-user-menu-trigger').click();
    await page.getByTestId('onboarding-sign-out').click();

    await page.waitForURL(/\/auth/, { timeout: 15_000 });

    // Back on the onboarding URL the layout calls notFound() rather than
    // redirecting to auth, so this asserts a 404 rather than a redirect.
    // Worth knowing: a signed-out user revisiting their own onboarding
    // link gets "page not found", not a login prompt.
    const response = await page.goto(`/en/onboarding/${orgId}`);
    expect(response?.status()).toBe(404);
    await expect(page.getByTestId('onboarding-user-menu-trigger')).toHaveCount(0);
  });
});
