/**
 * Direct Browserbase context calls that the SDK does not cover.
 *
 * A plain function rather than a service method so both BrowserbaseService and
 * BrowserAuthProfileService can use it without one injecting the other — the
 * profile service owns a connection's lifecycle, and revoking is part of that.
 */

/**
 * Deletes a Browserbase context.
 *
 * This is what actually revokes a vendor connection. The cookie jar IS the
 * credential — Phase 1 stores no password — so deleting only the database row
 * leaves the customer's authenticated session at that vendor live and usable
 * while the UI reports it as disconnected. For a compliance product that is the
 * wrong way to be wrong.
 *
 * Uses REST because the SDK exposes only create/retrieve/update. Verified on
 * 2026-07-30 that the endpoint really removes it rather than no-opping:
 * retrieve 200 -> DELETE 204 -> retrieve 404.
 */
export async function deleteBrowserbaseContext(
  contextId: string,
): Promise<void> {
  const apiKey = process.env.BROWSERBASE_API_KEY;
  if (!apiKey) {
    throw new Error('BROWSERBASE_API_KEY is not configured');
  }

  const response = await fetch(
    `https://api.browserbase.com/v1/contexts/${encodeURIComponent(contextId)}`,
    { method: 'DELETE', headers: { 'X-BB-API-Key': apiKey } },
  );

  // 404 is success for our purposes: the desired end state is "gone".
  if (!response.ok && response.status !== 404) {
    throw new Error(
      `Failed to delete Browserbase context ${contextId}: ${response.status}`,
    );
  }
}
