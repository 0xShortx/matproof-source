import { db } from '@matproof/db';
import { logger, queue, schemaTask, tags } from '@trigger.dev/sdk';
import { z } from 'zod';

// --- OSV.dev types ---

interface OsvVulnerability {
  id: string;
  summary?: string;
  details?: string;
  severity?: Array<{ type: string; score: string }>;
  affected?: Array<{
    package?: { name: string; ecosystem: string };
    ranges?: Array<{
      events: Array<{ introduced?: string; fixed?: string }>;
    }>;
  }>;
}

interface OsvBatchResult {
  results: Array<{
    vulns?: OsvVulnerability[];
  }>;
}

interface SbomComponent {
  name: string;
  version: string;
}

// --- Helpers ---

function extractComponents(rawData: any): SbomComponent[] {
  const components: SbomComponent[] = [];
  if (!rawData || typeof rawData !== 'object') return components;

  // CycloneDX format
  if (Array.isArray(rawData.components)) {
    for (const comp of rawData.components) {
      if (comp.name && comp.version) {
        components.push({ name: comp.name, version: comp.version });
      }
    }
  }

  // SPDX format
  if (Array.isArray(rawData.packages)) {
    for (const pkg of rawData.packages) {
      const name = pkg.name || pkg.packageName;
      const version = pkg.versionInfo || pkg.packageVersion;
      if (name && version) {
        components.push({ name, version });
      }
    }
  }

  return components;
}

function mapSeverity(
  cvss: number | null,
): 'critical' | 'high' | 'medium' | 'low' | 'unknown' {
  if (cvss === null) return 'unknown';
  if (cvss >= 9.0) return 'critical';
  if (cvss >= 7.0) return 'high';
  if (cvss >= 4.0) return 'medium';
  return 'low';
}

function extractCvssScore(vuln: OsvVulnerability): number | null {
  if (!vuln.severity || vuln.severity.length === 0) return null;

  for (const sev of vuln.severity) {
    if (sev.type === 'CVSS_V3' && sev.score) {
      const numeric = parseFloat(sev.score);
      if (!isNaN(numeric)) return numeric;
    }
  }

  return null;
}

function extractFixedVersion(vuln: OsvVulnerability): string | null {
  if (!vuln.affected) return null;
  for (const affected of vuln.affected) {
    if (!affected.ranges) continue;
    for (const range of affected.ranges) {
      for (const event of range.events) {
        if (event.fixed) return event.fixed;
      }
    }
  }
  return null;
}

// --- Payload schema ---

const productVulnScanPayload = z.object({
  productId: z.string(),
  organizationId: z.string(),
  sbomId: z.string(),
});

// --- Task ---

export const productVulnScanTask = schemaTask({
  id: 'product-vulnerability-scan',
  queue: queue({ name: 'product-vuln-scan', concurrencyLimit: 5 }),
  schema: productVulnScanPayload,
  retry: {
    maxAttempts: 3,
    factor: 2,
    minTimeoutInMs: 1000,
    maxTimeoutInMs: 10000,
  },
  maxDuration: 1000 * 60 * 15, // 15 minutes for large SBOMs
  run: async (payload) => {
    const { productId, organizationId, sbomId } = payload;
    await tags.add([`org:${organizationId}`]);

    logger.info('Starting product vulnerability scan', {
      productId,
      organizationId,
      sbomId,
    });

    // Fetch SBOM
    const sbom = await db.sbom.findFirst({
      where: { id: sbomId, productId, organizationId },
    });

    if (!sbom || !sbom.rawData) {
      logger.warn('SBOM not found or has no data', { sbomId });
      return { scanned: 0, vulnerabilities: 0 };
    }

    // Extract components
    const components = extractComponents(sbom.rawData);

    if (components.length === 0) {
      logger.info('No components found in SBOM', { sbomId });
      return { scanned: 0, vulnerabilities: 0 };
    }

    logger.info(`Found ${components.length} components to scan`, {
      productId,
      sbomId,
    });

    // Batch query OSV.dev (max 1000 queries per batch)
    const batchSize = 1000;
    let totalVulns = 0;

    for (let i = 0; i < components.length; i += batchSize) {
      const batch = components.slice(i, i + batchSize);
      const queries = batch.map((c) => ({
        package: { name: c.name, ecosystem: 'npm' },
        version: c.version,
      }));

      logger.info(
        `Querying OSV.dev batch ${Math.floor(i / batchSize) + 1}`,
        { count: batch.length },
      );

      const response = await fetch('https://api.osv.dev/v1/querybatch', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ queries }),
      });

      if (!response.ok) {
        logger.error(`OSV.dev API error: ${response.status}`, {
          status: response.status,
          statusText: response.statusText,
        });
        throw new Error(
          `OSV.dev API error: ${response.status} ${response.statusText}`,
        );
      }

      const data: OsvBatchResult = await response.json();

      // Process results for this batch
      for (let j = 0; j < data.results.length; j++) {
        const result = data.results[j];
        if (!result.vulns || result.vulns.length === 0) continue;

        const component = batch[j];

        for (const vuln of result.vulns) {
          const cvssScore = extractCvssScore(vuln);
          const severity = mapSeverity(cvssScore);
          const fixedVersion = extractFixedVersion(vuln);

          // Upsert: don't overwrite manual status changes
          await db.productVulnerability.upsert({
            where: {
              // Use a findFirst + create/update pattern since there's no unique
              // constraint on osvId alone - we match on productId + osvId
              id:
                (
                  await db.productVulnerability.findFirst({
                    where: { productId, osvId: vuln.id },
                    select: { id: true },
                  })
                )?.id ?? 'nonexistent',
            },
            create: {
              productId,
              organizationId,
              osvId: vuln.id,
              packageName: component.name,
              packageVersion: component.version,
              title: vuln.summary || vuln.id,
              description: vuln.details,
              severity,
              cvssScore,
              fixedInVersion: fixedVersion,
              patchAvailable: !!fixedVersion,
              status: 'open',
              publishedAt: new Date(),
              discoveredAt: new Date(),
            },
            update: {
              // Update vuln metadata but preserve user-set status
              title: vuln.summary || vuln.id,
              description: vuln.details,
              severity,
              cvssScore,
              fixedInVersion: fixedVersion,
              patchAvailable: !!fixedVersion,
              packageVersion: component.version,
            },
          });

          totalVulns++;
        }
      }
    }

    logger.info('Vulnerability scan complete', {
      productId,
      scanned: components.length,
      vulnerabilities: totalVulns,
    });

    return {
      scanned: components.length,
      vulnerabilities: totalVulns,
    };
  },
});
