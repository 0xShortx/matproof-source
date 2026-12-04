/**
 * Microsoft 365 Checks
 * Export all checks for use in the manifest
 */

export { deviceComplianceCheck } from './device-compliance';
export {
  adminMfaCheck,
  guestAccessCheck,
  legacyAuthBlockedCheck,
  mfaAllUsersCheck,
} from './secure-score-identity';
