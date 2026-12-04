/**
 * Connection-string handling shared by the standalone seed scripts.
 *
 * These scripts run from a laptop against a real database, so they build their
 * own PrismaClient rather than importing the app's. That left six copies of the
 * same six lines, and the copies disagreed: three of them stripped `sslmode`
 * with a regex that corrupts every Neon URL.
 */

/**
 * Remove the `sslmode` query parameter, which conflicts with an explicit `ssl`
 * option passed to pg.
 *
 * Parsed rather than regex-stripped. The regex version,
 * `.replace(/[?&]sslmode=[^&]+/, '')`, turns Neon's
 * `…/neondb?sslmode=require&channel_binding=require` into
 * `…/neondb&channel_binding=require`: the `&` is swallowed into the database
 * name and Prisma fails with `P1003 DatabaseDoesNotExist`. It misfires whenever
 * `sslmode` is the first query parameter and something follows it, which is
 * exactly the shape Neon hands out.
 */
export function stripSslMode(url: string): string {
  try {
    const parsed = new URL(url);
    parsed.searchParams.delete('sslmode');
    return parsed.toString();
  } catch {
    // Not a parseable URL. Hand it back untouched and let the driver complain
    // with a better message than we could produce here.
    return url;
  }
}

/**
 * Read `DATABASE_URL` and return what `PrismaPg` needs.
 *
 * Exits the process when the variable is missing, because every caller is a
 * one-off script whose only sensible response is to stop.
 */
export function resolveSeedConnection(): {
  connectionString: string;
  ssl: { rejectUnauthorized: boolean } | undefined;
  /** Safe to log: password redacted. */
  redacted: string;
} {
  const rawUrl = process.env.DATABASE_URL;
  if (!rawUrl) {
    console.error('DATABASE_URL is required');
    process.exit(1);
  }

  const isLocalhost = /localhost|127\.0\.0\.1|::1/.test(rawUrl);
  const ssl = isLocalhost ? undefined : { rejectUnauthorized: false };

  return {
    connectionString: ssl !== undefined ? stripSslMode(rawUrl) : rawUrl,
    ssl,
    redacted: rawUrl.replace(/:[^:@/]+@/, ':***@'),
  };
}
