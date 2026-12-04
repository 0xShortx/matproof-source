import { db, Prisma } from '@matproof/db';
import { logger, schedules } from '@trigger.dev/sdk';
import {
  CHECK_TYPE_TO_REQUIREMENTS,
  buildRequirementWhere,
} from '../../device-agent/control-mapping';
import { lookupCpePrefix, toCpeName } from '../../device-agent/cpe-map';

const NVD_API_URL = 'https://services.nvd.nist.gov/rest/json/cves/2.0';
const CACHE_TTL_HOURS = 24;
const CRITICAL_CVSS_THRESHOLD = 7.0;

// NVD rate limits: 5 req / 30s window without API key, 50 with.
// We sleep between calls to stay safely under either ceiling.
const SLEEP_WITH_KEY_MS = 700; // ~85 req/min, well under 100/min
const SLEEP_WITHOUT_KEY_MS = 6500; // ~9 req/min, under 10/min

interface NvdCveResponse {
  vulnerabilities: Array<{
    cve: {
      id: string;
      descriptions?: Array<{ lang: string; value: string }>;
      published?: string;
      metrics?: {
        cvssMetricV31?: Array<{
          cvssData: { baseScore: number; baseSeverity: string };
        }>;
        cvssMetricV30?: Array<{
          cvssData: { baseScore: number; baseSeverity: string };
        }>;
      };
    };
  }>;
}

interface CachedVuln {
  cveId: string;
  cvssScore: number;
  severity: string;
  summary: string;
  publishedAt: string | null;
}

/**
 * Task (every 6h, matching the agent's inventory cadence) that:
 * 1. Finds distinct (name, version) pairs across DeviceInstalledApp that
 *    map to a curated CPE and don't have a fresh CveCacheEntry.
 * 2. Queries NVD for each, caches the result for 24h.
 * 3. Backfills DeviceInstalledApp.cpe so reads can join CveCacheEntry by cpe.
 * 4. Recomputes Device.vulnerableAppsCount per device that owns any of
 *    the touched apps, and refreshes the installed_apps DeviceControlEvidence
 *    rows so the framework UI reflects the latest CVE state.
 */
export const matchCves = schedules.task({
  id: 'device-match-cves',
  cron: '0 */6 * * *',
  maxDuration: 1000 * 60 * 15, // 15 min hard cap
  run: async () => {
    const apiKey = process.env.NVD_API_KEY;
    const sleepMs = apiKey ? SLEEP_WITH_KEY_MS : SLEEP_WITHOUT_KEY_MS;

    if (!apiKey) {
      logger.warn(
        'NVD_API_KEY not set — falling back to anonymous rate limit (5 req/30s). Request a free key at https://nvd.nist.gov/developers/request-an-api-key',
      );
    }

    // Distinct apps we need to check this run. Only apps whose name maps
    // to a curated CPE are candidates; the rest stay in DeviceInstalledApp
    // for inventory but don't generate CVE traffic.
    const allApps = await db.deviceInstalledApp.findMany({
      select: { name: true, version: true, cpe: true },
      distinct: ['name', 'version'],
    });

    const candidates: Array<{ name: string; version: string; cpe: string }> = [];
    for (const app of allApps) {
      const prefix = lookupCpePrefix(app.name);
      if (!prefix) continue;
      candidates.push({
        name: app.name,
        version: app.version,
        cpe: toCpeName(prefix, app.version),
      });
    }

    logger.info(
      `Found ${candidates.length} (app, version) candidates with curated CPEs out of ${allApps.length} total inventory rows`,
    );

    if (candidates.length === 0) {
      return { success: true, candidates: 0, queried: 0, cached: 0 };
    }

    // Existing fresh cache entries — skip these.
    const cpeStrings = candidates.map((c) => c.cpe);
    const fresh = await db.cveCacheEntry.findMany({
      where: { cpe: { in: cpeStrings }, expiresAt: { gt: new Date() } },
      select: { cpe: true },
    });
    const freshSet = new Set(fresh.map((f: { cpe: string }) => f.cpe));

    const stale = candidates.filter((c) => !freshSet.has(c.cpe));
    logger.info(
      `${freshSet.size} cache hits, ${stale.length} stale CPEs to query NVD for`,
    );

    let queried = 0;
    for (const candidate of stale) {
      try {
        const vulns = await fetchNvdVulnerabilities(candidate.cpe, apiKey);
        const fetchedAt = new Date();
        const expiresAt = new Date(
          fetchedAt.getTime() + CACHE_TTL_HOURS * 60 * 60 * 1000,
        );
        await db.cveCacheEntry.upsert({
          where: { cpe: candidate.cpe },
          update: {
            vulns: vulns as unknown as Prisma.InputJsonValue,
            fetchedAt,
            expiresAt,
          },
          create: {
            cpe: candidate.cpe,
            vulns: vulns as unknown as Prisma.InputJsonValue,
            fetchedAt,
            expiresAt,
          },
        });
        queried++;
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        logger.warn(`NVD lookup failed for ${candidate.cpe}: ${msg}`);
      }

      // Rate-limit pause. Always sleep — even a fast API key shouldn't
      // burst the whole queue at once.
      await new Promise((resolve) => setTimeout(resolve, sleepMs));
    }

    // Backfill DeviceInstalledApp.cpe so read-side joins are cheap.
    for (const candidate of candidates) {
      try {
        await db.deviceInstalledApp.updateMany({
          where: { name: candidate.name, version: candidate.version },
          data: { cpe: candidate.cpe },
        });
      } catch (err) {
        logger.warn(
          `Failed to backfill cpe for ${candidate.name}@${candidate.version}: ${err}`,
        );
      }
    }

    // Recompute Device.vulnerableAppsCount + refresh control evidence for
    // every device that has at least one app in our candidate set.
    const affectedDeviceIds = await db.deviceInstalledApp.findMany({
      where: { cpe: { in: cpeStrings } },
      select: { deviceId: true },
      distinct: ['deviceId'],
    });

    let devicesUpdated = 0;
    for (const { deviceId } of affectedDeviceIds) {
      try {
        await recomputeDeviceVulnerabilities(deviceId);
        devicesUpdated++;
      } catch (err) {
        logger.warn(
          `Failed to recompute vulnerableAppsCount for device ${deviceId}: ${err}`,
        );
      }
    }

    return {
      success: true,
      candidates: candidates.length,
      queried,
      cached: freshSet.size,
      devicesUpdated,
    };
  },
});

async function fetchNvdVulnerabilities(
  cpeName: string,
  apiKey: string | undefined,
): Promise<CachedVuln[]> {
  const url = new URL(NVD_API_URL);
  url.searchParams.set('cpeName', cpeName);

  const headers: Record<string, string> = { Accept: 'application/json' };
  if (apiKey) headers['apiKey'] = apiKey;

  const response = await fetch(url.toString(), { headers });
  if (response.status === 403 || response.status === 429) {
    // Backoff once and retry — NVD rate limit blip
    await new Promise((resolve) => setTimeout(resolve, 30_000));
    const retry = await fetch(url.toString(), { headers });
    if (!retry.ok) {
      throw new Error(`NVD ${retry.status} after retry`);
    }
    return parseNvdResponse((await retry.json()) as NvdCveResponse);
  }
  if (!response.ok) {
    throw new Error(`NVD ${response.status}`);
  }
  return parseNvdResponse((await response.json()) as NvdCveResponse);
}

function parseNvdResponse(data: NvdCveResponse): CachedVuln[] {
  const out: CachedVuln[] = [];
  for (const entry of data.vulnerabilities ?? []) {
    const cve = entry.cve;
    const metric =
      cve.metrics?.cvssMetricV31?.[0] ?? cve.metrics?.cvssMetricV30?.[0];
    const cvssScore = metric?.cvssData.baseScore ?? 0;
    const severity = metric?.cvssData.baseSeverity ?? 'UNKNOWN';
    const englishDesc = cve.descriptions?.find((d) => d.lang === 'en');
    out.push({
      cveId: cve.id,
      cvssScore,
      severity,
      summary: englishDesc?.value.slice(0, 500) ?? '',
      publishedAt: cve.published ?? null,
    });
  }
  return out;
}

/**
 * For one device, joins its installed apps to the CVE cache, counts
 * apps with at least one CVSS ≥ threshold vuln, updates Device, and
 * upserts/removes the installed_apps DeviceControlEvidence rows.
 */
async function recomputeDeviceVulnerabilities(deviceId: string): Promise<void> {
  const apps = await db.deviceInstalledApp.findMany({
    where: { deviceId, cpe: { not: null } },
    select: { cpe: true, name: true, version: true },
  });

  if (apps.length === 0) {
    await db.device.update({
      where: { id: deviceId },
      data: { vulnerableAppsCount: 0 },
    });
    return;
  }

  const cpes = apps
    .map((a: { cpe: string | null }) => a.cpe)
    .filter((c: string | null): c is string => !!c);
  const cacheEntries = await db.cveCacheEntry.findMany({
    where: { cpe: { in: cpes } },
    select: { cpe: true, vulns: true },
  });

  const cveByCpe = new Map<string, CachedVuln[]>();
  for (const entry of cacheEntries) {
    const vulns = entry.vulns as unknown as CachedVuln[];
    cveByCpe.set(entry.cpe, vulns);
  }

  let vulnerableCount = 0;
  for (const app of apps) {
    if (!app.cpe) continue;
    const vulns = cveByCpe.get(app.cpe) ?? [];
    if (vulns.some((v) => v.cvssScore >= CRITICAL_CVSS_THRESHOLD)) {
      vulnerableCount++;
    }
  }

  await db.device.update({
    where: { id: deviceId },
    data: { vulnerableAppsCount: vulnerableCount },
  });

  // Refresh installed_apps DeviceControlEvidence rows. Pass = 0 critical
  // CVEs across all mapped apps.
  const matchers = CHECK_TYPE_TO_REQUIREMENTS.installed_apps ?? [];
  if (matchers.length === 0) return;

  const requirements = await db.frameworkEditorRequirement.findMany({
    where: buildRequirementWhere(matchers),
    select: { id: true },
  });
  if (requirements.length === 0) return;

  const passed = vulnerableCount === 0;
  const now = new Date();
  const details = {
    method: 'nvd-cpe-match',
    raw: JSON.stringify({ vulnerableAppsCount: vulnerableCount }),
    message: passed
      ? 'No critical CVEs detected in installed software'
      : `${vulnerableCount} installed app(s) have critical CVEs (CVSS ≥ ${CRITICAL_CVSS_THRESHOLD})`,
  };

  for (const { id: requirementId } of requirements) {
    try {
      await db.deviceControlEvidence.upsert({
        where: {
          deviceId_requirementId_checkType: {
            deviceId,
            requirementId,
            checkType: 'installed_apps',
          },
        },
        update: {
          passed,
          details: details as unknown as Prisma.InputJsonValue,
          lastCheckIn: now,
        },
        create: {
          deviceId,
          requirementId,
          checkType: 'installed_apps',
          passed,
          details: details as unknown as Prisma.InputJsonValue,
          lastCheckIn: now,
        },
      });
    } catch (err) {
      logger.warn(
        `Failed to upsert installed_apps evidence for device=${deviceId} requirement=${requirementId}: ${err}`,
      );
    }
  }
}
