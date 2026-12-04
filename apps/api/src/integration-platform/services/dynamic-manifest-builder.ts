import {
  interpretDeclarativeCheck,
  type AuthStrategy,
  type CheckVariable,
  type FindingSeverity,
  type IntegrationCapability,
  type IntegrationCategory,
  type IntegrationManifest,
  type IntegrationService,
} from '@matproof/integration-platform';
import type { DynamicCheck } from '@prisma/client';
import type { DynamicIntegrationWithChecks } from '../repositories/dynamic-integration.repository';
import { buildBasicAuthCredentialFields } from './basic-auth-credential-fields';

/**
 * logo.dev refuses to serve without a publishable token, so a bare
 * https://img.logo.dev/<domain> renders as a broken image. Code manifests go
 * through getLogoDev(), which appends it; authored JSON has no such helper, so
 * normalise here. Any definition — hand-written or model-generated — gets a
 * working logo without the author having to know this.
 */
const LOGO_DEV_TOKEN =
  process.env.NEXT_PUBLIC_LOGO_DEV_TOKEN || 'pk_AZatYxV5QDSfWpRDaBxzRQ';

export function normaliseLogoUrl(logoUrl: string): string {
  if (!logoUrl.includes('img.logo.dev')) return logoUrl;
  try {
    const url = new URL(logoUrl);
    if (url.searchParams.has('token')) return logoUrl;
    url.searchParams.set('token', LOGO_DEV_TOKEN);
    return url.toString();
  } catch {
    return logoUrl;
  }
}

/**
 * Turn DynamicIntegration rows into registry manifests.
 *
 * This lives outside DynamicManifestLoaderService because two runtimes need it:
 * the NestJS API, where the loader service owns the lifecycle, and the
 * Trigger.dev runtime, which has no NestJS container and would otherwise see an
 * empty registry for every dynamic integration.
 */

/** Convert one DynamicCheck row into a runnable check via the DSL interpreter. */
export function convertDynamicCheck(check: DynamicCheck) {
  const definition = check.definition as Record<string, unknown>;
  const variables = check.variables as unknown as CheckVariable[] | undefined;

  return interpretDeclarativeCheck({
    id: check.checkSlug,
    name: check.name,
    description: check.description,
    definition: definition as Parameters<
      typeof interpretDeclarativeCheck
    >[0]['definition'],
    taskMapping: check.taskMapping ?? undefined,
    defaultSeverity: (check.defaultSeverity as FindingSeverity) ?? 'medium',
    variables: variables && variables.length > 0 ? variables : undefined,
    service: check.service ?? undefined,
  });
}

/** Convert one DynamicIntegration row (with its checks) into a manifest. */
export function convertDynamicIntegration(
  integration: DynamicIntegrationWithChecks,
): IntegrationManifest {
  const authConfig = integration.authConfig as Record<string, unknown>;
  const auth: AuthStrategy = {
    type: authConfig.type as AuthStrategy['type'],
    config: authConfig.config as AuthStrategy['config'],
  } as AuthStrategy;

  const checks = integration.checks.map((check) => convertDynamicCheck(check));

  // Manifest-level variables come from syncDefinition when present. They appear
  // in the customer configuration UI (ManageIntegrationDialog).
  const syncDef = integration.syncDefinition as Record<string, unknown> | null;
  const syncVariables = syncDef?.variables as CheckVariable[] | undefined;

  // Basic-auth integrations declare their credential field names (e.g. Fivetran
  // maps Basic auth to api_key/api_secret) but ship no credentialFields. Synthesize
  // them so the connect form labels the inputs correctly and — critically — stores
  // the values under the same keys the runtime reads to build the Basic header.
  const credentialFields =
    auth.type === 'basic' ? buildBasicAuthCredentialFields(auth.config) : undefined;

  // Setup instructions are authored next to the auth config, because that is
  // what they describe. `ConnectIntegrationDialog` reads them off the top level
  // of the manifest, so lift them here.
  //
  // Until this existed the dialog's instructions block never rendered for any
  // integration at all: no code manifest set the top-level field, and every
  // authored definition put the text in `authConfig.config`. Customers were
  // shown a box labelled "API Key" with no way to know which token to create.
  const authConfigRecord = (authConfig.config ?? {}) as Record<string, unknown>;
  const setupInstructions =
    typeof authConfigRecord.setupInstructions === 'string'
      ? authConfigRecord.setupInstructions
      : undefined;

  return {
    id: integration.slug,
    name: integration.name,
    description: integration.description,
    category: integration.category as IntegrationCategory,
    logoUrl: normaliseLogoUrl(integration.logoUrl),
    docsUrl: integration.docsUrl ?? undefined,
    auth,
    baseUrl: integration.baseUrl ?? undefined,
    defaultHeaders: (integration.defaultHeaders as Record<string, string>) ?? undefined,
    credentialFields,
    setupInstructions,
    capabilities: (integration.capabilities as unknown as IntegrationCapability[]) ?? [
      'checks',
    ],
    supportsMultipleConnections: integration.supportsMultipleConnections,
    variables: syncVariables && syncVariables.length > 0 ? syncVariables : undefined,
    services: (integration.services as IntegrationService[] | null) ?? undefined,
    checks,
    isActive: integration.isActive,
    verified: integration.isVerified === true,
  };
}

/**
 * Convert many rows, skipping any row that fails to convert.
 * One malformed row must never hide every other dynamic integration.
 */
export function convertDynamicIntegrations(
  integrations: DynamicIntegrationWithChecks[],
  onError?: (slug: string, error: unknown) => void,
): IntegrationManifest[] {
  const manifests: IntegrationManifest[] = [];

  for (const integration of integrations) {
    try {
      manifests.push(convertDynamicIntegration(integration));
    } catch (error) {
      onError?.(integration.slug, error);
    }
  }

  return manifests;
}
