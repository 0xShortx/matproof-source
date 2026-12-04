// ============================================================================
// Integration Platform - Main Exports
// ============================================================================

// Types
export type {
  // Auth types
  ApiKeyConfig,
  AuthStrategy,
  AuthStrategyType,
  BasicAuthConfig,
  // Check types
  CheckContext,
  CheckEvidence,
  CheckFindingResult,
  CheckPassingResult,
  CheckVariable,
  CheckVariableType,
  CheckVariableValues,
  // Connection & Run types
  ConnectionStatus,
  // Credential types
  CredentialField,
  CustomAuthConfig,
  // Finding types
  FindingSeverity,
  FindingStatus,
  // Capability types
  IntegrationCapability,
  // Category type
  IntegrationCategory,
  IntegrationCheck,
  // Handler types
  IntegrationCredentials,
  IntegrationFinding,
  IntegrationHandler,
  // Manifest type
  IntegrationManifest,
  // Registry type
  IntegrationRegistry,
  // Service grouping for a provider's checks
  IntegrationService,
  JwtConfig,
  OAuthConfig,
  RunJobType,
  RunStatus,
  VariableFetchContext,
  // Webhook types
  WebhookConfig,
} from './types';

// Zod schemas for validation
export {
  ApiKeyConfigSchema,
  BasicAuthConfigSchema,
  CredentialFieldSchema,
  CustomAuthConfigSchema,
  JwtConfigSchema,
  OAuthConfigSchema,
  WebhookConfigSchema,
} from './types';

// Registry
export {
  getActiveManifests,
  getAllManifests,
  getByCategory,
  getCategoriesWithCounts,
  getHandler,
  getIntegrationIds,
  getManifest,
  getOAuthConfig,
  findingsRequireReview,
  isCodeManifest,
  registry,
  requiresOAuth,
} from './registry';

// Runtime (check execution)
export {
  createCheckContext,
  getAvailableChecks,
  runAllChecks,
  runCheck,
  type CheckContextOptions,
  type CheckResult,
  type CheckRunResult,
  type RunAllChecksResult,
  type RunCheckOptions,
} from './runtime';

// Task mappings (for type-safe task mapping in checks)
export {
  TASK_TEMPLATES,
  TASK_TEMPLATE_IDS,
  TASK_TEMPLATE_INFO,
  type TaskTemplateId,
} from './task-mappings';

// Individual manifests (for direct import if needed)
export { manifest as githubManifest } from './manifests/github';
export { scalewayManifest } from './manifests/scaleway';
export {
  opaRegoManifest,
  opaRegoHandler,
  type ConftestFailure,
  type ConftestFailureMetadata,
  type ConftestFileResult,
  type ConftestPayload,
} from './manifests/opa-rego';

// Scaleway client helper (shared between the manifest and apps/api cloud-security provider)
export {
  ScalewayClient,
  ScalewayApiError,
  validateScalewayCredentials,
  type ScalewayClientCredentials,
  type ScalewayClientOptions,
} from './manifests/scaleway/helpers';
export {
  SCALEWAY_REGIONS,
  SCALEWAY_ZONES_BY_REGION,
  type ScalewayRegion,
  type ScalewayZone,
  type ScalewayProject,
} from './manifests/scaleway/types';

// Declarative check DSL (ported from upstream, see plan-integrations-expansion-2026-08-10.md)
export {
  interpretDeclarativeCheck,
  interpretDeclarativeSync,
  interpretDeclarativeDeviceSync,
  evaluateCondition,
  evaluateOperator,
  resolvePath,
  interpolate,
  interpolateTemplate,
  validateIntegrationDefinition,
  CheckDefinitionSchema,
  SyncEmployeeSchema,
  SyncDeviceSchema,
  SyncDefinitionSchema,
  DynamicIntegrationDefinitionSchema,
  ConditionSchema,
  DSLStepSchema,
  CodeStepSchema,
} from './dsl';

export type {
  DSLStep,
  CodeStep,
  CheckDefinition,
  SyncEmployee,
  SyncDevice,
  SyncDefinition,
  Condition,
  DynamicIntegrationDefinition,
  ValidationResult,
  PaginationConfig,
} from './dsl';

// Directory sync email include/exclude terms (Google Workspace, JumpCloud, checks)
export { matchesSyncFilterTerms, parseSyncFilterTerms } from './sync-filter/email-exclusion-terms';

// Authoring pipeline: brief -> validated definition -> fixture gate
export {
  AuthoringError,
  authorDefinition,
  buildDslGuide,
  buildPrompt,
  conditionOperators,
  extractJson,
  formatValidationErrors,
  paginationStrategies,
  runCheckAgainstFixture,
  runFixtures,
  stepTypes,
  type AuthorResult,
  type CheckFixture,
  type CheckOutcome,
  type FixtureReport,
  type FixtureRoute,
  type GenerateFn,
  type VendorBrief,
} from './authoring';

// Public catalog generation
export {
  buildCatalog,
  renderCatalogReadme,
  type Catalog,
  type CatalogCheck,
  type CatalogEntry,
  type CatalogIndex,
  type CatalogStatus,
} from './catalog/build-catalog';

// API Response types (for frontend and API type sharing)
export type {
  CheckRunFindingResponse,
  CheckRunHistoryItemResponse,
  CheckRunPassingResponse,
  ConnectionListItemResponse,
  ConnectionStatusValue,
  CreateConnectionResponse,
  IntegrationConnectionResponse,
  IntegrationProviderResponse,
  OAuthAvailabilityResponse,
  OAuthStartResponse,
  TaskIntegrationCheckResponse,
  TestConnectionResponse,
  VariableOptionResponse,
} from './api-types';
