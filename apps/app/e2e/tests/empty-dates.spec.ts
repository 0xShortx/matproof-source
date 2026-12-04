import { expect, test, type Page } from '@playwright/test';
import { readControlReviewDates, seedAuditPlan, seedControl } from '../utils/db';
import { signInWithOrg } from '../utils/session';

/**
 * #363 and #361, the two halves of one change.
 *
 * A blank optional date was rejected as malformed: an empty string
 * reached the ISO validator and came back "must be a valid ISO 8601
 * date". The fix treats '' as "no date" before validating.
 *
 * The obvious way to fix that — normalise '' to undefined everywhere —
 * would have passed the first test below and silently destroyed the
 * last one, because a cleared review date needs '' to mean null rather
 * than "leave untouched". So both directions are asserted here. A suite
 * that only checks "blank saves" gives false confidence on exactly the
 * change most likely to break it.
 */

test.use({ viewport: { width: 1280, height: 900 } });

async function openCreatePlanSheet(page: Page, orgId: string) {
  const { programId } = await seedAuditPlan(orgId);
  await page.goto(`/en/${orgId}/audit-programs/${programId}`);

  // The header button is "Create Plan"; the submit inside the sheet is
  // "Create Audit Plan". They are deliberately different strings.
  await page.getByRole('button', { name: 'Create Plan' }).click();
  await expect(page.getByRole('heading', { name: 'Create Audit Plan' })).toBeVisible();
}

test.describe('dates on the create audit plan sheet', () => {
  test('a plan with blank fieldwork dates saves', async ({ page }) => {
    const orgId = await signInWithOrg(page, 'Empty Dates');
    await openCreatePlanSheet(page, orgId);

    await page.getByLabel('Plan Name').fill('Blank fieldwork dates');
    // Fieldwork Start and Fieldwork End are deliberately left empty.

    await page.getByRole('button', { name: 'Create Audit Plan', exact: true }).click();

    // A cold dev server compiles the action on first hit; the default
    // 5s expect timeout is shorter than that compile.
    // The toast renders the same string in its title and description.
    await expect(page.getByText('Audit Plan Created').first()).toBeVisible({
      timeout: 20_000,
    });
    await expect(page.getByText('Blank fieldwork dates').first()).toBeVisible({
      timeout: 20_000,
    });
  });

  test('an end date before the start date is rejected', async ({ page }) => {
    const orgId = await signInWithOrg(page, 'Empty Dates');
    await openCreatePlanSheet(page, orgId);

    await page.getByLabel('Plan Name').fill('Reversed dates');
    await page.getByLabel('Start Date').fill('2026-06-01');
    await page.getByLabel('End Date').fill('2026-05-01');

    await page.getByRole('button', { name: 'Create Audit Plan', exact: true }).click();

    await expect(page.getByText('End date cannot be before Start date.')).toBeVisible({
      timeout: 20_000,
    });
    await expect(page.getByText('Audit Plan Created')).toHaveCount(0);
  });

  test('a date outside the sanity window is rejected', async ({ page }) => {
    const orgId = await signInWithOrg(page, 'Empty Dates');
    await openCreatePlanSheet(page, orgId);

    await page.getByLabel('Plan Name').fill('Far future');

    const fieldworkStart = page.getByLabel('Fieldwork Start');
    await fieldworkStart.fill('3333-03-31');

    await page.getByRole('button', { name: 'Create Audit Plan', exact: true }).click();

    // Two layers reject this, and the outer one wins: the input carries
    // max="2050-12-31", so the browser blocks submission and shows its
    // own tooltip. Zod's "Enter a date between 1990 and 2050." never
    // renders because the form is never submitted.
    //
    // Assert the constraint rather than the tooltip text, which is
    // localised by the browser and not ours to depend on.
    await expect(fieldworkStart).toHaveJSProperty('validity.rangeOverflow', true);

    // Whichever layer catches it, nothing may be created.
    await expect(page.getByText('Audit Plan Created')).toHaveCount(0);
  });
});

test.describe('clearing a control review date', () => {
  test('a set review date can be cleared again', async ({ page }) => {
    // Two save-and-reload cycles against a dev server.
    test.setTimeout(90_000);

    const orgId = await signInWithOrg(page, 'Empty Dates');
    const controlId = await seedControl(orgId, 'Review date control');

    await page.goto(`/en/${orgId}/controls/${controlId}`);

    // The overview form saves on blur — detail pages commit per field,
    // only sheets keep an explicit Save. The inline "Saved" marker is
    // the confirmation; there is no toast on success.
    const lastReview = page.getByLabel('Last review');
    await lastReview.fill('2026-03-01');
    await lastReview.blur();

    // Wait on the row, not on the inline "Saved" marker. That marker
    // hides itself after 2500ms, so under parallel load it can come and
    // go between two polls and fail a perfectly good run. The column is
    // what the test is actually about.
    await expect
      .poll(async () => (await readControlReviewDates(controlId)).lastReviewDate, {
        timeout: 30_000,
      })
      .not.toBeNull();

    await page.reload();
    await expect(page.getByLabel('Last review')).toHaveValue('2026-03-01');

    const toClear = page.getByLabel('Last review');
    await toClear.fill('');
    await toClear.blur();

    // The half a global '' -> undefined transform would have destroyed:
    // the field would look saved while the old date survived in the
    // column. So assert the column, not the input.
    await expect
      .poll(async () => (await readControlReviewDates(controlId)).lastReviewDate, {
        timeout: 30_000,
      })
      .toBeNull();

    await page.reload();
    await expect(page.getByLabel('Last review')).toHaveValue('');
  });
});
