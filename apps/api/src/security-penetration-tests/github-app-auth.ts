/**
 * GitHub App authentication — JWT-signs requests against an installation
 * and exchanges them for short-lived installation access tokens.
 *
 * Why a hand-rolled implementation instead of @octokit/auth-app: keeps the
 * dependency footprint smaller (Node's built-in crypto handles RS256 fine)
 * and we only need two API calls.
 *
 * Required env vars (set in apps/api Kamal secrets, sourced from
 * `op://Development/Matproof - GitHub App/...`):
 *   GITHUB_APP_ID          — numeric or Client ID (GitHub accepts either)
 *   GITHUB_APP_PRIVATE_KEY — full PEM, including BEGIN/END markers
 *   GITHUB_APP_PRIVATE_KEY_B64 — base64-encoded PEM (used by CI deploy
 *     because multi-line values are painful in env files; either var works)
 */

import { createPrivateKey, sign as cryptoSign } from 'node:crypto';

function loadPrivateKeyPem(): string | null {
  const raw = process.env.GITHUB_APP_PRIVATE_KEY;
  if (raw && raw.includes('BEGIN')) return raw;
  const b64 = process.env.GITHUB_APP_PRIVATE_KEY_B64;
  if (b64) {
    try {
      const decoded = Buffer.from(b64, 'base64').toString('utf8');
      if (decoded.includes('BEGIN')) return decoded;
    } catch {
      // fall through
    }
  }
  return null;
}

interface InstallationToken {
  token: string;
  expiresAt: Date;
  permissions: Record<string, string>;
  repositorySelection: 'all' | 'selected';
}

// In-memory cache of installation tokens, keyed by installation_id. Tokens
// live up to 1 hour; we refresh 5 minutes before expiry to avoid the edge
// where a scan starts at minute 59 and the agent's clone call gets 401'd.
const tokenCache = new Map<number, InstallationToken>();
const REFRESH_BUFFER_MS = 5 * 60 * 1000;

function base64urlEncode(input: Buffer | string): string {
  const buf = typeof input === 'string' ? Buffer.from(input) : input;
  return buf.toString('base64').replace(/=+$/, '').replace(/\+/g, '-').replace(/\//g, '_');
}

/**
 * Mint a short-lived (10 min max per GitHub) JWT that authenticates *as the
 * app itself* — used only to request installation tokens.
 */
function signAppJwt(appId: string, privateKeyPem: string): string {
  const header = { alg: 'RS256', typ: 'JWT' };
  const nowSec = Math.floor(Date.now() / 1000);
  const payload = {
    iat: nowSec - 60,            // clock skew tolerance
    exp: nowSec + 9 * 60,        // 9min — under GitHub's 10min cap
    iss: appId,
  };
  const headerEnc = base64urlEncode(JSON.stringify(header));
  const payloadEnc = base64urlEncode(JSON.stringify(payload));
  const signingInput = `${headerEnc}.${payloadEnc}`;
  const key = createPrivateKey(privateKeyPem);
  const sig = cryptoSign('RSA-SHA256', Buffer.from(signingInput), key);
  return `${signingInput}.${base64urlEncode(sig)}`;
}

/**
 * Get a cached installation token if still fresh, else mint a new one.
 * Returns null if the App env vars aren't configured (lets callers fall
 * back to OAuth/PAT cleanly).
 */
export async function getInstallationToken(
  installationId: number,
): Promise<string | null> {
  const appId = process.env.GITHUB_APP_ID;
  const privateKey = loadPrivateKeyPem();
  if (!appId || !privateKey) return null;

  const cached = tokenCache.get(installationId);
  if (cached && cached.expiresAt.getTime() - Date.now() > REFRESH_BUFFER_MS) {
    return cached.token;
  }

  const jwt = signAppJwt(appId, privateKey);
  const resp = await fetch(
    `https://api.github.com/app/installations/${installationId}/access_tokens`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${jwt}`,
        Accept: 'application/vnd.github+json',
        'X-GitHub-Api-Version': '2022-11-28',
      },
    },
  );
  if (!resp.ok) {
    const body = await resp.text().catch(() => '');
    throw new Error(`GitHub installation-token exchange failed (HTTP ${resp.status}): ${body.slice(0, 300)}`);
  }
  const json = (await resp.json()) as {
    token: string;
    expires_at: string;
    permissions: Record<string, string>;
    repository_selection: 'all' | 'selected';
  };
  const entry: InstallationToken = {
    token: json.token,
    expiresAt: new Date(json.expires_at),
    permissions: json.permissions,
    repositorySelection: json.repository_selection,
  };
  tokenCache.set(installationId, entry);
  return entry.token;
}

/**
 * List repositories accessible to a specific installation. Pages through
 * GitHub's 100-per-page response.
 */
export async function listInstallationRepos(
  installationId: number,
): Promise<Array<{ id: number; name: string; fullName: string; private: boolean; htmlUrl: string }>> {
  const token = await getInstallationToken(installationId);
  if (!token) return [];

  const repos: Array<{ id: number; name: string; fullName: string; private: boolean; htmlUrl: string }> = [];
  let page = 1;
  while (page <= 10) { // safety cap — 1000 repos max via this path
    const resp = await fetch(
      `https://api.github.com/installation/repositories?per_page=100&page=${page}`,
      {
        headers: {
          Authorization: `Bearer ${token}`,
          Accept: 'application/vnd.github+json',
          'X-GitHub-Api-Version': '2022-11-28',
        },
      },
    );
    if (!resp.ok) break;
    const body = (await resp.json()) as {
      total_count: number;
      repositories: Array<{ id: number; name: string; full_name: string; private: boolean; html_url: string }>;
    };
    for (const r of body.repositories) {
      repos.push({ id: r.id, name: r.name, fullName: r.full_name, private: r.private, htmlUrl: r.html_url });
    }
    if (body.repositories.length < 100) break;
    page += 1;
  }
  return repos;
}

/**
 * Public install URL for our GitHub App. The user lands on GitHub's
 * native install picker; once they confirm, GitHub redirects them back to
 * our callback URL with installation_id + setup_action.
 */
export function getAppInstallUrl(state?: string): string {
  const appSlug = process.env.GITHUB_APP_SLUG ?? 'matproof-sentinel';
  const base = `https://github.com/apps/${appSlug}/installations/new`;
  return state ? `${base}?state=${encodeURIComponent(state)}` : base;
}
