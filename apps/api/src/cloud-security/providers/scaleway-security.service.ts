import { Injectable, Logger } from '@nestjs/common';
import {
  SCALEWAY_REGIONS,
  ScalewayClient,
  type ScalewayProject,
  type ScalewayRegion,
} from '@matproof/integration-platform';
import type { SecurityFinding } from '../cloud-security.service';
import { runScannerSafely, type Scanner } from './scaleway/common';
import {
  scanBackup,
  scanCockpit,
  scanIam,
  scanKapsule,
  scanKms,
  scanNetwork,
  scanOrg,
  scanRdb,
  scanSecrets,
  scanStorage,
} from './scaleway/scanners';

interface ScalewayScanCredentials {
  accessKeyId: string;
  secretKey: string;
  organizationId: string;
  projectIds?: string[];
  regions?: string[];
}

function parseCredentials(creds: Record<string, unknown>): ScalewayScanCredentials {
  const accessKeyId = typeof creds.accessKeyId === 'string' ? creds.accessKeyId : '';
  const secretKey = typeof creds.secretKey === 'string' ? creds.secretKey : '';
  const organizationId =
    typeof creds.organizationId === 'string' ? creds.organizationId : '';
  const projectIds = Array.isArray(creds.projectIds)
    ? (creds.projectIds.filter((v) => typeof v === 'string') as string[])
    : undefined;
  const regions = Array.isArray(creds.regions)
    ? (creds.regions.filter((v) => typeof v === 'string') as string[])
    : undefined;

  if (!accessKeyId || !secretKey || !organizationId) {
    throw new Error(
      'Scaleway credentials missing accessKeyId / secretKey / organizationId',
    );
  }
  return { accessKeyId, secretKey, organizationId, projectIds, regions };
}

function filterRegions(input: string[] | undefined): ScalewayRegion[] {
  if (!input || input.length === 0) return [...SCALEWAY_REGIONS];
  return input.filter((r): r is ScalewayRegion =>
    (SCALEWAY_REGIONS as string[]).includes(r),
  );
}

const SCANNERS: Array<{ name: string; fn: Scanner }> = [
  { name: 'iam', fn: scanIam },
  { name: 'network', fn: scanNetwork },
  { name: 'rdb', fn: scanRdb },
  { name: 'storage', fn: scanStorage },
  { name: 'cockpit', fn: scanCockpit },
  { name: 'kapsule', fn: scanKapsule },
  { name: 'kms', fn: scanKms },
  { name: 'secrets', fn: scanSecrets },
  { name: 'backup', fn: scanBackup },
  { name: 'org', fn: scanOrg },
];

/**
 * Scaleway security provider.
 *
 * Mirrors AWSSecurityService — one entry point (`scanSecurityFindings`) that
 * returns `SecurityFinding[]` to `CloudSecurityService` for persistence and
 * dashboard rendering.
 *
 * Unlike AWS, Scaleway has no finding-aggregator equivalent to Security Hub —
 * all compliance logic lives in the per-domain scanners under ./scaleway/scanners.
 */
@Injectable()
export class ScalewaySecurityService {
  private readonly logger = new Logger(ScalewaySecurityService.name);

  async scanSecurityFindings(
    credentials: Record<string, unknown>,
    _variables: Record<string, unknown>,
  ): Promise<SecurityFinding[]> {
    const creds = parseCredentials(credentials);
    const regions = filterRegions(creds.regions);
    if (regions.length === 0) {
      throw new Error('Scaleway scan requires at least one region');
    }

    const client = new ScalewayClient(
      {
        accessKeyId: creds.accessKeyId,
        secretKey: creds.secretKey,
        organizationId: creds.organizationId,
      },
      { log: (m, d) => this.logger.log(`[scaleway-client] ${m}${d ? ' ' + JSON.stringify(d) : ''}`) },
    );

    // Resolve projects in scope. If credentials list project IDs, use those;
    // otherwise list all projects the key can see.
    let projects: ScalewayProject[];
    try {
      const allProjects = await client.listProjects();
      if (creds.projectIds && creds.projectIds.length > 0) {
        projects = allProjects.filter((p) => creds.projectIds!.includes(p.id));
        if (projects.length === 0) {
          this.logger.warn(
            `No projects matched the configured projectIds; falling back to all accessible projects.`,
          );
          projects = allProjects;
        }
      } else {
        projects = allProjects;
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      this.logger.error(`Failed to list Scaleway projects: ${msg}`);
      throw new Error(`Scaleway connection test failed: ${msg}`);
    }

    this.logger.log(
      `Scaleway scan starting — org=${creds.organizationId}, projects=${projects.length}, regions=${regions.join(',')}`,
    );

    const ctx = {
      client,
      organizationId: creds.organizationId,
      projects,
      regions,
      logger: this.logger,
    };

    const results: SecurityFinding[] = [];
    const summary: Record<string, number> = {};
    for (const { name, fn } of SCANNERS) {
      const domainFindings = await runScannerSafely(name, fn, ctx);
      summary[name] = domainFindings.length;
      results.push(...domainFindings);
    }

    this.logger.log(
      `Scaleway scan complete — ${results.length} finding(s). Per-domain: ${JSON.stringify(summary)}`,
    );
    return results;
  }
}
