declare const __PORTAL_URL__: string;
declare const __API_URL__: string;
declare const __AGENT_VERSION__: string;

/** Default portal base URL - injected at build time via electron-vite define */
export const DEFAULT_PORTAL_URL =
  typeof __PORTAL_URL__ !== 'undefined' ? __PORTAL_URL__ : 'https://app.matproof.com';

/** Default API base URL - injected at build time via electron-vite define */
export const DEFAULT_API_URL =
  typeof __API_URL__ !== 'undefined' ? __API_URL__ : 'https://api.matproof.com';

/** How often to run compliance checks (in milliseconds) */
export const CHECK_INTERVAL_MS = 60 * 60 * 1000; // 1 hour

/**
 * How often to refresh the installed-apps inventory. Separate (longer)
 * cadence than CHECK_INTERVAL_MS because `system_profiler
 * SPApplicationsDataType -json` takes 15–45s to run, which would make
 * the agent feel sluggish if run every check cycle.
 */
export const INVENTORY_INTERVAL_MS = 6 * 60 * 60 * 1000; // 6 hours

/** Agent version reported to the server */
export const AGENT_VERSION =
  typeof __AGENT_VERSION__ !== 'undefined' ? __AGENT_VERSION__ : '1.0.0';

/** API route paths on the NestJS API */
export const API_ROUTES = {
  REGISTER: '/v1/device-agent/register',
  CHECK_IN: '/v1/device-agent/check-in',
  STATUS: '/v1/device-agent/status',
  MY_ORGANIZATIONS: '/v1/device-agent/my-organizations',
  EXCHANGE_CODE: '/v1/device-agent/exchange-code',
} as const;

/** electron-store encryption key identifier */
export const STORE_ENCRYPTION_KEY = 'comp-device-agent-store';
