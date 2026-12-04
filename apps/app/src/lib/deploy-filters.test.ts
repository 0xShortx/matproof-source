import { describe, expect, it } from 'vitest';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

/**
 * Guards the deploy workflow's path filters against silent under-deployment.
 *
 * `.github/workflows/deploy.yml` decides which services to redeploy by matching
 * changed paths. Before 2026-08-27 a single `shared: packages/**` filter fanned
 * every package change out to all four services, so a one-line CI fix triggered
 * a full production deploy.
 *
 * Splitting that filter fixed the over-deploy and introduced the opposite risk:
 * a package matched by *no* filter deploys *nothing*, and the change reaches
 * main looking shipped. That failure is silent, which is why it is a test.
 *
 * Adding a package? Put it in a filter group in deploy.yml, or add it to
 * NOT_DEPLOYED below with a reason.
 */

const REPO_ROOT = join(import.meta.dirname, '../../../..');
const WORKFLOW = join(REPO_ROOT, '.github/workflows/deploy.yml');
const PACKAGES = join(REPO_ROOT, 'packages');

/** Packages that intentionally trigger no Kamal deploy. */
const NOT_DEPLOYED: Record<string, string> = {
  docs: 'Mintlify content. Published to docs.matproof.com, not shipped in an image.',
};

describe('deploy workflow path filters', () => {
  const workflow = readFileSync(WORKFLOW, 'utf8');
  const onDisk = readdirSync(PACKAGES, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name);

  const covered = new Set(
    [...workflow.matchAll(/packages\/([a-z0-9-]+)\/\*\*/g)].map((match) => match[1]!),
  );

  it('finds the workflow and the packages directory', () => {
    expect(workflow).toContain('Detect changed apps');
    expect(onDisk.length).toBeGreaterThan(5);
  });

  it('covers every package with a filter, or an explicit exemption', () => {
    const uncovered = onDisk.filter((name) => !covered.has(name) && !(name in NOT_DEPLOYED));
    expect(
      uncovered,
      `packages/${uncovered.join(', packages/')} match no filter in deploy.yml, ` +
        'so changing them would deploy nothing. Add them to a filter group, or ' +
        'to NOT_DEPLOYED with a reason.',
    ).toEqual([]);
  });

  it('does not exempt a package that no longer exists', () => {
    const stale = Object.keys(NOT_DEPLOYED).filter((name) => !onDisk.includes(name));
    expect(stale, 'NOT_DEPLOYED lists packages that are gone').toEqual([]);
  });

  it('never reintroduces the blanket packages/** filter', () => {
    // This one line is what caused a workflow-only change to redeploy all four
    // services. If it comes back, the split above is decorative.
    expect(workflow).not.toMatch(/^\s*- 'packages\/\*\*'\s*$/m);
  });

  it('keeps the workflow file itself out of the deploy triggers', () => {
    // Editing the recipe is not changing the meal.
    expect(workflow).not.toMatch(/^\s*- '\.github\/workflows\/deploy\.yml'\s*$/m);
  });
});
