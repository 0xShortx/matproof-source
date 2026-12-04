/**
 * Scaleway API client.
 *
 * Thin fetch wrapper over the Scaleway REST API. Handles:
 *   - X-Auth-Token auth header
 *   - Rate-limit backoff (15 req/s token bucket, exponential retry on 429)
 *   - Pagination via `page` / `page_size` query params
 *   - Typed error responses
 *
 * Used by:
 *   - The manifest's connection test (list projects)
 *   - `ScalewaySecurityService` in apps/api for compliance scans
 *
 * Not exported to checks directly — check authors import helpers from this module.
 *
 * @example
 *   const client = new ScalewayClient({ secretKey, organizationId });
 *   const projects = await client.listProjects();
 */

import type { ScalewayProject, ScalewayProjectsList } from '../types';

export interface ScalewayClientCredentials {
  /** Scaleway API access key ID (format: SCW[A-Z0-9]{17}) */
  accessKeyId?: string;
  /** Scaleway API secret key (UUID) — used as X-Auth-Token */
  secretKey: string;
  /** Scaleway organization UUID */
  organizationId: string;
}

export interface ScalewayClientOptions {
  /** Override the base URL (defaults to https://api.scaleway.com) */
  baseUrl?: string;
  /** Max requests per second (default: 15) */
  rateLimit?: number;
  /** Max retries on 429 (default: 3) */
  maxRetries?: number;
  /** Optional logger (defaults to no-op) */
  log?: (message: string, data?: Record<string, unknown>) => void;
}

const DEFAULT_BASE_URL = 'https://api.scaleway.com';
const DEFAULT_RATE_LIMIT = 15;
const DEFAULT_MAX_RETRIES = 3;

export class ScalewayApiError extends Error {
  constructor(
    message: string,
    public readonly status: number,
    public readonly response: unknown,
  ) {
    super(message);
    this.name = 'ScalewayApiError';
  }
}

/**
 * Simple in-memory token-bucket rate limiter.
 * One instance per client — scoped to a single connection's API key.
 */
class TokenBucket {
  private tokens: number;
  private lastRefillMs: number;

  constructor(
    private readonly capacity: number,
    private readonly refillPerSec: number,
  ) {
    this.tokens = capacity;
    this.lastRefillMs = Date.now();
  }

  async take(): Promise<void> {
    this.refill();
    if (this.tokens >= 1) {
      this.tokens -= 1;
      return;
    }
    const waitMs = Math.ceil((1 / this.refillPerSec) * 1000);
    await new Promise((r) => setTimeout(r, waitMs));
    return this.take();
  }

  private refill(): void {
    const now = Date.now();
    const elapsedSec = (now - this.lastRefillMs) / 1000;
    const add = elapsedSec * this.refillPerSec;
    if (add >= 1) {
      this.tokens = Math.min(this.capacity, this.tokens + add);
      this.lastRefillMs = now;
    }
  }
}

export class ScalewayClient {
  private readonly baseUrl: string;
  private readonly maxRetries: number;
  private readonly bucket: TokenBucket;
  private readonly log: (message: string, data?: Record<string, unknown>) => void;
  /** Credentials the client was constructed with. Exposed read-only so S3-compat
   * scanners can pass them to @aws-sdk/client-s3. Treat as sensitive. */
  public readonly credentials: ScalewayClientCredentials;

  constructor(
    credentials: ScalewayClientCredentials,
    options: ScalewayClientOptions = {},
  ) {
    this.credentials = credentials;
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.maxRetries = options.maxRetries ?? DEFAULT_MAX_RETRIES;
    const rateLimit = options.rateLimit ?? DEFAULT_RATE_LIMIT;
    this.bucket = new TokenBucket(rateLimit, rateLimit);
    this.log = options.log ?? (() => {});
  }

  /**
   * Make an authenticated GET request. Paginated endpoints should use listAll().
   */
  async get<T = unknown>(
    path: string,
    params?: Record<string, string | number | undefined>,
  ): Promise<T> {
    return this.request<T>('GET', path, params);
  }

  /**
   * Fetch every page of a paginated list endpoint.
   * Scaleway's convention: `?page=N&page_size=100` with `total_count` in the response.
   *
   * @param path API path (e.g., '/iam/v1alpha1/users')
   * @param params Additional query params (organization_id, project_id, filters...)
   * @param dataKey The response field holding the array (e.g., 'users', 'projects')
   * @param pageSize Max 100 on most endpoints (default: 100)
   */
  async listAll<T = unknown>(
    path: string,
    params: Record<string, string | number | undefined>,
    dataKey: string,
    pageSize = 100,
  ): Promise<T[]> {
    const results: T[] = [];
    let page = 1;

    while (true) {
      const response = await this.get<Record<string, unknown>>(path, {
        ...params,
        page,
        page_size: pageSize,
      });

      const items = response[dataKey];
      if (!Array.isArray(items) || items.length === 0) break;
      results.push(...(items as T[]));

      const total = typeof response.total_count === 'number' ? response.total_count : undefined;
      if (total !== undefined && results.length >= total) break;
      if (items.length < pageSize) break;
      page += 1;
    }

    return results;
  }

  /**
   * List all projects in the organization. Used as the connection-test call.
   */
  async listProjects(): Promise<ScalewayProject[]> {
    const response = await this.get<ScalewayProjectsList>('/account/v3/projects', {
      organization_id: this.credentials.organizationId,
    });
    return response.projects ?? [];
  }

  /**
   * Internal: single authenticated request with rate-limiting and retry-on-429.
   */
  private async request<T>(
    method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE',
    path: string,
    params?: Record<string, string | number | undefined>,
    attempt = 0,
  ): Promise<T> {
    await this.bucket.take();

    const url = new URL(this.baseUrl + path);
    if (params) {
      for (const [k, v] of Object.entries(params)) {
        if (v !== undefined) url.searchParams.set(k, String(v));
      }
    }

    const response = await fetch(url.toString(), {
      method,
      headers: {
        'X-Auth-Token': this.credentials.secretKey,
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
    });

    if (response.status === 429 && attempt < this.maxRetries) {
      const backoffMs = 2 ** attempt * 500 + Math.floor(Math.random() * 250);
      this.log(`Rate limited by Scaleway; retrying in ${backoffMs}ms`, {
        attempt: attempt + 1,
        maxRetries: this.maxRetries,
      });
      await new Promise((r) => setTimeout(r, backoffMs));
      return this.request<T>(method, path, params, attempt + 1);
    }

    if (!response.ok) {
      let body: unknown;
      try {
        body = await response.json();
      } catch {
        body = await response.text();
      }
      throw new ScalewayApiError(
        `Scaleway API ${method} ${path} failed with ${response.status}`,
        response.status,
        body,
      );
    }

    return (await response.json()) as T;
  }
}

/**
 * Quickly validate a credential set by listing projects.
 * Returns the project list on success; throws on failure.
 *
 * Use this as the connection test when the user saves credentials.
 */
export async function validateScalewayCredentials(
  credentials: ScalewayClientCredentials,
  options?: ScalewayClientOptions,
): Promise<ScalewayProject[]> {
  const client = new ScalewayClient(credentials, options);
  return client.listProjects();
}
