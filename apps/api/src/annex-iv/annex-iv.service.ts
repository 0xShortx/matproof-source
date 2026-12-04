import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { db, hasModule } from '@matproof/db';
import { AnnexIvStatus, type Prisma } from '@matproof/db';
import { runs, tasks } from '@trigger.dev/sdk/v3';
import { generateAiBom, type AiBom } from './ai-bom-generator';
import { GithubConnector, type GithubConfig } from './connectors/github.connector';
import { HuggingFaceConnector } from './connectors/huggingface.connector';
import { MlflowConnector, type MlflowConfig } from './connectors/mlflow.connector';
import type {
  AnnexIvConnectorSource,
  ConnectorPatch,
  ConnectorResult,
} from './connectors/types';
import { AttachmentsService } from '../attachments/attachments.service';
import { renderSealedVersionPdf } from './version-pdf';
import { UpdateAnnexIvDto } from './dto/update-annex-iv.dto';
import { UpsertConnectorConfigDto } from './dto/upsert-connector-config.dto';
import { encryptConnectorCredential } from './connector-credentials';
import { applyResult, runConnectorForConfig, addHours } from './connector-sync';
// Aliased: the service methods share these names, and a bare call inside a
// method resolving to the module import rather than `this` is exactly the kind
// of thing that reads as a bug six months from now.
import { generateArt9RiskFile as buildArt9RiskFile } from './art9-risk-file';
import { generateArt12LoggingSpec as buildArt12LoggingSpec } from './art12-logging-spec';
import {
  ANNEX_IV_SECTIONS,
  computeContentHash,
  emptySections,
  extractSections,
  verifyIntegrity,
  type AnnexIvSectionKey,
} from './version-sealer';
import {
  computeFreshness,
  markVerified,
  sectionsInvalidatedBy,
  type SectionFreshnessMap,
} from './freshness';

const SECTION_FIELDS = [
  'generalDescription',
  'detailedDescription',
  'monitoringControlling',
  'performanceLimitations',
  'riskManagement',
  'changesMade',
  'standardsApplied',
  'euDeclaration',
  'postMarketMonitoring',
] as const;

@Injectable()
export class AnnexIvService {
  private readonly logger = new Logger(AnnexIvService.name);

  constructor(
    private readonly huggingFace: HuggingFaceConnector,
    private readonly mlflow: MlflowConnector,
    private readonly github: GithubConnector,
    private readonly attachments: AttachmentsService,
  ) {}

  /**
   * Gate for the *living* capabilities of the technical file.
   *
   * Where the line sits, and why: the AI system registry, classification, the
   * change ledger and editing the Annex IV document by hand stay FREE. A
   * provider must be able to see that they have a problem — that is the wedge,
   * and putting it behind a paywall means nobody discovers they need this.
   *
   * What is billable is *keeping the file true*: sealing versions, the
   * connector machinery that re-verifies evidence unattended, the freshness
   * report, and the generated Art. 9 / Art. 12 artifacts. Those are the
   * recurring work, and they are what a customer renews for.
   */
  private async assertModule(organizationId: string): Promise<void> {
    if (!(await hasModule(db, organizationId, 'ai-act'))) {
      throw new ForbiddenException(
        'The EU AI Act technical file module is not enabled for this organization.',
      );
    }
  }

  /**
   * Get-or-create the AnnexIvDocument for an AI system. The 1:1 relation
   * with AiSystem makes upsert the natural read pattern — opening the
   * Annex IV tab on a system without one should silently bootstrap it.
   */
  async getOrCreate(aiSystemId: string, organizationId: string) {
    const aiSystem = await db.aiSystem.findFirst({
      where: { id: aiSystemId, organizationId },
      select: { id: true, name: true, riskCategory: true },
    });
    if (!aiSystem) {
      throw new NotFoundException(
        `AI System ${aiSystemId} not found in organization ${organizationId}`,
      );
    }

    const existing = await db.annexIvDocument.findUnique({
      where: { aiSystemId },
    });
    if (existing) return existing;

    const created = await db.annexIvDocument.create({
      data: {
        aiSystemId,
        organizationId,
        status: AnnexIvStatus.draft,
      },
    });
    this.logger.log(
      `Bootstrapped Annex IV doc ${created.id} for AI system ${aiSystem.name} (${aiSystemId})`,
    );
    return created;
  }

  async update(
    aiSystemId: string,
    organizationId: string,
    dto: UpdateAnnexIvDto,
  ) {
    const existing = await this.getOrCreate(aiSystemId, organizationId);

    if (existing.status === AnnexIvStatus.archived) {
      throw new BadRequestException(
        'Cannot edit an archived Annex IV document.',
      );
    }

    // Locked at status=complete: must transition to needs_update first.
    // Mirrors the FRIA service pattern.
    if (
      existing.status === AnnexIvStatus.complete &&
      this.hasSectionEdits(dto)
    ) {
      throw new BadRequestException(
        'Cannot edit a complete Annex IV document. Transition to needs_update first.',
      );
    }

    const data: Prisma.AnnexIvDocumentUpdateInput = {};

    for (const field of SECTION_FIELDS) {
      if (dto[field] !== undefined) {
        (data as Record<string, unknown>)[field] =
          dto[field] as Prisma.InputJsonValue;
      }
    }
    if (dto.status !== undefined) data.status = dto.status;
    if (dto.gitRepoUrl !== undefined) data.gitRepoUrl = dto.gitRepoUrl;
    if (dto.gitCommitSha !== undefined) data.gitCommitSha = dto.gitCommitSha;

    // Bump version on any section edit so consumers can detect drift.
    if (this.hasSectionEdits(dto)) {
      data.version = { increment: 1 };

      // A human editing a section is asserting it is correct as of now — the
      // strongest verification signal we have, and it clears any invalidation
      // the change ledger raised against that section.
      const editedSections = SECTION_FIELDS.filter(
        (field) => dto[field] !== undefined,
      ) as AnnexIvSectionKey[];

      data.sectionFreshness = markVerified(
        existing.sectionFreshness as SectionFreshnessMap | null,
        editedSections,
        'manual',
        new Date(),
      ) as Prisma.InputJsonValue;
    }

    return db.annexIvDocument.update({
      where: { id: existing.id },
      data,
    });
  }

  /**
   * Seal the working draft into an immutable, hash-verified version.
   *
   * This is the artifact handed to a notified body or produced on an Art. 74
   * request from a market surveillance authority. Once written the row is never
   * updated — a later edit to the technical file produces a NEW version, so the
   * provider can always show what the documentation said on a given date.
   *
   * Sealing also resolves `needs_update`: the file now demonstrably describes
   * the system as of this moment.
   */
  async seal(
    aiSystemId: string,
    organizationId: string,
    opts: {
      reason?: string;
      versionLabel?: string;
      sealedById?: string | null;
      /** Seal even if nothing changed since the last version. */
      force?: boolean;
    } = {},
  ) {
    await this.assertModule(organizationId);
    const document = await this.getOrCreate(aiSystemId, organizationId);

    if (document.status === AnnexIvStatus.archived) {
      throw new BadRequestException('Cannot seal an archived Annex IV document.');
    }

    const sections = extractSections(
      document as Partial<Record<AnnexIvSectionKey, unknown>>,
    );

    // Refresh the BOM so the sealed version carries a BOM derived from the
    // sections being sealed, not a stale cache from an earlier edit.
    let aiBomJson: unknown = document.aiBomJson ?? null;
    try {
      aiBomJson = await this.generateAndCacheAiBom(aiSystemId, organizationId);
    } catch (error) {
      // A BOM failure must not block sealing — the sections are the legal
      // artifact and the BOM is a machine-readable convenience.
      this.logger.warn(
        `AI BOM regeneration failed while sealing ${document.id}; sealing with the cached BOM.`,
        error,
      );
    }

    const contentHash = computeContentHash(sections, aiBomJson);

    const latest = await db.annexIvDocumentVersion.findFirst({
      where: { documentId: document.id },
      orderBy: { versionNumber: 'desc' },
    });

    if (!opts.force && latest?.contentHash === contentHash) {
      throw new BadRequestException(
        `Annex IV document is unchanged since version ${latest.versionNumber}. Pass force to seal anyway.`,
      );
    }

    const version = await this.insertVersion({
      documentId: document.id,
      organizationId,
      sections,
      aiBomJson,
      contentHash,
      reason: opts.reason,
      versionLabel: opts.versionLabel,
      sealedById: opts.sealedById ?? null,
      startAt: (latest?.versionNumber ?? 0) + 1,
    });

    // Sealing settles the document: it now describes the system as of this
    // moment, so a pending needs_update is resolved.
    if (document.status !== AnnexIvStatus.complete) {
      await db.annexIvDocument.update({
        where: { id: document.id },
        data: { status: AnnexIvStatus.complete },
      });
    }

    const gaps = emptySections(sections);
    if (gaps.length > 0) {
      // Not an error: a provider may legitimately seal an in-progress file to
      // capture a point in time. But a notified body cannot certify against a
      // file with gaps, so the caller is told plainly.
      this.logger.warn(
        `Sealed Annex IV version ${version.versionNumber} for ${aiSystemId} with ${gaps.length} empty section(s): ${gaps.join(', ')}`,
      );
    }

    this.logger.log(
      `Sealed Annex IV document ${document.id} as version ${version.versionNumber} (${contentHash.slice(0, 12)}…)`,
    );

    return { version, emptySections: gaps };
  }

  /**
   * Insert with a retry on the (documentId, versionNumber) unique constraint.
   *
   * Two concurrent seals both read the same max version number and race. The
   * unique index is what actually guarantees monotonicity; this loop just turns
   * the collision into a successful retry instead of a 500.
   */
  private async insertVersion(params: {
    documentId: string;
    organizationId: string;
    sections: Record<string, unknown>;
    aiBomJson: unknown;
    contentHash: string;
    reason?: string;
    versionLabel?: string;
    sealedById: string | null;
    startAt: number;
  }) {
    const MAX_ATTEMPTS = 5;
    let versionNumber = params.startAt;

    for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
      try {
        return await db.annexIvDocumentVersion.create({
          data: {
            documentId: params.documentId,
            organizationId: params.organizationId,
            versionNumber,
            versionLabel: params.versionLabel ?? null,
            reason: params.reason ?? null,
            sections: params.sections as Prisma.InputJsonValue,
            aiBomJson: (params.aiBomJson ?? undefined) as Prisma.InputJsonValue,
            contentHash: params.contentHash,
            sealedById: params.sealedById,
          },
        });
      } catch (error) {
        const isUniqueViolation =
          typeof error === 'object' &&
          error !== null &&
          (error as { code?: string }).code === 'P2002';
        if (!isUniqueViolation || attempt === MAX_ATTEMPTS - 1) throw error;

        const current = await db.annexIvDocumentVersion.findFirst({
          where: { documentId: params.documentId },
          orderBy: { versionNumber: 'desc' },
          select: { versionNumber: true },
        });
        versionNumber = (current?.versionNumber ?? versionNumber) + 1;
      }
    }

    // Unreachable: the loop either returns or throws.
    throw new BadRequestException('Failed to allocate an Annex IV version number.');
  }

  /**
   * Render a sealed version to PDF and store it.
   *
   * Rendering happens on demand rather than at seal time so a seal is never
   * blocked by a rendering failure — the sealed JSON is the legal artifact and
   * must be captured even if the document generator is unhappy. The rendered
   * key is written back so repeat requests are cheap.
   */
  async renderVersionPdf(
    aiSystemId: string,
    organizationId: string,
    versionNumber: number,
  ): Promise<{ s3Key: string; versionNumber: number; regenerated: boolean }> {
    await this.assertModule(organizationId);
    const aiSystem = await db.aiSystem.findFirst({
      where: { id: aiSystemId, organizationId },
      select: {
        name: true,
        provider: true,
        version: true,
        riskCategory: true,
        annexIiiCategory: true,
      },
    });
    if (!aiSystem) {
      throw new NotFoundException(
        `AI System ${aiSystemId} not found in organization ${organizationId}`,
      );
    }

    const document = await this.getOrCreate(aiSystemId, organizationId);
    const version = await db.annexIvDocumentVersion.findFirst({
      where: { documentId: document.id, organizationId, versionNumber },
    });
    if (!version) {
      throw new NotFoundException(
        `Annex IV version ${versionNumber} not found for AI system ${aiSystemId}`,
      );
    }

    if (version.exportS3Key) {
      return { s3Key: version.exportS3Key, versionNumber, regenerated: false };
    }

    // Refuse to render a version that fails its own integrity check. Putting a
    // hash on a cover page is a claim; rendering a tampered record under that
    // claim would be worse than refusing.
    const integrity = verifyIntegrity(version);
    if (!integrity.valid) {
      throw new BadRequestException(
        `Annex IV version ${versionNumber} failed integrity verification (stored ${integrity.expectedHash}, recomputed ${integrity.actualHash}). Refusing to render a document for a record that was modified after sealing.`,
      );
    }

    const bytes = renderSealedVersionPdf({
      system: aiSystem,
      version: {
        versionNumber: version.versionNumber,
        versionLabel: version.versionLabel,
        reason: version.reason,
        contentHash: version.contentHash,
        sealedAt: version.sealedAt,
        sections: (version.sections ?? {}) as Record<string, unknown>,
        aiBomJson: version.aiBomJson,
      },
    });

    const s3Key = await this.attachments.uploadToS3(
      Buffer.from(bytes),
      `annex-iv-${aiSystemId}-v${versionNumber}.pdf`,
      'application/pdf',
      organizationId,
      'ai_technical_doc',
      version.id,
    );

    await db.annexIvDocumentVersion.update({
      where: { id: version.id },
      data: { exportS3Key: s3Key },
    });

    this.logger.log(
      `Rendered Annex IV version ${versionNumber} for ${aiSystemId} to ${s3Key}`,
    );

    return { s3Key, versionNumber, regenerated: true };
  }

  /**
   * Bytes of a sealed version's PDF, for download.
   *
   * Renders on the fly if it has not been rendered yet, so a user can always
   * get the document without a separate "generate" step — the stored S3 key is
   * a cache, not a precondition.
   */
  async exportVersionPdf(
    aiSystemId: string,
    organizationId: string,
    versionNumber: number,
  ): Promise<{ filename: string; bytes: Buffer }> {
    await this.assertModule(organizationId);
    const aiSystem = await db.aiSystem.findFirst({
      where: { id: aiSystemId, organizationId },
      select: {
        name: true,
        provider: true,
        version: true,
        riskCategory: true,
        annexIiiCategory: true,
      },
    });
    if (!aiSystem) {
      throw new NotFoundException(
        `AI System ${aiSystemId} not found in organization ${organizationId}`,
      );
    }

    const document = await this.getOrCreate(aiSystemId, organizationId);
    const version = await db.annexIvDocumentVersion.findFirst({
      where: { documentId: document.id, organizationId, versionNumber },
    });
    if (!version) {
      throw new NotFoundException(
        `Annex IV version ${versionNumber} not found for AI system ${aiSystemId}`,
      );
    }

    const integrity = verifyIntegrity(version);
    if (!integrity.valid) {
      throw new BadRequestException(
        `Annex IV version ${versionNumber} failed integrity verification. Refusing to produce a document for a record that was modified after sealing.`,
      );
    }

    const bytes = Buffer.from(
      renderSealedVersionPdf({
        system: aiSystem,
        version: {
          versionNumber: version.versionNumber,
          versionLabel: version.versionLabel,
          reason: version.reason,
          contentHash: version.contentHash,
          sealedAt: version.sealedAt,
          sections: (version.sections ?? {}) as Record<string, unknown>,
          aiBomJson: version.aiBomJson,
        },
      }),
    );

    const safeName = aiSystem.name.replace(/[^a-zA-Z0-9-_]+/g, '-').slice(0, 60);
    return {
      filename: `annex-iv-${safeName}-v${versionNumber}.pdf`,
      bytes,
    };
  }

  /** Sealed versions for a system, newest first. Snapshots omitted — use getVersion. */
  async listVersions(aiSystemId: string, organizationId: string) {
    await this.assertModule(organizationId);
    const document = await this.getOrCreate(aiSystemId, organizationId);
    return db.annexIvDocumentVersion.findMany({
      where: { documentId: document.id, organizationId },
      orderBy: { versionNumber: 'desc' },
      select: {
        id: true,
        versionNumber: true,
        versionLabel: true,
        reason: true,
        contentHash: true,
        exportS3Key: true,
        sealedAt: true,
        sealedById: true,
      },
    });
  }

  /**
   * One sealed version, with its integrity re-verified on read.
   *
   * Verifying on every read rather than on a schedule means tampering surfaces
   * the moment someone actually relies on the document — which is the moment it
   * matters.
   */
  async getVersion(aiSystemId: string, organizationId: string, versionNumber: number) {
    const document = await this.getOrCreate(aiSystemId, organizationId);
    const version = await db.annexIvDocumentVersion.findFirst({
      where: { documentId: document.id, organizationId, versionNumber },
    });

    if (!version) {
      throw new NotFoundException(
        `Annex IV version ${versionNumber} not found for AI system ${aiSystemId}`,
      );
    }

    const integrity = verifyIntegrity(version);
    if (!integrity.valid) {
      this.logger.error(
        `INTEGRITY FAILURE on Annex IV version ${version.id}: stored ${integrity.expectedHash}, recomputed ${integrity.actualHash}`,
      );
    }

    return { ...version, integrity };
  }

  // ─── Art. 9 / Art. 12 artifacts ────────────────────────────────────────────

  /**
   * Art. 9 risk management file, derived from the risks linked to this system.
   *
   * `persist: true` writes the result into Annex IV §5, which is where a
   * notified body looks for it. Off by default: generating a view of the data
   * should not silently overwrite what an author wrote in the technical file.
   */
  async generateArt9RiskFile(
    aiSystemId: string,
    organizationId: string,
    opts: { persist?: boolean } = {},
  ) {
    await this.assertModule(organizationId);
    const aiSystem = await db.aiSystem.findFirst({
      where: { id: aiSystemId, organizationId },
    });
    if (!aiSystem) {
      throw new NotFoundException(
        `AI System ${aiSystemId} not found in organization ${organizationId}`,
      );
    }

    const risks = await db.risk.findMany({
      where: { aiSystemId, organizationId },
      orderBy: { createdAt: 'asc' },
    });

    const file = buildArt9RiskFile({
      aiSystem,
      risks: risks as never,
      now: new Date(),
    });

    if (opts.persist) {
      const doc = await this.getOrCreate(aiSystemId, organizationId);
      if (doc.status === AnnexIvStatus.archived) {
        throw new BadRequestException('Cannot write into an archived Annex IV document.');
      }

      await db.annexIvDocument.update({
        where: { id: doc.id },
        data: {
          riskManagement: file as unknown as Prisma.InputJsonValue,
          version: { increment: 1 },
          sectionFreshness: markVerified(
            doc.sectionFreshness as SectionFreshnessMap | null,
            ['riskManagement'],
            'manual',
            new Date(),
          ) as Prisma.InputJsonValue,
        },
      });
    }

    return file;
  }

  /**
   * Art. 12 automatic-logging specification.
   *
   * Persisted into §3 (monitoring and control), which is where Annex IV
   * describes the system's monitoring capabilities.
   */
  async generateArt12LoggingSpec(
    aiSystemId: string,
    organizationId: string,
    opts: { persist?: boolean } = {},
  ) {
    await this.assertModule(organizationId);
    const aiSystem = await db.aiSystem.findFirst({
      where: { id: aiSystemId, organizationId },
    });
    if (!aiSystem) {
      throw new NotFoundException(
        `AI System ${aiSystemId} not found in organization ${organizationId}`,
      );
    }

    const spec = buildArt12LoggingSpec({ aiSystem, now: new Date() });

    if (opts.persist) {
      if (!spec.applicable) {
        throw new BadRequestException(
          'Art. 12 applies to high-risk systems. Classify the system as high-risk before writing a logging specification into the technical file.',
        );
      }

      const doc = await this.getOrCreate(aiSystemId, organizationId);
      if (doc.status === AnnexIvStatus.archived) {
        throw new BadRequestException('Cannot write into an archived Annex IV document.');
      }

      const existing = (doc.monitoringControlling ?? {}) as Record<string, unknown>;

      await db.annexIvDocument.update({
        where: { id: doc.id },
        data: {
          monitoringControlling: {
            ...existing,
            // Nested under its own key so the generated spec never clobbers the
            // prose fields an author wrote into §3.
            art12LoggingSpecification: spec,
          } as unknown as Prisma.InputJsonValue,
          version: { increment: 1 },
          sectionFreshness: markVerified(
            doc.sectionFreshness as SectionFreshnessMap | null,
            ['monitoringControlling'],
            'manual',
            new Date(),
          ) as Prisma.InputJsonValue,
        },
      });
    }

    return spec;
  }

  // ─── Connector configuration ───────────────────────────────────────────────

  /**
   * Configs for a system. Credentials are NEVER returned — the caller learns
   * only whether one is stored, which is all a settings screen needs.
   */
  async listConnectorConfigs(aiSystemId: string, organizationId: string) {
    await this.assertModule(organizationId);
    await this.getOrCreate(aiSystemId, organizationId);

    const configs = await db.annexIvConnectorConfig.findMany({
      where: { aiSystemId, organizationId },
      orderBy: { source: 'asc' },
    });

    return configs.map(({ encryptedCredential, ...rest }) => ({
      ...rest,
      hasCredential: encryptedCredential !== null,
    }));
  }

  async upsertConnectorConfig(
    aiSystemId: string,
    organizationId: string,
    dto: UpsertConnectorConfigDto,
  ) {
    await this.assertModule(organizationId);
    await this.getOrCreate(aiSystemId, organizationId);

    if (dto.source === 'mlflow' && !dto.serverUrl) {
      throw new BadRequestException('MLflow configs require "serverUrl".');
    }

    const existing = await db.annexIvConnectorConfig.findUnique({
      where: { aiSystemId_source: { aiSystemId, source: dto.source } },
    });

    // Three-way credential semantics: omitted leaves the stored value alone
    // (so a settings form need not round-trip a secret it is never shown),
    // empty string clears it, a value replaces it.
    let encryptedCredential: unknown;
    if (dto.credential === undefined) {
      encryptedCredential = existing?.encryptedCredential ?? null;
    } else if (dto.credential === '') {
      encryptedCredential = null;
    } else {
      encryptedCredential = encryptConnectorCredential(dto.credential);
    }

    const settings = dto.serverUrl ? { serverUrl: dto.serverUrl } : undefined;

    const config = await db.annexIvConnectorConfig.upsert({
      where: { aiSystemId_source: { aiSystemId, source: dto.source } },
      create: {
        aiSystemId,
        organizationId,
        source: dto.source,
        entityId: dto.entityId,
        settings: settings as Prisma.InputJsonValue,
        encryptedCredential: encryptedCredential as Prisma.InputJsonValue,
        enabled: dto.enabled ?? true,
        syncIntervalHours: dto.syncIntervalHours ?? 168,
        // Null means "due now": a freshly configured connector should prove it
        // works on the next run rather than after a week of silence.
        nextSyncAt: null,
      },
      update: {
        entityId: dto.entityId,
        ...(settings ? { settings: settings as Prisma.InputJsonValue } : {}),
        encryptedCredential: encryptedCredential as Prisma.InputJsonValue,
        ...(dto.enabled !== undefined ? { enabled: dto.enabled } : {}),
        ...(dto.syncIntervalHours !== undefined
          ? { syncIntervalHours: dto.syncIntervalHours }
          : {}),
        // Re-pointing a connector invalidates its backoff: the operator has
        // changed something, so give it an immediate chance to succeed.
        ...(existing?.entityId !== dto.entityId
          ? { nextSyncAt: null, consecutiveFailures: 0, lastSyncError: null }
          : {}),
      },
    });

    this.logger.log(
      `Upserted ${config.source} connector config for AI system ${aiSystemId} (${config.entityId})`,
    );

    const { encryptedCredential: _omit, ...safe } = config;
    return { ...safe, hasCredential: config.encryptedCredential !== null };
  }

  /**
   * Run a saved connector config immediately.
   *
   * Runs the exact same code path as the hourly task — a manual sync must not
   * behave differently from the unattended one, or the file's provenance would
   * depend on which button someone pressed. Also resets the failure backoff,
   * since a human retrying is new information.
   */
  async syncConnectorNow(aiSystemId: string, organizationId: string, source: string) {
    await this.assertModule(organizationId);

    const config = await db.annexIvConnectorConfig.findFirst({
      where: { aiSystemId, organizationId, source: source as never },
      include: { aiSystem: { select: { id: true, name: true, organizationId: true } } },
    });
    if (!config) {
      throw new NotFoundException(
        `No ${source} connector config for AI system ${aiSystemId}`,
      );
    }

    const now = new Date();
    try {
      const result = await runConnectorForConfig(config as never);
      const changed = await applyResult(config as never, result, now);

      await db.annexIvConnectorConfig.update({
        where: { id: config.id },
        data: {
          lastSyncedAt: now,
          lastSyncStatus: changed ? 'success' : 'no_change',
          lastSyncError: null,
          consecutiveFailures: 0,
          nextSyncAt: addHours(now, config.syncIntervalHours),
        },
      });

      return { source, changed, syncedAt: now.toISOString() };
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      const failures = config.consecutiveFailures + 1;

      await db.annexIvConnectorConfig.update({
        where: { id: config.id },
        data: {
          lastSyncStatus: 'failed',
          lastSyncError: message.slice(0, 1000),
          consecutiveFailures: failures,
        },
      });

      // Surface it: a manual sync failing is something the user is waiting on,
      // unlike the scheduled run which records and backs off silently.
      throw new BadRequestException(`Connector sync failed: ${message}`);
    }
  }

  async deleteConnectorConfig(
    aiSystemId: string,
    organizationId: string,
    source: string,
  ) {
    await this.assertModule(organizationId);
    const existing = await db.annexIvConnectorConfig.findFirst({
      where: { aiSystemId, organizationId, source: source as never },
    });
    if (!existing) {
      throw new NotFoundException(
        `No ${source} connector config for AI system ${aiSystemId}`,
      );
    }

    await db.annexIvConnectorConfig.delete({ where: { id: existing.id } });
    this.logger.log(`Deleted ${source} connector config for AI system ${aiSystemId}`);

    return { deleted: true, source };
  }

  async generateAndCacheAiBom(
    aiSystemId: string,
    organizationId: string,
  ): Promise<AiBom> {
    const aiSystem = await db.aiSystem.findFirst({
      where: { id: aiSystemId, organizationId },
    });
    if (!aiSystem) {
      throw new NotFoundException(
        `AI System ${aiSystemId} not found in organization ${organizationId}`,
      );
    }

    const annexIv = await db.annexIvDocument.findUnique({
      where: { aiSystemId },
    });

    const bom = generateAiBom({
      aiSystem: {
        id: aiSystem.id,
        name: aiSystem.name,
        version: aiSystem.version,
        description: aiSystem.description,
        purpose: aiSystem.purpose,
        provider: aiSystem.provider,
        providerType: aiSystem.providerType,
        riskCategory: aiSystem.riskCategory,
        annexIiiCategory: aiSystem.annexIiiCategory,
        conformityStatus: aiSystem.conformityStatus,
        isGpaiModel: aiSystem.isGpaiModel,
        gpaiHasSystemicRisk: aiSystem.gpaiHasSystemicRisk,
        gpaiEstimatedFlops: aiSystem.gpaiEstimatedFlops,
        gpaiModelCardUrl: aiSystem.gpaiModelCardUrl,
        gpaiTrainingDataSummary: aiSystem.gpaiTrainingDataSummary,
        gpaiCopyrightPolicy: aiSystem.gpaiCopyrightPolicy,
        humanOversightType: aiSystem.humanOversightType,
        deployedAt: aiSystem.deployedAt,
        lastAssessedAt: aiSystem.lastAssessedAt,
        updatedAt: aiSystem.updatedAt,
      },
      annexIv: annexIv
        ? {
            version: annexIv.version,
            generalDescription: annexIv.generalDescription as any,
            detailedDescription: annexIv.detailedDescription as any,
            gitRepoUrl: annexIv.gitRepoUrl,
            gitCommitSha: annexIv.gitCommitSha,
          }
        : null,
    });

    // Cache the most recent BOM on the AnnexIvDocument so the GET endpoint
    // can also serve from there. If no doc exists yet, bootstrap one so we
    // have somewhere to cache.
    const doc =
      annexIv ?? (await this.getOrCreate(aiSystemId, organizationId));
    await db.annexIvDocument.update({
      where: { id: doc.id },
      data: {
        aiBomJson: bom as unknown as Prisma.InputJsonValue,
        aiBomGeneratedAt: new Date(),
      },
    });

    return bom;
  }

  /**
   * Kick off the annex-iv-generator Trigger.dev task and stamp the runId
   * + generationStartedAt on the document so the UI's polling badge can
   * resume after a page reload. Cleared by the task itself on completion
   * (both success and failure paths). Mirror of fria.service.generateDraft.
   */
  async generateDraft(aiSystemId: string, organizationId: string) {
    const doc = await this.getOrCreate(aiSystemId, organizationId);

    if (doc.status === AnnexIvStatus.archived) {
      throw new BadRequestException(
        'Cannot generate a draft for an archived Annex IV document.',
      );
    }

    // Refuse rather than draft something misleading.
    //
    // Art. 11 technical documentation is a Chapter III Section 2 obligation, so
    // it applies to HIGH-RISK systems. Generating one for a limited- or
    // minimal-risk system produces a regulatory-looking document for an
    // obligation the provider does not have — worse than producing nothing,
    // because it implies the scope question was settled.
    //
    // And the generator is instructed to write "To be completed by the
    // provider:" placeholders when the system record is thin. Silently
    // returning nine sections of placeholders reads as a failed generation, so
    // say plainly what is missing instead.
    const aiSystem = await db.aiSystem.findFirst({
      where: { id: aiSystemId, organizationId },
      select: { riskCategory: true, purpose: true, description: true, provider: true },
    });
    if (!aiSystem) {
      throw new NotFoundException(
        `AI System ${aiSystemId} not found in organization ${organizationId}`,
      );
    }

    if (aiSystem.riskCategory !== 'high_risk') {
      throw new BadRequestException(
        `Annex IV technical documentation is required for high-risk AI systems (Art. 11). This system is classified "${aiSystem.riskCategory}". Classify it as high-risk first, or leave the technical file empty if the classification is correct.`,
      );
    }

    const missing: string[] = [];
    if (!aiSystem.purpose?.trim()) missing.push('intended purpose');
    if (!aiSystem.description?.trim()) missing.push('description');
    if (!aiSystem.provider?.trim()) missing.push('provider');

    if (missing.length > 0) {
      throw new BadRequestException(
        `Cannot draft the technical file without ${missing.join(', ')}. Annex IV §1 requires the intended purpose and the provider's identity, and the draft would otherwise be placeholders. Fill these in on the AI system first.`,
      );
    }

    const handle = await tasks.trigger('annex-iv-generator', {
      annexIvId: doc.id,
      aiSystemId,
      organizationId,
    });

    await db.annexIvDocument.update({
      where: { id: doc.id },
      data: {
        triggerRunId: handle.id,
        generationStartedAt: new Date(),
      },
    });

    this.logger.log(
      `Triggered annex-iv-generator for ${doc.id} → run ${handle.id}`,
    );

    return { runId: handle.id, annexIvId: doc.id };
  }

  /**
   * Polling endpoint for the UI. Returns a synthetic completed shape when
   * there's no in-flight run, mirroring the fria.service.getRunStatus
   * contract so the badge component can be shared verbatim across modules.
   */
  async getRunStatus(aiSystemId: string, organizationId: string) {
    const doc = await db.annexIvDocument.findFirst({
      where: { aiSystemId, organizationId },
      select: {
        id: true,
        triggerRunId: true,
        generationStartedAt: true,
        llmDraftedAt: true,
      },
    });

    if (!doc) {
      throw new NotFoundException(
        `AnnexIvDocument for AI system ${aiSystemId} not found in organization ${organizationId}`,
      );
    }

    if (!doc.triggerRunId) {
      return {
        isGenerating: false,
        isCompleted: true,
        isSuccess: !!doc.llmDraftedAt,
        runId: null,
        startedAt: doc.generationStartedAt,
        error: null,
      };
    }

    // A run older than this cannot still be legitimately in flight — the task
    // caps out far below it. Without this, a run that died without clearing
    // itself (hard crash, or a deploy evicting it mid-flight) leaves
    // triggerRunId set forever. The button's initial state is derived from that
    // field, so every page load restarts in "Generating…" and the user can
    // never retry. That is exactly what happened to a real document here: stuck
    // for 12 hours with no way out.
    const STALE_AFTER_MS = 30 * 60 * 1000;
    const startedAt = doc.generationStartedAt?.getTime() ?? 0;
    const isStale = startedAt > 0 && Date.now() - startedAt > STALE_AFTER_MS;

    /** Self-heal: drop the run pointer so the UI unblocks and a retry is possible. */
    const clearRun = async () => {
      await db.annexIvDocument.update({
        where: { id: doc.id },
        data: { triggerRunId: null },
      });
    };

    try {
      const run = await runs.retrieve(doc.triggerRunId);

      if (run.isCompleted || isStale) await clearRun();

      if (isStale && !run.isCompleted) {
        this.logger.warn(
          `Annex IV generation ${doc.triggerRunId} abandoned after ${Math.round((Date.now() - startedAt) / 60000)}m; clearing so the user can retry.`,
        );
        return {
          isGenerating: false,
          isCompleted: true,
          isSuccess: false,
          runId: doc.triggerRunId,
          startedAt: doc.generationStartedAt,
          error: 'Generation did not finish. Try again.',
        };
      }

      return {
        isGenerating: !run.isCompleted,
        isCompleted: run.isCompleted,
        isSuccess: run.isCompleted && run.isSuccess,
        runId: doc.triggerRunId,
        startedAt: doc.generationStartedAt,
        error:
          run.isCompleted && !run.isSuccess
            ? run.error?.message ?? 'Generation failed'
            : null,
      };
    } catch (err) {
      // Trigger.dev SDK rejects on unknown runId or transient API failures.
      // An unknown run is gone for good, so clear the pointer rather than
      // leaving the UI wedged on a run nobody can observe.
      this.logger.warn(
        `runs.retrieve failed for ${doc.triggerRunId}: ${err instanceof Error ? err.message : String(err)}`,
      );
      await clearRun();
      return {
        isGenerating: false,
        isCompleted: true,
        isSuccess: !!doc.llmDraftedAt,
        runId: doc.triggerRunId,
        startedAt: doc.generationStartedAt,
        error: null,
      };
    }
  }

  private hasSectionEdits(dto: UpdateAnnexIvDto): boolean {
    return SECTION_FIELDS.some((f) => dto[f] !== undefined);
  }

  /**
   * Fetch model metadata from an external registry and merge into the
   * AnnexIvDocument. Non-destructive by default: user edits in a section
   * are preserved (we only set fields that are currently null/undefined).
   * Set `force: true` to overwrite.
   */
  async syncFromConnector(
    aiSystemId: string,
    organizationId: string,
    params: {
      source: AnnexIvConnectorSource;
      entityId: string;
      force?: boolean;
      // MLflow-specific
      serverUrl?: string;
      bearerToken?: string;
      // GitHub-specific
      githubToken?: string;
    },
  ): Promise<{ document: Awaited<ReturnType<typeof this.getOrCreate>>; result: ConnectorResult }> {
    const doc = await this.getOrCreate(aiSystemId, organizationId);

    if (doc.status === AnnexIvStatus.archived) {
      throw new BadRequestException('Cannot sync into an archived Annex IV document.');
    }
    if (doc.status === AnnexIvStatus.complete && !params.force) {
      throw new BadRequestException(
        'Cannot sync into a complete Annex IV document. Transition to needs_update first, or pass { force: true }.',
      );
    }

    const result = await this.runConnector(params);

    const data: Prisma.AnnexIvDocumentUpdateInput = {};
    let edited = false;

    for (const field of SECTION_FIELDS) {
      const incoming = (result.patch as Record<string, unknown>)[field] as
        | Record<string, unknown>
        | undefined;
      if (!incoming) continue;
      const existing = (doc as unknown as Record<string, unknown>)[field] as
        | Record<string, unknown>
        | null;
      const merged = this.mergeSection(existing, incoming, params.force ?? false);
      if (merged !== existing) {
        (data as Record<string, unknown>)[field] = merged as Prisma.InputJsonValue;
        edited = true;
      }
    }

    // Root-field updates (gitRepoUrl, gitCommitSha) — same non-destructive
    // semantics: only set when existing is null OR force is true.
    if (result.rootFields) {
      for (const key of ['gitRepoUrl', 'gitCommitSha'] as const) {
        const incoming = result.rootFields[key];
        if (incoming === undefined) continue;
        const existing = (doc as unknown as Record<string, unknown>)[key] as
          | string
          | null;
        if (existing == null || params.force) {
          if (existing !== incoming) {
            (data as Record<string, unknown>)[key] = incoming;
            edited = true;
          }
        }
      }
    }

    if (edited) data.version = { increment: 1 };

    // A successful reach to the source re-verifies every section the connector
    // reports on, whether or not the content changed. "We checked and it is
    // still the same" is exactly as much evidence of currency as "we checked
    // and updated it" — and without this, a stable model would drift to stale
    // purely for not changing.
    const touchedSections = SECTION_FIELDS.filter(
      (field) => (result.patch as Record<string, unknown>)[field] !== undefined,
    ) as AnnexIvSectionKey[];

    if (touchedSections.length > 0) {
      data.sectionFreshness = markVerified(
        doc.sectionFreshness as SectionFreshnessMap | null,
        touchedSections,
        `connector:${params.source}`,
        new Date(),
      ) as Prisma.InputJsonValue;
    }

    const document = await db.annexIvDocument.update({
      where: { id: doc.id },
      data,
    });

    this.logger.log(
      `Synced ${params.source}:${params.entityId} into Annex IV ${doc.id} (${edited ? 'updated' : 'no changes'})`,
    );

    return { document, result };
  }

  /**
   * Freshness report for the technical file.
   *
   * Sections invalidated by unreviewed changes are folded in, so the report
   * answers "is this file currently trustworthy?" rather than merely "when was
   * it last touched?". This is where a lone git commit — deliberately rated
   * `minor` by the change ledger to avoid alert fatigue — becomes visible: it
   * does not raise an alert, but it does stop the affected sections from
   * claiming currency until someone re-verifies them.
   */
  async getFreshness(aiSystemId: string, organizationId: string) {
    await this.assertModule(organizationId);
    const doc = await this.getOrCreate(aiSystemId, organizationId);

    const unreviewed = await db.aiSystemChangeLog.findMany({
      where: { aiSystemId, organizationId, reviewedAt: null },
      select: { triggeredBy: true, changedAt: true },
      orderBy: { changedAt: 'desc' },
      take: 200,
    });

    const invalidated = sectionsInvalidatedBy(unreviewed.flatMap((e) => e.triggeredBy));

    const sections = extractSections(
      doc as Partial<Record<AnnexIvSectionKey, unknown>>,
    );
    const populated = ANNEX_IV_SECTIONS.filter((key) => {
      const value = sections[key];
      if (value === null || value === undefined) return false;
      if (typeof value === 'object' && Object.keys(value as object).length === 0) return false;
      return true;
    });

    return computeFreshness({
      freshness: doc.sectionFreshness as SectionFreshnessMap | null,
      policyDays: doc.freshnessPolicyDays,
      now: new Date(),
      invalidated,
      // Report on populated sections only: an empty section is a completeness
      // problem (surfaced on seal), not a freshness problem.
      populatedSections: populated,
    });
  }

  private runConnector(params: {
    source: AnnexIvConnectorSource;
    entityId: string;
    serverUrl?: string;
    bearerToken?: string;
    githubToken?: string;
  }): Promise<ConnectorResult> {
    switch (params.source) {
      case 'huggingface':
        return this.huggingFace.fetchModelMetadata(params.entityId);
      case 'mlflow': {
        if (!params.serverUrl) {
          throw new BadRequestException(
            'MLflow sync requires "serverUrl" in the request body.',
          );
        }
        const config: MlflowConfig = {
          serverUrl: params.serverUrl,
          bearerToken: params.bearerToken,
        };
        return this.mlflow.fetchModelMetadata(params.entityId, config);
      }
      case 'github': {
        const config: GithubConfig = {
          token: params.githubToken,
        };
        return this.github.fetchModelMetadata(params.entityId, config);
      }
      case 'sagemaker':
      case 'vertex_ai':
        throw new BadRequestException(
          `Connector for source "${params.source}" is not yet implemented`,
        );
      default:
        throw new BadRequestException(
          `Unknown connector source: ${params.source}`,
        );
    }
  }

  /**
   * Merge an incoming section patch into the existing section blob.
   * Non-destructive: preserves user edits. With `force: true`, the
   * incoming patch overwrites existing fields.
   *
   * Field-level granularity, not object-level — we want to merge
   * `{ intendedPurpose: "user wrote this" }` with
   * `{ providerName: "from HF" }` into both fields preserved.
   */
  private mergeSection(
    existing: Record<string, unknown> | null,
    incoming: Record<string, unknown>,
    force: boolean,
  ): Record<string, unknown> {
    if (!existing) return { ...incoming };
    const merged = { ...existing };
    let changed = false;
    for (const [key, value] of Object.entries(incoming)) {
      if (force || merged[key] === undefined || merged[key] === null) {
        if (merged[key] !== value) {
          merged[key] = value;
          changed = true;
        }
      }
    }
    return changed ? merged : existing;
  }
}
