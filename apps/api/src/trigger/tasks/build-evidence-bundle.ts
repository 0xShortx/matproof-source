import { logger, schemaTask, tags } from '@trigger.dev/sdk';
import { z } from 'zod';

/**
 * Builds an evidence bundle too large to download in the browser and emails
 * a link to it.
 *
 * The work lives behind a job because it can take minutes: every uploaded file
 * for the organisation is fetched from storage, hashed, zipped, signed and
 * uploaded. Holding an HTTP request open for that would time out at the proxy
 * long before it finished.
 *
 * The task itself is a thin caller. The build runs inside the API, which is
 * where the S3 client, the signing key and the Prisma client already live —
 * reassembling that dependency graph inside the Trigger runtime would mean two
 * places to keep in step.
 */
export const buildEvidenceBundleTask = schemaTask({
  id: 'evidence-export-bundle',
  schema: z.object({
    organizationId: z.string(),
    recipientEmail: z.string().email(),
    includeRawJson: z.boolean().optional(),
  }),
  // Building is expensive; one retry covers a transient S3 or database blip
  // without rebuilding a large bundle several times over.
  retry: { maxAttempts: 2 },
  maxDuration: 3600,
  run: async (payload) => {
    await tags.add([`org:${payload.organizationId}`]);

    const apiUrl = process.env.BASE_URL || 'http://localhost:3333';
    const internalToken = process.env.INTERNAL_API_TOKEN;

    if (!internalToken) {
      // Failing loudly beats emailing nothing and leaving the user waiting.
      logger.error('INTERNAL_API_TOKEN is not set — cannot build bundle');
      throw new Error('INTERNAL_API_TOKEN is not configured');
    }

    const response = await fetch(`${apiUrl}/v1/internal/evidence-export/build`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-internal-token': internalToken,
      },
      body: JSON.stringify(payload),
    });

    if (!response.ok) {
      const body = (await response.json().catch(() => ({}))) as {
        message?: string;
      };
      const message = body.message ?? `status ${response.status}`;
      logger.error('Evidence bundle build failed', {
        organizationId: payload.organizationId,
        error: message,
      });
      throw new Error(`Evidence bundle build failed: ${message}`);
    }

    const result = (await response.json()) as {
      bundleDigest: string;
      bytes: number;
    };

    logger.info('Evidence bundle built and emailed', {
      organizationId: payload.organizationId,
      bundleDigest: result.bundleDigest,
      bytes: result.bytes,
    });

    return result;
  },
});
