import { expect, test } from '@playwright/test';
import { seedControl, seedRequirementMapping } from '../utils/db';
import { signInWithOrg } from '../utils/session';

/**
 * The two paths that took a page to the error boundary or did nothing at
 * all, shipped, and were found by a person clicking. Both are render-time
 * or wiring failures that a typecheck cannot see.
 *
 * - Link evidence opened a Radix Select with an empty-string SelectItem,
 *   which throws during render. Fixed in #357 with a 'general' sentinel.
 * - The empty-state "Add vendor" call to action wrote ?createVendorSheet
 *   to the URL and nothing listened, so the button looked dead. Fixed in
 *   #357 by having the sheet read that query parameter.
 */

// Below 768px these sheets render as a Drawer instead. Every assertion
// here is about the Sheet, so pin a desktop viewport.
test.use({ viewport: { width: 1280, height: 900 } });

test.describe('paths that used to crash or do nothing', () => {
  test('Link Evidence opens its sheet instead of the error boundary', async ({ page }) => {
    const orgId = await signInWithOrg(page, 'Crash Paths');
    const controlId = await seedControl(orgId, 'Access control');
    // Without a mapping the requirement picker is not rendered at all,
    // and the picker is where the crash lived.
    await seedRequirementMapping(orgId, controlId);

    await page.goto(`/en/${orgId}/controls/${controlId}`);

    // "Submissions" is the tab, "Evidence" is the neighbouring one. #346
    // renamed these; picking the wrong one silently tests nothing.
    await page.getByRole('tab', { name: 'Submissions' }).click();

    await page.getByRole('button', { name: 'Link Evidence' }).click();

    // The crash showed up as the error boundary replacing the page, so
    // assert on the sheet actually being there, not on the click.
    await expect(page.getByRole('heading', { name: 'Link Evidence to Control' })).toBeVisible();

    // The crash came from a SelectItem with an empty value inside this
    // picker, so open it. Rendering the item list is the exact step that
    // used to throw; asserting the sheet is on screen would not reach it.
    await page.getByRole('dialog').getByRole('combobox').nth(1).click();
    await expect(page.getByRole('option', { name: 'General (all requirements)' })).toBeVisible();
  });

  test('the empty-state Add vendor button opens the create sheet', async ({ page }) => {
    const orgId = await signInWithOrg(page, 'Crash Paths');

    // A fresh organization has no vendors, which is what renders the
    // onboarding card and its call to action.
    await page.goto(`/en/${orgId}/vendors`);

    // The header trigger reads "Add Vendor"; this is the large card CTA
    // and its label is lowercase. Role lookups match case-insensitively,
    // so match the text exactly instead.
    await page.getByText('Add vendor', { exact: true }).click();

    await expect(page.getByRole('heading', { name: 'Create Vendor' })).toBeVisible();

    // The button used to only rewrite the URL. Assert the sheet opened,
    // and that the parameter it writes is the one the sheet listens for.
    await expect(page).toHaveURL(/createVendorSheet=true/);
  });
});
