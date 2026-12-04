import { db } from '@matproof/db';
import { registry } from '@matproof/integration-platform';
import { logger } from '@trigger.dev/sdk';
import { convertDynamicIntegrations } from '../../integration-platform/services/dynamic-manifest-builder';
import type { DynamicIntegrationWithChecks } from '../../integration-platform/repositories/dynamic-integration.repository';

/**
 * Load DB-backed integrations into the registry inside the Trigger.dev runtime.
 *
 * The registry singleton is seeded only with the manifests bundled in code.
 * DynamicManifestLoaderService fills in the DB-backed ones, but it is a NestJS
 * lifecycle service and NestJS never boots in the Trigger.dev process. Without
 * this call, `getManifest(slug)` returns undefined for every dynamic integration
 * and its checks silently never run.
 *
 * Upstream solves the same problem by delegating the run back to the API server
 * over an internal endpoint. That design exists because their AWS checks must
 * egress their own VPC rather than Trigger.dev's. We do not share that topology,
 * and delegating would mean rewriting the check runner, so we load the manifests
 * here instead. Same outcome, far less moving machinery.
 *
 * Safe to call on every task run: refreshDynamic replaces dynamic manifests and
 * never touches a code manifest.
 */
export async function loadDynamicManifests(): Promise<number> {
  const integrations = (await db.dynamicIntegration.findMany({
    where: { isActive: true },
    include: { checks: { where: { isEnabled: true }, orderBy: { sortOrder: 'asc' } } },
    orderBy: { name: 'asc' },
  })) as DynamicIntegrationWithChecks[];

  const manifests = convertDynamicIntegrations(integrations, (slug, error) => {
    logger.error(`Failed to convert dynamic integration "${slug}"`, {
      error: error instanceof Error ? error.message : String(error),
    });
  });

  registry.refreshDynamic(manifests);

  return manifests.length;
}

/**
 * Load dynamic manifests only when the provider is not a bundled one.
 *
 * A code manifest always wins, so there is nothing to gain from a database round
 * trip when the slug is already bundled.
 */
export async function ensureManifestAvailable(providerSlug: string): Promise<void> {
  if (registry.isCodeManifest(providerSlug)) return;

  const count = await loadDynamicManifests();
  logger.info(`Loaded ${count} dynamic integrations into the registry`, {
    provider: providerSlug,
  });
}
