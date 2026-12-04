import { expect, type Page } from '@playwright/test';
import { grantTrial } from './db';

/**
 * Sign in as a fresh user with a fresh organization, and open the three
 * gates that would otherwise redirect every route away.
 *
 * The POST is retried. A dev server under parallel load drops
 * connections, and a bare ECONNRESET here fails a test that has nothing
 * to do with the connection — the same reason e2e/utils/auth-helpers.ts
 * retries.
 */
export async function signInWithOrg(
  page: Page,
  name: string,
  options: { completeOnboarding?: boolean; email?: string } = {},
): Promise<string> {
  // Unique per call: the endpoint looks the user up by email, and a
  // shared address would make parallel tests fight over one org.
  const email =
    options.email ?? `e2e-${Date.now()}-${Math.random().toString(36).slice(2, 8)}@example.com`;

  let lastError: unknown;
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const response = await page.context().request.post('/api/auth/test-login', {
        data: { email, name },
        timeout: 30_000,
      });
      expect(response.ok(), await response.text()).toBeTruthy();

      const { organizationId } = (await response.json()) as {
        organizationId: string | null;
      };
      expect(organizationId).toBeTruthy();

      await grantTrial(organizationId!, options);
      return organizationId!;
    } catch (error) {
      lastError = error;
      const message = error instanceof Error ? error.message : String(error);
      if (!/ECONNRESET|ECONNREFUSED|socket hang up/.test(message)) throw error;
      await page.waitForTimeout(1_000 * (attempt + 1));
    }
  }
  throw lastError;
}
