import { expect, test, type Page } from '@playwright/test';
import { countAuditPlanScope, seedAuditPlan, seedControl, seedVendor } from '../utils/db';
import { signInWithOrg } from '../utils/session';

/**
 * #348, "Audit plans: structured scope for vendors and controls".
 *
 * Two separate defects lived here:
 *
 *  - The plan detail page called `/v1/audit-plans/:id` and a findings
 *    endpoint, neither of which existed. Every plan rendered the string
 *    "Audit plan not found", so the feature looked absent rather than
 *    broken.
 *  - Findings rendered as blank rows, because the code read `title` and
 *    the Finding model has no such column. The text is in `content`.
 *
 * The second one is why these tests assert on visible finding text and
 * not merely on the section being present. A blank row satisfies
 * "the Findings heading exists".
 */

// Below 768px the app swaps Sheets for Drawers.
test.use({ viewport: { width: 1280, height: 900 } });

/**
 * Click Save and wait for the write to actually land.
 *
 * Waiting on the "Scope updated" toast is not reliable — it dismisses
 * itself, so under parallel load it can come and go between two polls.
 * Waiting on the button leaving "Saving..." is worse: if the poll misses
 * that state entirely the wait returns at once and the reload below
 * cancels the request still in flight, which is how a removal silently
 * failed to persist.
 *
 * So wait on the rows. That is what the assertions are about anyway.
 */
async function saveScope(page: Page, planId: string, expectedRows: number) {
  await page.getByRole('button', { name: 'Save' }).click();
  await expect.poll(() => countAuditPlanScope(planId), { timeout: 30_000 }).toBe(expectedRows);
}

test.describe('audit plan detail', () => {
  test('the plan page loads instead of saying it does not exist', async ({ page }) => {
    const orgId = await signInWithOrg(page, 'Audit Scope');
    const { programId, planId } = await seedAuditPlan(orgId);

    await page.goto(`/en/${orgId}/audit-programs/${programId}/plans/${planId}`);

    // The exact string the broken page rendered. Assert its absence
    // first: everything below would be vacuous if the page were empty.
    await expect(page.getByText('Audit plan not found')).toHaveCount(0);

    await expect(page.getByRole('heading', { name: 'In scope' })).toBeVisible();
  });

  test('scope survives a save and a reload, and a removal sticks', async ({ page }) => {
    // Two save-and-reload cycles against a dev server.
    test.setTimeout(90_000);
    const orgId = await signInWithOrg(page, 'Audit Scope');
    const { programId, planId } = await seedAuditPlan(orgId);
    await seedVendor(orgId, 'Scoped Vendor');
    await seedControl(orgId, 'Scoped Control');

    const planUrl = `/en/${orgId}/audit-programs/${programId}/plans/${planId}`;
    await page.goto(planUrl);

    // The picker opens on focus. Do not type into it: cmdk filters on
    // the option's value, which is the row id, so typing the name
    // filters the option away.
    await page.getByPlaceholder('Select vendors').click();
    await page.getByRole('option', { name: 'Scoped Vendor' }).click();
    // The list stays open and covers the picker below it, which then
    // never becomes stable enough to click. Escape is not enough — the
    // component reopens on focus — so click away to blur it.
    await page.getByRole('heading', { name: 'In scope' }).click();

    await page.getByPlaceholder('Select controls').click();
    await page.getByRole('option', { name: 'Scoped Control' }).click();
    await page.getByRole('heading', { name: 'In scope' }).click();

    await saveScope(page, planId, 2);

    // A reload is the point. The save action replaces the whole scope
    // set, so an in-memory chip proves nothing about what persisted.
    await page.reload();
    // The name appears twice after a save: once as a chip in the picker
    // and once in the saved-scope list below it.
    await expect(page.getByText('Scoped Vendor').first()).toBeVisible();
    await expect(page.getByText('Scoped Control').first()).toBeVisible();

    // Removing one must not take the other with it.
    //
    // A selected option is filtered out of the list — reopening the
    // picker shows "Nothing to choose from" — so removal goes through
    // the chip's X. That button is icon-only with no accessible name,
    // hence the chip-with-a-button locator rather than a role lookup.
    const vendorChip = page
      .locator('div,span')
      .filter({ hasText: /^Scoped Vendor$/ })
      .filter({ has: page.getByRole('button') })
      // .last() is the chip itself. The picker container matches the
      // same text — a placeholder is an attribute, not text content —
      // and it holds both the chip's X and the clear-all button.
      .last();
    await vendorChip.getByRole('button').click();

    await saveScope(page, planId, 1);

    await page.reload();
    // Zero occurrences: gone from both the picker and the saved list.
    await expect(page.getByText('Scoped Vendor')).toHaveCount(0);
    await expect(page.getByText('Scoped Control').first()).toBeVisible();
  });

  test('findings show their text, not blank rows', async ({ page }) => {
    const orgId = await signInWithOrg(page, 'Audit Scope');
    const findingContent = 'Access reviews were not evidenced for Q3 privileged accounts.';
    const { programId, planId } = await seedAuditPlan(orgId, {
      findingContent,
    });

    await page.goto(`/en/${orgId}/audit-programs/${programId}/plans/${planId}`);

    await expect(page.getByRole('heading', { name: 'Findings (1)' })).toBeVisible();

    // This is the assertion the bug would fail. The heading and the row
    // both existed while the text was empty.
    await expect(page.getByText(findingContent)).toBeVisible();
  });
});
