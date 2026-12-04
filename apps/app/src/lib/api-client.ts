'use client';

import { env } from '@/env.mjs';
import { jwtManager } from '@/utils/jwt-manager';

interface ApiCallOptions extends Omit<RequestInit, 'headers'> {
  organizationId?: string;
  headers?: Record<string, string>;
}

export interface ApiResponse<T = unknown> {
  data?: T;
  error?: string;
  /**
   * Field-level detail from a 400. Our validation endpoints return
   * `{ message, errors: [{ path, message }] }`, and without this the caller only
   * ever sees the summary — "Invalid integration definition" with no clue which
   * field is wrong.
   */
  errors?: Array<{ path?: string; message: string }>;
  status: number;
}

/**
 * API client for calling our internal NestJS API.
 *
 * Authentication is handled via an HttpOnly JWT cookie (`matproof-jwt`)
 * that is sent automatically with every request via `credentials: 'include'`.
 * No Bearer token is attached manually -- the NestJS HybridAuthGuard reads
 * the JWT from the cookie.
 */
export class ApiClient {
  private baseUrl: string;

  constructor() {
    this.baseUrl = env.NEXT_PUBLIC_API_URL || 'http://localhost:3333';
  }

  /**
   * Make an authenticated API call.
   * The JWT HttpOnly cookie is sent automatically via credentials: 'include'.
   * On 401 errors, attempts a cookie refresh and retries once.
   */
  async call<T = unknown>(
    endpoint: string,
    options: ApiCallOptions = {},
    retryOnAuthError = true,
  ): Promise<ApiResponse<T>> {
    const { organizationId, headers: customHeaders, ...fetchOptions } = options;

    // Build headers
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      ...customHeaders,
    };

    // Add explicit organization context if provided
    if (organizationId) {
      headers['X-Organization-Id'] = organizationId;
    }

    try {
      const response = await fetch(`${this.baseUrl}${endpoint}`, {
        credentials: 'include',
        ...fetchOptions,
        headers,
      });

      // Handle 401 Unauthorized - cookie might be expired, try refreshing
      if (response.status === 401 && retryOnAuthError && typeof window !== 'undefined') {
        console.log('[ApiClient] Received 401, refreshing JWT cookie and retrying...');

        const refreshed = await jwtManager.forceRefresh();

        if (refreshed) {
          // Retry the request (cookie is now refreshed, sent automatically)
          const retryResponse = await fetch(`${this.baseUrl}${endpoint}`, {
            credentials: 'include',
            ...fetchOptions,
            headers,
          });

          let retryData = null;

          if (retryResponse.status === 204) {
            retryData = null;
          } else {
            const text = await retryResponse.text();
            if (text) {
              try {
                retryData = JSON.parse(text);
              } catch (parseError) {
                retryData = { message: text };
              }
            }
          }

          return {
            data: retryResponse.ok ? retryData : undefined,
            error: !retryResponse.ok
              ? retryData?.message || `HTTP ${retryResponse.status}: ${retryResponse.statusText}`
              : undefined,
            status: retryResponse.status,
          };
        } else {
          // Failed to refresh cookie
          console.error('[ApiClient] Failed to refresh JWT cookie after 401');
          const text = await response.text();
          let errorData = null;
          if (text) {
            try {
              errorData = JSON.parse(text);
            } catch {
              errorData = { message: text };
            }
          }
          return {
            data: undefined,
            error: errorData?.message || `HTTP ${response.status}: ${response.statusText}`,
            errors: Array.isArray(errorData?.errors) ? errorData.errors : undefined,
            status: response.status,
          };
        }
      }

      let data = null;

      if (response.status === 204) {
        data = null;
      } else {
        const text = await response.text();
        if (text) {
          try {
            data = JSON.parse(text);
          } catch (parseError) {
            data = { message: text };
          }
        }
      }

      // Demo sandbox guard on the API: show the "start your own trial" dialog.
      if (
        typeof window !== 'undefined' &&
        (data?.code === 'DEMO_BLOCKED' || data?.code === 'DEMO_AI_LIMIT')
      ) {
        window.dispatchEvent(new CustomEvent('matproof:demo-blocked', { detail: data?.message }));
      }

      return {
        data: response.ok ? data : undefined,
        error: !response.ok
          ? data?.message || `HTTP ${response.status}: ${response.statusText}`
          : undefined,
        errors: !response.ok && Array.isArray(data?.errors) ? data.errors : undefined,
        status: response.status,
      };
    } catch (error) {
      return {
        error: error instanceof Error ? error.message : 'Network error',
        status: 0,
      };
    }
  }

  /**
   * Raw request for non-JSON responses (e.g. PDF/markdown artifacts)
   */
  async raw(
    endpoint: string,
    options: ApiCallOptions = {},
    retryOnAuthError = true,
  ): Promise<Response> {
    const { organizationId, headers: customHeaders, ...fetchOptions } = options;

    const headers: Record<string, string> = {
      ...customHeaders,
    };

    if (organizationId) {
      headers['X-Organization-Id'] = organizationId;
    }

    const request = (requestHeaders: Record<string, string>) =>
      fetch(`${this.baseUrl}${endpoint}`, {
        credentials: 'include',
        ...fetchOptions,
        headers: requestHeaders,
      });

    const response = await request(headers);

    if (response.status === 401 && retryOnAuthError && typeof window !== 'undefined') {
      const refreshed = await jwtManager.forceRefresh();

      if (refreshed) {
        return request({
          ...headers,
        });
      }
    }

    return response;
  }

  /**
   * GET request
   */
  async get<T = unknown>(endpoint: string, organizationId?: string): Promise<ApiResponse<T>> {
    return this.call<T>(endpoint, { method: 'GET', organizationId });
  }

  /**
   * POST request
   */
  async post<T = unknown>(
    endpoint: string,
    body?: unknown,
    organizationId?: string,
  ): Promise<ApiResponse<T>> {
    return this.call<T>(endpoint, {
      method: 'POST',
      body: body ? JSON.stringify(body) : undefined,
      organizationId,
    });
  }

  /**
   * PUT request
   */
  async put<T = unknown>(
    endpoint: string,
    body?: unknown,
    organizationId?: string,
  ): Promise<ApiResponse<T>> {
    return this.call<T>(endpoint, {
      method: 'PUT',
      body: body ? JSON.stringify(body) : undefined,
      organizationId,
    });
  }

  /**
   * PATCH request
   */
  async patch<T = unknown>(
    endpoint: string,
    body?: unknown,
    organizationId?: string,
  ): Promise<ApiResponse<T>> {
    return this.call<T>(endpoint, {
      method: 'PATCH',
      body: body ? JSON.stringify(body) : undefined,
      organizationId,
    });
  }

  /**
   * DELETE request
   */
  async delete<T = unknown>(
    endpoint: string,
    organizationId?: string,
    body?: unknown,
  ): Promise<ApiResponse<T>> {
    return this.call<T>(endpoint, {
      method: 'DELETE',
      body: body ? JSON.stringify(body) : undefined,
      organizationId,
    });
  }
}

// Export singleton instance
export const apiClient = new ApiClient();

// Convenience functions
export const api = {
  get: <T = unknown>(endpoint: string, organizationId?: string) =>
    apiClient.get<T>(endpoint, organizationId),

  post: <T = unknown>(endpoint: string, body?: unknown, organizationId?: string) =>
    apiClient.post<T>(endpoint, body, organizationId),

  put: <T = unknown>(endpoint: string, body?: unknown, organizationId?: string) =>
    apiClient.put<T>(endpoint, body, organizationId),

  patch: <T = unknown>(endpoint: string, body?: unknown, organizationId?: string) =>
    apiClient.patch<T>(endpoint, body, organizationId),

  delete: <T = unknown>(endpoint: string, organizationId?: string, body?: unknown) =>
    apiClient.delete<T>(endpoint, organizationId, body),

  raw: (endpoint: string, options?: Omit<ApiCallOptions, 'organizationId'> & { organizationId?: string }) =>
    apiClient.raw(endpoint, options),
};
