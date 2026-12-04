/**
 * Scaleway Helpers
 *
 * Shared utilities for Scaleway checks and the connection test.
 *
 * ```ts
 * import { ScalewayClient, validateScalewayCredentials } from '../helpers';
 * ```
 */

export {
  ScalewayClient,
  ScalewayApiError,
  validateScalewayCredentials,
  type ScalewayClientCredentials,
  type ScalewayClientOptions,
} from './scaleway-client';
