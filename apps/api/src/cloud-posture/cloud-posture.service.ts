import { createHash, timingSafeEqual } from 'node:crypto';

import {
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { db } from '@matproof/db';
import type { FindingSeverity, CorrectiveActionPriority } from '@matproof/db';

import {
  CredentialVaultService,
  type EncryptedData,
} from '../integration-platform/services/credential-vault.service';
import {
  formatMappedControls,
  relevantFrameworkControls,
  type FrameworkMapping,
} from './cloud-posture-control-mapping';
import { CloudPostureEngineClient } from './cloud-posture-engine-client';
import { CreateCloudAccountDto } from './dto/create-cloud-account.dto';
import {
  mapFindingToCreateInput,
  scanResultPayloadSchema,
  tallySeverities,
  type ScanResultPayload,
} from './cloud-posture.types';

function webhookUrl(): string {
  const base = process.env.CLOUD_POSTURE_WEBHOOK_URL ?? 'https://api.matproof.com';
  return `${base.replace(/\/$/, '')}/v1/cloud-posture/webhook`;
}

function sha256(value: string): string {
  return createHash('sha256').update(value).digest('hex');
}

@Injectable()
export class CloudPostureService {
  private readonly logger = new Logger(CloudPostureService.name);
  private readonly engine = new CloudPostureEngineClient();

  constructor(private readonly vault: CredentialVaultService) {}

  // ---- Accounts -----------------------------------------------------------

  async connectAccount(organizationId: string, dto: CreateCloudAccountDto) {
    this.validateCredentials(dto.provider, dto.credentials);
    const encrypted = await this.vault.encrypt(JSON.stringify(dto.credentials));

    const account = await db.cloudAccount.upsert({
      where: {
        organizationId_provider_accountId: {
          organizationId,
          provider: dto.provider,
          accountId: dto.accountId,
        },
      },
      create: {
        organizationId,
        provider: dto.provider,
        accountId: dto.accountId,
        name: dto.name ?? null,
        regions: dto.regions ?? [],
        encryptedCredentials: encrypted,
      },
      update: {
        name: dto.name ?? null,
        regions: dto.regions ?? [],
        encryptedCredentials: encrypted,
        status: 'active',
      },
    });

    return this.toAccountView(account);
  }

  async listAccounts(organizationId: string) {
    const accounts = await db.cloudAccount.findMany({
      where: { organizationId },
      orderBy: { createdAt: 'desc' },
    });
    return accounts.map((a) => this.toAccountView(a));
  }

  /** Never expose encryptedCredentials to the client. */
  private toAccountView(account: {
    id: string;
    provider: string;
    accountId: string;
    name: string | null;
    regions: string[];
    status: string;
    createdAt: Date;
  }) {
    return {
      id: account.id,
      provider: account.provider,
      accountId: account.accountId,
      name: account.name,
      regions: account.regions,
      status: account.status,
      createdAt: account.createdAt,
    };
  }

  // ---- Scans --------------------------------------------------------------

  async listScans(organizationId: string) {
    return db.cloudPostureScan.findMany({
      where: { organizationId },
      orderBy: { createdAt: 'desc' },
      take: 100,
    });
  }

  async getScan(organizationId: string, scanId: string) {
    const scan = await db.cloudPostureScan.findFirst({
      where: { id: scanId, organizationId },
      // Note: severity is a free-text column, so don't orderBy it (alphabetical
      // != severity rank). The client sorts by severity rank for display.
      include: { findings: { orderBy: { createdAt: 'asc' } } },
    });
    if (!scan) throw new NotFoundException('Scan not found');
    return scan;
  }

  async triggerScan(organizationId: string, cloudAccountId: string) {
    const account = await db.cloudAccount.findFirst({
      where: { id: cloudAccountId, organizationId, status: 'active' },
    });
    if (!account) throw new NotFoundException('Cloud account not found');

    const provider = account.provider as
      | 'aws'
      | 'azure'
      | 'gcp'
      | 'kubernetes'
      | 'm365';
    const creds = await this.decryptCredentials(account.encryptedCredentials);

    const scan = await db.cloudPostureScan.create({
      data: {
        organizationId,
        cloudAccountId: account.id,
        status: 'running',
        startedAt: new Date(),
      },
    });

    try {
      const resp = await this.engine.createScan(organizationId, {
        provider,
        credentials: creds,
        regions: account.regions,
        frameworks: [],
        webhookUrl: webhookUrl(),
      });

      await db.cloudPostureScan.update({
        where: { id: scan.id },
        data: {
          providerScanId: resp.id,
          webhookTokenHash: sha256(resp.webhookToken),
        },
      });
    } catch (error) {
      await db.cloudPostureScan.update({
        where: { id: scan.id },
        data: {
          status: 'failed',
          completedAt: new Date(),
          errorMessage:
            error instanceof Error ? error.message : 'Failed to start scan',
        },
      });
      throw error;
    }

    return { id: scan.id, status: 'running' as const };
  }

  private async decryptCredentials(
    stored: unknown,
  ): Promise<Record<string, string>> {
    const decrypted = await this.vault.decrypt(stored as EncryptedData);
    const creds = JSON.parse(decrypted) as Record<string, string>;
    if (!creds || typeof creds !== 'object') {
      throw new BadRequestException('Stored cloud credentials are invalid');
    }
    return creds;
  }

  /** Required credential keys per provider (validated at connect time). */
  private validateCredentials(
    provider: 'aws' | 'azure' | 'gcp' | 'kubernetes' | 'm365',
    creds: Record<string, string>,
  ): void {
    const required: Record<string, string[]> = {
      aws: ['accessKeyId', 'secretAccessKey'],
      azure: ['tenantId', 'clientId', 'clientSecret'],
      gcp: ['serviceAccountKey'],
      kubernetes: ['kubeconfig'],
      m365: ['tenantId', 'clientId', 'clientSecret'],
    };
    const missing = (required[provider] ?? []).filter((k) => !creds?.[k]?.trim());
    if (missing.length) {
      throw new BadRequestException(
        `Missing ${provider} credentials: ${missing.join(', ')}`,
      );
    }
    if (provider === 'gcp') {
      try {
        JSON.parse(creds.serviceAccountKey);
      } catch {
        throw new BadRequestException('GCP serviceAccountKey must be valid JSON');
      }
    }
  }

  // ---- Webhook ------------------------------------------------------------

  async handleWebhook(rawBody: unknown, opts: { webhookToken?: string }) {
    const parsed = scanResultPayloadSchema.safeParse(rawBody);
    if (!parsed.success) {
      this.logger.warn(`[CloudPosture] Invalid webhook payload: ${parsed.error.message}`);
      throw new BadRequestException('Invalid webhook payload');
    }
    const payload = parsed.data;

    const scan = await db.cloudPostureScan.findUnique({
      where: { providerScanId: payload.providerScanId },
    });
    if (!scan) {
      this.logger.warn(
        `[CloudPosture] Webhook for unknown providerScanId=${payload.providerScanId}`,
      );
      throw new NotFoundException('Scan not found');
    }

    // Handshake: compare sha256(token) to the stored hash (timing-safe).
    const token = payload.webhookToken || opts.webhookToken || '';
    if (!this.verifyToken(token, scan.webhookTokenHash)) {
      this.logger.warn(`[CloudPosture] Webhook token mismatch for scan=${scan.id}`);
      throw new BadRequestException('Invalid webhook token');
    }

    if (payload.status === 'failed') {
      await db.cloudPostureScan.update({
        where: { id: scan.id },
        data: { status: 'failed', completedAt: new Date(), errorMessage: payload.error ?? null },
      });
      return { ok: true };
    }

    await this.persistFindings(scan.id, scan.organizationId, payload);

    // Push CRITICAL/HIGH/MEDIUM findings into the compliance register
    // (Finding + CorrectiveAction), gated on org.hasAccess + >=1 framework.
    // Fire-and-forget so a register failure never breaks webhook ingestion.
    void this.pushFindingsToComplianceRegister(scan.organizationId, scan.id).catch(
      (error) =>
        this.logger.error(
          `[CloudPosture] compliance register push failed for scan=${scan.id}: ${
            error instanceof Error ? error.message : String(error)
          }`,
        ),
    );

    return { ok: true };
  }

  private verifyToken(token: string, storedHash: string | null): boolean {
    if (!storedHash || !token) return false;
    const a = Buffer.from(sha256(token), 'hex');
    const b = Buffer.from(storedHash, 'hex');
    return a.length === b.length && timingSafeEqual(a, b);
  }

  private async persistFindings(
    scanId: string,
    organizationId: string,
    payload: ScanResultPayload,
  ) {
    const counts = tallySeverities(payload.findings);
    // Upsert sequentially (NOT inside an interactive transaction): a large
    // scan can carry hundreds of findings, and holding a Prisma/Accelerate
    // connection across the whole loop risks the tx timeout. Upserts are
    // idempotent on (scanId, externalId), so a mid-loop failure + webhook
    // retry is safe. The scan is flipped to `success` only after all findings
    // land, so a partial run stays `running` until a retry completes it.
    for (const finding of payload.findings) {
      const input = mapFindingToCreateInput(finding);
      await db.cloudPostureFinding.upsert({
        where: { scanId_externalId: { scanId, externalId: input.externalId } },
        create: { scanId, organizationId, ...input },
        update: {
          severity: input.severity,
          title: input.title,
          remediation: input.remediation,
          frameworks: input.frameworks,
          evidence: input.evidence,
        },
      });
    }

    await db.cloudPostureScan.update({
      where: { id: scanId },
      data: {
        status: 'success',
        completedAt: new Date(),
        ...counts,
        passedCount: payload.counts.passed ?? 0,
      },
    });

    this.logger.log(
      `[CloudPosture] Persisted ${payload.findings.length} findings for scan=${scanId}`,
    );
  }

  // ---- Compliance register (clone of the pentest PR #218 loop) ------------

  /**
   * Turn persisted cloud findings into compliance Finding(scope=security) +
   * CorrectiveAction rows. Gated on the org having compliance access AND at
   * least one enabled framework — pentest/CSPM-only orgs are a no-op.
   * Idempotent across webhook retries via the
   * (cloudPostureScanId, cloudPostureFindingExternalId) unique key.
   */
  private async pushFindingsToComplianceRegister(
    organizationId: string,
    scanId: string,
  ): Promise<void> {
    const org = await db.organization.findUnique({
      where: { id: organizationId },
      select: { hasAccess: true },
    });
    if (!org?.hasAccess) {
      this.logger.log(
        `[CloudPosture] ComplianceLoop skipped scan=${scanId} — org=${organizationId} has no compliance access`,
      );
      return;
    }
    const frameworkCount = await db.frameworkInstance.count({
      where: { organizationId },
    });
    if (frameworkCount === 0) {
      this.logger.log(
        `[CloudPosture] ComplianceLoop skipped scan=${scanId} — org=${organizationId} has no enabled frameworks`,
      );
      return;
    }

    const author = await this.resolveSystemAuthorMember(organizationId);
    if (!author) {
      this.logger.warn(
        `[CloudPosture] ComplianceLoop: no author member for org=${organizationId} — skipping`,
      );
      return;
    }

    // Only CRITICAL/HIGH/MEDIUM enter the register; LOW/INFO stay in the scan.
    const SEVERITY_MAP: Record<
      string,
      { finding: FindingSeverity; priority: CorrectiveActionPriority; slaDays: number }
    > = {
      critical: { finding: 'critical', priority: 'urgent', slaDays: 7 },
      high: { finding: 'high', priority: 'high', slaDays: 30 },
      medium: { finding: 'medium', priority: 'medium', slaDays: 90 },
    };

    const findings = await db.cloudPostureFinding.findMany({
      where: { scanId, organizationId },
    });

    let findingCount = 0;
    let capCount = 0;

    for (const finding of findings) {
      const mapping = SEVERITY_MAP[finding.severity];
      if (!mapping) continue; // low / informational — stay in the scan only

      const content = this.buildComplianceFindingContent(finding);
      const dueDate = new Date(Date.now() + mapping.slaDays * 24 * 60 * 60 * 1000);

      const findingRow = await db.finding.upsert({
        where: {
          cloudPostureScanId_cloudPostureFindingExternalId: {
            cloudPostureScanId: scanId,
            cloudPostureFindingExternalId: finding.externalId,
          },
        },
        create: {
          organizationId,
          scope: 'security',
          severity: mapping.finding,
          status: 'open',
          content,
          dueDate,
          cloudPostureScanId: scanId,
          cloudPostureFindingExternalId: finding.externalId,
          createdById: author.id,
        },
        update: { severity: mapping.finding, content },
        select: { id: true },
      });
      findingCount++;

      const existingCap = await db.correctiveAction.findFirst({
        where: { findingId: findingRow.id },
        select: { id: true },
      });
      if (!existingCap) {
        const remediation =
          finding.remediation && finding.remediation.trim()
            ? finding.remediation.trim()
            : 'Review and remediate the misconfiguration, then re-run the scan to verify the fix.';
        await db.correctiveAction.create({
          data: {
            organizationId,
            findingId: findingRow.id,
            title: `Remediate: ${finding.title}`.slice(0, 500),
            plannedAction: remediation.slice(0, 5000),
            priority: mapping.priority,
            status: 'open',
            dueDate,
            assigneeId: author.id,
            createdById: author.id,
          },
        });
        capCount++;
      }
    }

    this.logger.log(
      `[CloudPosture] ComplianceLoop scan=${scanId}: upserted ${findingCount} findings, opened ${capCount} corrective actions`,
    );
  }

  /** Org owner, falling back to any active member, for record attribution. */
  private async resolveSystemAuthorMember(
    organizationId: string,
  ): Promise<{ id: string } | null> {
    const owner = await db.member.findFirst({
      where: { organizationId, role: { contains: 'owner' }, deactivated: false },
      select: { id: true },
      orderBy: { createdAt: 'asc' },
    });
    if (owner) return owner;
    return db.member.findFirst({
      where: { organizationId, deactivated: false },
      select: { id: true },
      orderBy: { createdAt: 'asc' },
    });
  }

  /** Render a cloud finding into the Finding.content body (≤5000 chars). */
  private buildComplianceFindingContent(finding: {
    checkId: string;
    title: string;
    description: string | null;
    resourceType: string;
    resourceId: string;
    region: string | null;
    frameworks: unknown;
  }): string {
    const lines: string[] = [`[Cloud · ${finding.checkId}] ${finding.title}`, ''];
    if (finding.description) lines.push(finding.description);

    const meta: string[] = [`Resource: ${finding.resourceType} ${finding.resourceId}`];
    if (finding.region) meta.push(`Region: ${finding.region}`);
    lines.push('', meta.join(' · '));

    const controls = relevantFrameworkControls(
      Array.isArray(finding.frameworks)
        ? (finding.frameworks as FrameworkMapping[])
        : [],
    );
    const mapped = formatMappedControls(controls);
    if (mapped) lines.push('', mapped);

    lines.push('', 'Source: Matproof Cloud Security Posture (Prowler) scan.');
    return lines.join('\n').slice(0, 5000);
  }
}
