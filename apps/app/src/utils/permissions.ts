/**
 * Permission definitions for the Matproof app.
 * Re-exports from @matproof/auth package (single source of truth).
 */
export {
  ac,
  statement,
  owner,
  admin,
  auditor,
  employee,
  contractor,
  allRoles,
  ROLE_HIERARCHY,
  RESTRICTED_ROLES,
  PRIVILEGED_ROLES,
  BUILT_IN_ROLE_PERMISSIONS,
  type RoleName,
} from '@matproof/auth';
