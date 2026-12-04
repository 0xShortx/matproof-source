import cloudflare from './cloudflare.json';
import hetzner from './hetzner.json';
import jira from './jira.json';
import sentry from './sentry.json';
import tailscale from './tailscale.json';

/**
 * Authored integration definitions, kept in git.
 *
 * A dynamic integration lives in the DynamicIntegration table, not in code. These
 * files are the reviewed source for the ones we author ourselves: they get a diff,
 * a test, and a seed path into any environment. `scripts/seed-dynamic-integrations.ts`
 * pushes them through the admin API.
 *
 * Every definition ships with `isActive: false`. An integration goes active only
 * after its checks run against a real tenant. Reporting compliance from checks
 * nobody verified is worse than reporting nothing.
 */
export const AUTHORED_DEFINITIONS = [cloudflare, hetzner, sentry, tailscale, jira] as const;

export { cloudflare, hetzner, jira, sentry, tailscale };
