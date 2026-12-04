import { expect, test, type Page } from '@playwright/test';
import { seedControl } from '../utils/db';
import { signInWithOrg } from '../utils/session';

/**
 * #361 made SheetContent a flex column so SheetBody can scroll. That
 * touches every sheet in the app, which makes it the change with the
 * largest blast radius in the 2026-09-05/06 batch.
 *
 * The bug it fixed: on a short viewport the sheet body grew past the
 * screen and the submit button sat below the fold with nothing to
 * scroll. The form was unusable and nothing threw.
 *
 * So the assertion is not "the sheet opened" — it is "the submit button
 * is actually reachable". A visible-but-offscreen button passes
 * toBeVisible() in Playwright, hence the explicit viewport check.
 */

// 700px tall is the case from the bug report. Width stays desktop: below
// 768px several of these render a Drawer rather than a Sheet.
test.use({ viewport: { width: 1280, height: 700 } });

/**
 * What #361 actually fixed.
 *
 * SheetContent became a flex column with SheetBody as `flex-1 min-h-0
 * overflow-y-auto`. Before that the body could not scroll: on a short
 * viewport the form ran past the bottom of the screen and the submit
 * button was unreachable. Nothing threw — the form was simply
 * impossible to complete.
 *
 * So the assertion is NOT "the button is on screen". On a 700px
 * viewport a long form legitimately puts it below the fold; that is
 * what the scroll container is for. The assertion is that it can be
 * brought into view at all, and that the header does not scroll away
 * with it — the header sits outside the scrollable body.
 */
async function expectSubmitReachable(
  page: Page,
  submit: ReturnType<Page['getByRole']>,
  heading: ReturnType<Page['getByRole']>,
) {
  await expect(submit).toBeVisible();

  const headingBefore = await heading.boundingBox();
  expect(headingBefore, 'the sheet heading has no layout box').not.toBeNull();

  // The whole point of the fix: this is what could not happen before.
  await submit.scrollIntoViewIfNeeded();

  // ratio 1 = every pixel of the button is on screen once scrolled to.
  await expect(submit).toBeInViewport({ ratio: 1, timeout: 10_000 });

  // The header is outside SheetBody, so scrolling the body must not
  // move it. If it moved, the whole sheet scrolled and the flex column
  // is gone again.
  const headingAfter = await heading.boundingBox();
  expect(
    Math.abs(headingAfter!.y - headingBefore!.y),
    'the sheet header moved when the body scrolled',
  ).toBeLessThanOrEqual(2);
}

test.describe('sheets stay usable on a short viewport', () => {
  test('Create Vendor: submit is reachable at 700px', async ({ page }) => {
    const orgId = await signInWithOrg(page, 'Sheet Scroll');
    await page.goto(`/en/${orgId}/vendors`);

    await page.getByText('Add vendor', { exact: true }).click();
    const heading = page.getByRole('heading', { name: 'Create Vendor' });
    await expect(heading).toBeVisible();

    await expectSubmitReachable(
      page,
      page.getByRole('button', { name: 'Create Vendor', exact: true }),
      heading,
    );
  });

  test('Report Incident: submit is reachable at 700px', async ({ page }) => {
    const orgId = await signInWithOrg(page, 'Sheet Scroll');
    await page.goto(`/en/${orgId}/incidents`);

    await page.getByRole('button', { name: 'Report Incident' }).first().click();
    const heading = page.getByRole('heading', { name: 'Report Incident' });
    await expect(heading).toBeVisible();

    // Trigger and submit share a label, so take the one inside the sheet.
    await expectSubmitReachable(
      page,
      page.getByRole('dialog').getByRole('button', { name: 'Report Incident' }),
      heading,
    );
  });

  test('Create Evidence: submit is reachable at 700px', async ({ page }) => {
    const orgId = await signInWithOrg(page, 'Sheet Scroll');
    await page.goto(`/en/${orgId}/tasks`);

    await page.getByRole('button', { name: 'Create Evidence' }).first().click();
    const heading = page.getByRole('heading', { name: 'Create New Evidence' });
    await expect(heading).toBeVisible();

    await expectSubmitReachable(
      page,
      page.getByRole('dialog').getByRole('button', { name: 'Create Evidence' }),
      heading,
    );
  });

  test('New control test: submit is reachable at 700px', async ({ page }) => {
    const orgId = await signInWithOrg(page, 'Sheet Scroll');
    const controlId = await seedControl(orgId, 'Operating effectiveness');

    await page.goto(`/en/${orgId}/controls/${controlId}`);
    await page.getByRole('tab', { name: 'Tests' }).click();
    await page.getByRole('button', { name: 'New test' }).click();

    const heading = page.getByRole('heading', { name: 'New control test' });
    await expect(heading).toBeVisible();

    // This sheet does not use SheetBody — its content is a plain div, so
    // it is the one most likely to clip.
    await expectSubmitReachable(page, page.getByRole('button', { name: 'Create test' }), heading);
  });

  test('Link Evidence: submit is reachable at 700px', async ({ page }) => {
    const orgId = await signInWithOrg(page, 'Sheet Scroll');
    const controlId = await seedControl(orgId, 'Evidence linking');

    await page.goto(`/en/${orgId}/controls/${controlId}`);
    await page.getByRole('tab', { name: 'Submissions' }).click();
    await page.getByRole('button', { name: 'Link Evidence' }).click();

    const heading = page.getByRole('heading', { name: 'Link Evidence to Control' });
    await expect(heading).toBeVisible();

    // Also a plain div rather than SheetBody.
    await expectSubmitReachable(
      page,
      page.getByRole('dialog').getByRole('button', { name: 'Link Evidence' }),
      heading,
    );
  });
});
