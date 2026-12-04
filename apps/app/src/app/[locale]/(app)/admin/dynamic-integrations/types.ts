/**
 * Shapes returned by /v1/admin/dynamic-integrations.
 *
 * Kept local to the admin UI: these are the authoring views of the
 * DynamicIntegration and DynamicCheck rows, not the customer-facing manifest.
 */

export interface DynamicCheck {
  id: string;
  checkSlug: string;
  name: string;
  description: string;
  taskMapping: string | null;
  defaultSeverity: string;
  service: string | null;
  definition: unknown;
  variables: unknown;
  isEnabled: boolean;
  sortOrder: number;
  updatedAt: string;
}

/**
 * What GET /v1/admin/dynamic-integrations returns for each row.
 *
 * Deliberately NOT the same shape as the detail endpoint: the list projects a
 * `checksCount` and omits `checks` entirely. Treating the two as one type is how
 * the list page came to call `integration.checks.length` and crash on the first
 * row it ever rendered.
 */
export interface DynamicIntegrationSummary {
  id: string;
  slug: string;
  name: string;
  description: string;
  category: string;
  isActive: boolean;
  isVerified?: boolean;
  checksCount: number;
  createdAt: string;
  updatedAt: string;
}

/** What GET /v1/admin/dynamic-integrations/:id returns: the full row with checks. */
export interface DynamicIntegration {
  id: string;
  slug: string;
  name: string;
  description: string;
  category: string;
  logoUrl: string;
  docsUrl: string | null;
  baseUrl: string | null;
  defaultHeaders: unknown;
  authConfig: unknown;
  capabilities: string[];
  supportsMultipleConnections: boolean;
  syncDefinition: unknown;
  deviceSyncDefinition: unknown;
  services: unknown;
  isActive: boolean;
  isVerified: boolean;
  verifiedAt: string | null;
  verifiedBy: string | null;
  createdAt: string;
  updatedAt: string;
  checks: DynamicCheck[];
}

export interface CheckVersion {
  id: string;
  definition: unknown;
  variables: unknown;
  source: string;
  note: string | null;
  createdAt: string;
}

export interface ValidationResult {
  valid: boolean;
  errors?: string[];
}

export const CATEGORIES = [
  'Cloud',
  'Identity & Access',
  'HR & People',
  'Development',
  'Communication',
  'Monitoring',
  'Infrastructure',
  'Security',
  'Productivity',
] as const;

export const SEVERITIES = ['info', 'low', 'medium', 'high', 'critical'] as const;

export const CAPABILITIES = ['checks', 'sync', 'device_sync', 'webhook'] as const;

/** Pretty-print JSON for a textarea, tolerating a value that is already a string. */
export function toJsonText(value: unknown, fallback = '{}'): string {
  if (value === null || value === undefined) return fallback;
  if (typeof value === 'string') return value;
  return JSON.stringify(value, null, 2);
}
