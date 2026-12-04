/**
 * RBAC permission definitions for Matproof.
 *
 * Re-exports from @matproof/auth package (single source of truth).
 * Also exports VALID_RESOURCES for permission validation in the API.
 */

export {
  ROLE_HIERARCHY,
  RESTRICTED_ROLES,
  PRIVILEGED_ROLES,
  BUILT_IN_ROLE_PERMISSIONS,
  type RoleName,
} from '@matproof/auth';

/**
 * Valid resources and their allowed actions.
 * Single source of truth for permission validation.
 */
export const VALID_RESOURCES: Record<string, readonly string[]> = {
  organization: ['read', 'update', 'delete'],
  member: ['create', 'read', 'update', 'delete'],
  invitation: ['create', 'read', 'delete'],
  team: ['create', 'read', 'update', 'delete'],
  ac: ['create', 'read', 'update', 'delete'],
  control: ['create', 'read', 'update', 'delete'],
  evidence: ['create', 'read', 'update', 'delete'],
  policy: ['create', 'read', 'update', 'delete'],
  risk: ['create', 'read', 'update', 'delete'],
  vendor: ['create', 'read', 'update', 'delete'],
  task: ['create', 'read', 'update', 'delete'],
  framework: ['create', 'read', 'update', 'delete'],
  audit: ['create', 'read', 'update'],
  finding: ['create', 'read', 'update', 'delete'],
  questionnaire: ['create', 'read', 'update', 'delete'],
  integration: ['create', 'read', 'update', 'delete'],
  apiKey: ['create', 'read', 'delete'],
  app: ['read'],
  trust: ['read', 'update'],
  pentest: ['create', 'read', 'delete'],
  'cloud-security': ['create', 'read', 'update', 'delete'],
  // Built-in roles have always granted `signature`, but it was missing here —
  // so `POST /roles` rejected any CUSTOM role that tried to grant it with
  // "Invalid resource: signature". Less severe than the cloud-security orphan
  // (built-in roles still worked) but the same omission.
  signature: ['create', 'read'],
  training: ['read', 'update'],
  compliance: ['required'],
} as const;
