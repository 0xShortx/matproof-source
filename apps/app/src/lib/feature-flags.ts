/**
 * Resolves whether a gated feature is on.
 *
 * The flag comes from PostHog, but the env override has to win, because the
 * PostHog path can silently answer "off" for a reason that has nothing to do
 * with the flag: `getPostHogClient()` returns null unless both
 * NEXT_PUBLIC_POSTHOG_KEY and NEXT_PUBLIC_POSTHOG_HOST are set at *runtime*,
 * and `getFeatureFlags()` then returns `{}`.
 *
 * That is the state both staging and production were found in on 2026-07-29:
 * the keys exist as Kamal build args but never reach the server runtime, so
 * `is-web-automations-enabled` could not be true anywhere and browser
 * automations were unreachable in every environment regardless of what PostHog
 * said. The same shape means a PostHog outage would silently remove a feature
 * customers depend on.
 *
 * So: env var is the deliberate switch, PostHog stays available for gradual
 * rollout once it is actually wired into the runtime.
 */
export function isFeatureEnabled(
  flags: Record<string, string | boolean | undefined>,
  flagKey: string,
  envValue: string | undefined,
): boolean {
  if (envValue === 'true') return true;
  return flags[flagKey] === true || flags[flagKey] === 'true';
}
