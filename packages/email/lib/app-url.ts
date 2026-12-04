/**
 * Canonical base URL of the customer-facing app.
 *
 * Every transactional email link MUST go through this. Each call site used to
 * sniff the environment itself and substring-match `NEXT_PUBLIC_BETTER_AUTH_URL`
 * against two hardcoded hosts, falling back to `localhost:3000` on any miss.
 * `NEXT_PUBLIC_*` is a Next.js build-time convention and is absent in the NestJS
 * API container, so that fallback mailed `https://localhost:3000/invite/...` to
 * real customers. It also broke on staging, whose host matches neither branch.
 *
 * Resolution order is widest-to-narrowest: `APP_URL` is the only var set in every
 * runtime (app, api, portal) with an explicit intent to name the app's public
 * origin; the Better Auth vars are accepted as fallbacks because they already
 * carry the right value in existing deploys.
 */
function resolveRawAppUrl(): string | undefined {
  return (
    process.env.APP_URL ||
    process.env.NEXT_PUBLIC_APP_URL ||
    process.env.NEXT_PUBLIC_BETTER_AUTH_URL ||
    process.env.BETTER_AUTH_URL ||
    undefined
  );
}

export function getAppBaseUrl(): string {
  const raw = resolveRawAppUrl();

  if (raw) {
    // Tolerate a bare host ("app.matproof.com") and normalise away trailing
    // slashes, paths, and any accidental double scheme.
    const withScheme = /^https?:\/\//.test(raw) ? raw : `https://${raw}`;
    return new URL(withScheme).origin;
  }

  if (process.env.NODE_ENV === 'development' || process.env.NODE_ENV === 'test') {
    return 'http://localhost:3000';
  }

  throw new Error(
    'getAppBaseUrl: APP_URL / BETTER_AUTH_URL is not set. Refusing to emit a ' +
      'localhost link into a production email.',
  );
}

/**
 * Absolute link to an invitation acceptance page. `id` is an Invitation row id.
 */
export function buildInviteLink(id: string): string {
  return `${getAppBaseUrl()}/invite/${id}`;
}
