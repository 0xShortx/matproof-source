import {
  Body,
  Controller,
  Delete,
  Get,
  Header,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Res,
  StreamableFile,
  UseGuards,
} from '@nestjs/common';
import type { Response } from 'express';
import {
  ApiBody,
  ApiHeader,
  ApiOperation,
  ApiParam,
  ApiResponse,
  ApiSecurity,
  ApiTags,
} from '@nestjs/swagger';
import { AuthContext, OrganizationId } from '../auth/auth-context.decorator';
import type { AuthContext as AuthContextType } from '../auth/types';
import { HybridAuthGuard } from '../auth/hybrid-auth.guard';
import { PermissionGuard } from '../auth/permission.guard';
import { RequirePermission } from '../auth/require-permission.decorator';
import { AnnexIvService } from './annex-iv.service';
import { GenerateArtefactDto } from './dto/generate-artefact.dto';
import { SealAnnexIvDto } from './dto/seal-annex-iv.dto';
import { UpsertConnectorConfigDto } from './dto/upsert-connector-config.dto';
import { SyncFromConnectorDto } from './dto/sync-from-connector.dto';
import { UpdateAnnexIvDto } from './dto/update-annex-iv.dto';

@ApiTags('Annex IV — EU AI Act Art. 11 technical documentation')
@Controller({ path: 'ai-systems/:aiSystemId/annex-iv', version: '1' })
@UseGuards(HybridAuthGuard, PermissionGuard)
@ApiSecurity('apikey')
@ApiHeader({
  name: 'X-Organization-Id',
  description: 'Organization ID (required for session auth, optional for API key auth)',
  required: false,
})
export class AnnexIvController {
  constructor(private readonly annexIvService: AnnexIvService) {}

  @Get()
  @RequirePermission('finding', 'read')
  @ApiOperation({
    summary: 'Get (or bootstrap) the Annex IV technical-doc for an AI system',
    description:
      "Annex IV technical file per Art. 11. 1:1 with AiSystem — opens an empty draft on first read so the wizard can immediately PATCH sections.",
  })
  @ApiParam({ name: 'aiSystemId', description: 'AI System ID' })
  @ApiResponse({ status: 200, description: 'AnnexIvDocument row' })
  @ApiResponse({ status: 404, description: 'AI System not found in organization' })
  async get(
    @Param('aiSystemId') aiSystemId: string,
    @OrganizationId() organizationId: string,
  ) {
    return this.annexIvService.getOrCreate(aiSystemId, organizationId);
  }

  @Patch()
  @RequirePermission('finding', 'update')
  @ApiOperation({
    summary: 'Update Annex IV section(s) or lifecycle status',
    description:
      'Partial update: pass only the section JSON columns you want to overwrite. Edits blocked once status is complete (transition to needs_update first) or archived. Section edits bump the document version.',
  })
  @ApiParam({ name: 'aiSystemId', description: 'AI System ID' })
  @ApiBody({ type: UpdateAnnexIvDto })
  @ApiResponse({ status: 200, description: 'Updated AnnexIvDocument row' })
  @ApiResponse({ status: 400, description: 'Status disallows edits' })
  async update(
    @Param('aiSystemId') aiSystemId: string,
    @Body() dto: UpdateAnnexIvDto,
    @OrganizationId() organizationId: string,
  ) {
    return this.annexIvService.update(aiSystemId, organizationId, dto);
  }

  @Post('sync')
  @RequirePermission('finding', 'update')
  @ApiOperation({
    summary: 'Sync Annex IV sections from an external model registry',
    description:
      'Fetches metadata from the named registry (HuggingFace today; MLflow / SageMaker / Vertex AI / GitHub return 400 — implementation pending) and merges into the document. Non-destructive by default: existing field values are preserved. Pass `force: true` to overwrite. Section edits bump the document version.',
  })
  @ApiParam({ name: "aiSystemId", description: "AI System ID" })
  @ApiBody({ type: SyncFromConnectorDto })
  @ApiResponse({ status: 200, description: 'Updated document + raw connector result for audit' })
  @ApiResponse({ status: 400, description: 'Unknown source / not found / status disallows sync' })
  async sync(
    @Param('aiSystemId') aiSystemId: string,
    @Body() dto: SyncFromConnectorDto,
    @OrganizationId() organizationId: string,
  ) {
    return this.annexIvService.syncFromConnector(aiSystemId, organizationId, {
      source: dto.source,
      entityId: dto.entityId,
      force: dto.force,
      serverUrl: dto.serverUrl,
      bearerToken: dto.bearerToken,
      githubToken: dto.githubToken,
    });
  }

  @Post('generate-draft')
  @RequirePermission('finding', 'update')
  @ApiOperation({
    summary: 'Kick off the annex-iv-generator Trigger.dev task',
    description:
      'Fires `annex-iv-generator` against the current AiSystem + AnnexIvDocument. Returns the runId immediately; the UI polls `/run-status` to know when the 9 section columns are repopulated.',
  })
  @ApiParam({ name: 'aiSystemId', description: 'AI System ID' })
  @ApiResponse({
    status: 200,
    description: 'Trigger.dev runId + annexIvDocumentId',
  })
  @ApiResponse({ status: 400, description: 'Document is archived' })
  async generateDraft(
    @Param('aiSystemId') aiSystemId: string,
    @OrganizationId() organizationId: string,
  ) {
    return this.annexIvService.generateDraft(aiSystemId, organizationId);
  }

  @Get('run-status')
  @RequirePermission('finding', 'read')
  @ApiOperation({
    summary: 'Poll the live generation status for the Annex IV draft',
    description:
      'Returns `isGenerating / isCompleted / isSuccess / error` derived from the active `triggerRunId`. Use this to drive the polling badge in the UI (same pattern as FRIA + conformity-checklist).',
  })
  @ApiParam({ name: 'aiSystemId', description: 'AI System ID' })
  @ApiResponse({ status: 200, description: 'Generation status' })
  async getRunStatus(
    @Param('aiSystemId') aiSystemId: string,
    @OrganizationId() organizationId: string,
  ) {
    return this.annexIvService.getRunStatus(aiSystemId, organizationId);
  }

  @Post('seal')
  @RequirePermission('finding', 'update')
  @ApiOperation({
    summary: 'Seal the working draft into an immutable version',
    description:
      'Snapshots Annex IV §1-§9 plus the AI BOM, hashes them (sha256 over a canonical serialisation) and stores the result as a version that is never mutated. This is the artifact to hand a notified body or produce on an Art. 74 request from a market surveillance authority. Sealing resolves a pending `needs_update`. Returns the version plus any empty sections, so the caller can see the file was sealed with gaps.',
  })
  @ApiParam({ name: 'aiSystemId', description: 'AI System ID' })
  @ApiBody({ type: SealAnnexIvDto })
  @ApiResponse({ status: 201, description: 'Sealed version + emptySections[]' })
  @ApiResponse({
    status: 400,
    description: 'Document is archived, or unchanged since the last version (pass force)',
  })
  async seal(
    @Param('aiSystemId') aiSystemId: string,
    @Body() dto: SealAnnexIvDto,
    @OrganizationId() organizationId: string,
    @AuthContext() authContext: AuthContextType,
  ) {
    return this.annexIvService.seal(aiSystemId, organizationId, {
      reason: dto.reason,
      versionLabel: dto.versionLabel,
      force: dto.force,
      sealedById: authContext.memberId,
    });
  }

  @Post('art9-risk-file')
  @RequirePermission('finding', 'update')
  @ApiOperation({
    summary: 'Generate the Art. 9 risk management file',
    description:
      'Maps the risks linked to this system onto the clause structure Art. 9 actually enumerates — 9(2)(a)-(d) identification through measures, the 9(5) elimination/mitigation/information hierarchy, residual-risk position, and the 9(9) vulnerable-groups consideration — and reports where the mapping comes up empty. Pass `persist: true` to write the result into Annex IV §5; off by default so generating a view never silently overwrites an author\'s work.',
  })
  @ApiParam({ name: 'aiSystemId', description: 'AI System ID' })
  @ApiResponse({ status: 201, description: 'Art. 9 risk file + gap list + completeness' })
  @ApiResponse({ status: 404, description: 'AI System not found in organization' })
  async generateArt9RiskFile(
    @Param('aiSystemId') aiSystemId: string,
    @Body() dto: GenerateArtefactDto,
    @OrganizationId() organizationId: string,
  ) {
    return this.annexIvService.generateArt9RiskFile(aiSystemId, organizationId, {
      persist: dto.persist,
    });
  }

  @Post('art12-logging-spec')
  @RequirePermission('finding', 'update')
  @ApiOperation({
    summary: 'Generate the Art. 12 automatic-logging specification',
    description:
      'Produces the logging specification a provider needs going into a conformity assessment: which events must be recorded and under which clause, the Art. 19 six-month retention floor, and the parallel Art. 26(6) deployer duty. Systems categorised under Annex III point 1 (biometrics) additionally get the Art. 12(3) minimum set, with the point 1(a) scope question surfaced rather than assumed. Pass `persist: true` to write it into Annex IV §3.',
  })
  @ApiParam({ name: 'aiSystemId', description: 'AI System ID' })
  @ApiResponse({ status: 201, description: 'Logging specification + gap list' })
  @ApiResponse({
    status: 400,
    description: 'persist requested for a system that is not classified high-risk',
  })
  async generateArt12LoggingSpec(
    @Param('aiSystemId') aiSystemId: string,
    @Body() dto: GenerateArtefactDto,
    @OrganizationId() organizationId: string,
  ) {
    return this.annexIvService.generateArt12LoggingSpec(aiSystemId, organizationId, {
      persist: dto.persist,
    });
  }

  @Get('connector-configs')
  @RequirePermission('finding', 'read')
  @ApiOperation({
    summary: 'List persisted connector configs for this system',
    description:
      'Credentials are never returned — each config reports `hasCredential` instead. Also carries the sync cursor and last-failure detail so a broken connector is visible rather than silently quiet.',
  })
  @ApiParam({ name: 'aiSystemId', description: 'AI System ID' })
  @ApiResponse({ status: 200, description: 'Connector configs (credentials redacted)' })
  async listConnectorConfigs(
    @Param('aiSystemId') aiSystemId: string,
    @OrganizationId() organizationId: string,
  ) {
    return this.annexIvService.listConnectorConfigs(aiSystemId, organizationId);
  }

  @Post('connector-configs')
  @RequirePermission('finding', 'update')
  @ApiOperation({
    summary: 'Create or update a connector config',
    description:
      'One config per source per AI system. `credential` is encrypted at rest (AES-256-GCM) and never returned: omit it to leave a stored credential unchanged, pass an empty string to clear it. A new or re-pointed config is queued to sync on the next hourly run.',
  })
  @ApiParam({ name: 'aiSystemId', description: 'AI System ID' })
  @ApiBody({ type: UpsertConnectorConfigDto })
  @ApiResponse({ status: 201, description: 'Saved config (credential redacted)' })
  @ApiResponse({ status: 400, description: 'Missing serverUrl for an MLflow config' })
  async upsertConnectorConfig(
    @Param('aiSystemId') aiSystemId: string,
    @Body() dto: UpsertConnectorConfigDto,
    @OrganizationId() organizationId: string,
  ) {
    return this.annexIvService.upsertConnectorConfig(aiSystemId, organizationId, dto);
  }

  @Post('connector-configs/:source/sync')
  @RequirePermission('finding', 'update')
  @ApiOperation({
    summary: 'Run a saved connector config now',
    description:
      'Runs the saved config immediately instead of waiting for the hourly schedule, using the stored credential. Executes the same code path as the unattended run, so a manual sync cannot produce a different result. Resets the failure backoff. Unlike the scheduled run, a failure is surfaced (400) rather than recorded quietly — someone is waiting on it.',
  })
  @ApiParam({ name: 'aiSystemId', description: 'AI System ID' })
  @ApiParam({ name: 'source', description: 'Connector source (huggingface | mlflow | github)' })
  @ApiResponse({ status: 201, description: 'Sync result: whether anything changed' })
  @ApiResponse({ status: 400, description: 'Sync failed' })
  @ApiResponse({ status: 404, description: 'No config for that source' })
  async syncConnectorNow(
    @Param('aiSystemId') aiSystemId: string,
    @Param('source') source: string,
    @OrganizationId() organizationId: string,
  ) {
    return this.annexIvService.syncConnectorNow(aiSystemId, organizationId, source);
  }

  @Delete('connector-configs/:source')
  @RequirePermission('finding', 'update')
  @ApiOperation({
    summary: 'Delete a connector config',
    description:
      'Stops unattended syncing from this source. The sections it was verifying will age into stale — use `enabled: false` instead if the pause is temporary.',
  })
  @ApiParam({ name: 'aiSystemId', description: 'AI System ID' })
  @ApiParam({ name: 'source', description: 'Connector source (huggingface | mlflow | github)' })
  @ApiResponse({ status: 200, description: 'Deleted' })
  @ApiResponse({ status: 404, description: 'No config for that source' })
  async deleteConnectorConfig(
    @Param('aiSystemId') aiSystemId: string,
    @Param('source') source: string,
    @OrganizationId() organizationId: string,
  ) {
    return this.annexIvService.deleteConnectorConfig(aiSystemId, organizationId, source);
  }

  @Get('freshness')
  @RequirePermission('finding', 'read')
  @ApiOperation({
    summary: 'Per-section evidence freshness for the technical file',
    description:
      'Art. 11 requires the documentation to be kept up to date across the lifecycle — a claim about each section\'s evidence, not about the document row. Returns per-section status (fresh / stale / never_verified / invalidated), an age in days, and a 0..1 score. Sections put in doubt by unreviewed changes come back `invalidated` even if recently verified.',
  })
  @ApiParam({ name: 'aiSystemId', description: 'AI System ID' })
  @ApiResponse({ status: 200, description: 'Freshness report' })
  async getFreshness(
    @Param('aiSystemId') aiSystemId: string,
    @OrganizationId() organizationId: string,
  ) {
    return this.annexIvService.getFreshness(aiSystemId, organizationId);
  }

  @Get('versions')
  @RequirePermission('finding', 'read')
  @ApiOperation({
    summary: 'List sealed versions, newest first',
    description:
      'Metadata only — content hash, seal date, label and reason. Fetch a specific version to get its snapshot.',
  })
  @ApiParam({ name: 'aiSystemId', description: 'AI System ID' })
  @ApiResponse({ status: 200, description: 'Version metadata, newest first' })
  async listVersions(
    @Param('aiSystemId') aiSystemId: string,
    @OrganizationId() organizationId: string,
  ) {
    return this.annexIvService.listVersions(aiSystemId, organizationId);
  }

  @Post('versions/:versionNumber/pdf')
  @RequirePermission('finding', 'update')
  @ApiOperation({
    summary: 'Archive a sealed version PDF to S3',
    description:
      'Renders the sealed snapshot and stores it, returning the S3 key — for attaching the document to conformity-assessment evidence, which is keyed by S3 object. To simply download the file, use GET on this path instead; it needs no prior archive step. Cached: a second call returns the existing key. Refuses a version that fails its own integrity check — printing a hash is a claim, and rendering a tampered record under that claim would be worse than refusing.',
  })
  @ApiParam({ name: 'aiSystemId', description: 'AI System ID' })
  @ApiParam({ name: 'versionNumber', description: 'Version number (1-based)' })
  @ApiResponse({ status: 201, description: 'S3 key of the rendered PDF' })
  @ApiResponse({ status: 400, description: 'Version failed integrity verification' })
  @ApiResponse({ status: 404, description: 'Version not found' })
  async renderVersionPdf(
    @Param('aiSystemId') aiSystemId: string,
    @Param('versionNumber', ParseIntPipe) versionNumber: number,
    @OrganizationId() organizationId: string,
  ) {
    return this.annexIvService.renderVersionPdf(
      aiSystemId,
      organizationId,
      versionNumber,
    );
  }

  @Get('versions/:versionNumber/pdf')
  @Header('Content-Type', 'application/pdf')
  @RequirePermission('finding', 'read')
  @ApiOperation({
    summary: 'Download a sealed version as PDF',
    description:
      'Streams the sealed snapshot as a document, with the SHA-256 content hash on the cover page. Renders on the fly if not already rendered — the stored export is a cache, not a precondition. Refuses a version that fails integrity verification.',
  })
  @ApiParam({ name: 'aiSystemId', description: 'AI System ID' })
  @ApiParam({ name: 'versionNumber', description: 'Version number (1-based)' })
  @ApiResponse({ status: 200, description: 'application/pdf stream' })
  @ApiResponse({ status: 400, description: 'Version failed integrity verification' })
  async downloadVersionPdf(
    @Param('aiSystemId') aiSystemId: string,
    @Param('versionNumber', ParseIntPipe) versionNumber: number,
    @OrganizationId() organizationId: string,
    @Res({ passthrough: true }) res: Response,
  ): Promise<StreamableFile> {
    const { filename, bytes } = await this.annexIvService.exportVersionPdf(
      aiSystemId,
      organizationId,
      versionNumber,
    );
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.setHeader('Content-Length', String(bytes.length));
    return new StreamableFile(bytes);
  }

  @Get('versions/:versionNumber')
  @RequirePermission('finding', 'read')
  @ApiOperation({
    summary: 'Get one sealed version, with its integrity re-verified',
    description:
      'Returns the full §1-§9 snapshot and AI BOM as sealed, plus an `integrity` result: the stored hash re-computed against the stored content. `integrity.valid: false` means the row was modified after sealing.',
  })
  @ApiParam({ name: 'aiSystemId', description: 'AI System ID' })
  @ApiParam({ name: 'versionNumber', description: 'Version number (1-based)' })
  @ApiResponse({ status: 200, description: 'Sealed snapshot + integrity result' })
  @ApiResponse({ status: 404, description: 'Version not found' })
  async getVersion(
    @Param('aiSystemId') aiSystemId: string,
    @Param('versionNumber', ParseIntPipe) versionNumber: number,
    @OrganizationId() organizationId: string,
  ) {
    return this.annexIvService.getVersion(aiSystemId, organizationId, versionNumber);
  }
}

@ApiTags('Annex IV — AI BOM (Bill of Materials)')
@Controller({ path: 'ai-systems/:aiSystemId/ai-bom', version: '1' })
@UseGuards(HybridAuthGuard, PermissionGuard)
@ApiSecurity('apikey')
@ApiHeader({
  name: 'X-Organization-Id',
  description: 'Organization ID (required for session auth, optional for API key auth)',
  required: false,
})
export class AiBomController {
  constructor(private readonly annexIvService: AnnexIvService) {}

  @Get()
  @RequirePermission('finding', 'read')
  @ApiOperation({
    summary: 'Generate the AI BOM (Bill of Materials) for an AI system',
    description:
      'Machine-readable JSON-LD inventory of the AI system: foundation models, datasets, dependencies, risk classification, conformity status, and source-code references. Regenerated on every read and cached on the Annex IV document.',
  })
  @ApiParam({ name: 'aiSystemId', description: 'AI System ID' })
  @ApiResponse({
    status: 200,
    description: 'AI BOM JSON-LD document',
    content: { 'application/ld+json': {} },
  })
  async generate(
    @Param('aiSystemId') aiSystemId: string,
    @OrganizationId() organizationId: string,
  ) {
    return this.annexIvService.generateAndCacheAiBom(
      aiSystemId,
      organizationId,
    );
  }
}
