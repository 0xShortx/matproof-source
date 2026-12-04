import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { db } from '@matproof/db';
import { format } from 'date-fns';
import { configure as configureStringify } from 'safe-stable-stringify';
import {
  BundleBuilder,
  renderReadme,
  sha256Hex,
  VERIFY_SCRIPT,
} from '../../evidence-bundles';
import { BundleSignerService } from '../../evidence-bundles/bundle-signer.service';
import { EvidenceBundlesService } from '../../evidence-bundles/evidence-bundles.service';
import {
  EvidenceArtifactsService,
  MAX_ARTIFACT_BYTES,
} from './evidence-artifacts.service';
import type { BundleScope } from '../../evidence-bundles/bundle-manifest.types';
import type {
  TaskEvidenceSummary,
  EvidenceBundleResult,
  EvidenceFileResult,
  NormalizedAutomation,
} from './evidence-export.types';
import { buildTaskEvidenceSummary } from './evidence-normalizer';
import {
  generateAutomationPDF,
  generateTaskSummaryPDF,
  sanitizeFilename,
} from './evidence-pdf-generator';
import { redactSensitiveData } from './evidence-redaction';

/**
 * Deterministic JSON. Two exports of unchanged evidence must produce the same
 * bytes, otherwise every re-export looks like a change in the bundle manifest.
 */
const safeStringify = configureStringify({
  bigint: true,
  circularValue: '[Circular]',
  deterministic: true,
});

@Injectable()
export class EvidenceExportService {
  private readonly logger = new Logger(EvidenceExportService.name);

  constructor(
    private readonly signer: BundleSignerService,
    private readonly bundles: EvidenceBundlesService,
    private readonly artifacts: EvidenceArtifactsService,
  ) {}

  /**
   * Get task evidence summary with all automation runs
   */
  async getTaskEvidenceSummary(
    organizationId: string,
    taskId: string,
    exportedAt: Date = new Date(),
  ): Promise<TaskEvidenceSummary> {
    this.logger.log('Building task evidence summary', {
      organizationId,
      taskId,
    });
    // Get task with organization
    const task = await db.task.findFirst({
      where: {
        id: taskId,
        organizationId,
      },
      include: {
        organization: {
          select: { name: true },
        },
      },
    });

    if (!task) {
      throw new NotFoundException('Task not found');
    }

    // Get app automation runs (integration check runs). Self-heal: exclude
    // HELD (`inconclusive`) runs — an our-side/transient error must never
    // surface as compliance evidence.
    const appAutomationRuns = await db.integrationCheckRun.findMany({
      where: { taskId, status: { not: 'inconclusive' } },
      include: {
        results: true,
        connection: {
          include: {
            provider: true,
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    // Get custom automation runs (evidence automation runs)
    // Only include published runs (version !== null), exclude draft runs
    const customAutomationRuns = await db.evidenceAutomationRun.findMany({
      where: {
        evidenceAutomation: {
          taskId,
        },
        version: { not: null },
      },
      include: {
        evidenceAutomation: {
          select: {
            id: true,
            name: true,
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    const summary = buildTaskEvidenceSummary({
      taskId: task.id,
      taskTitle: task.title,
      organizationId,
      organizationName: task.organization.name,
      appAutomationRuns: appAutomationRuns.map((run) => {
        const typedRun = run as typeof run & {
          connection: { provider?: { slug: string; name: string } | null };
          results: Array<{
            id: string;
            passed: boolean;
            resourceType: string;
            resourceId: string;
            title: string;
            description: string | null;
            severity: string | null;
            remediation: string | null;
            evidence: unknown;
            collectedAt: Date;
          }>;
        };
        return {
          id: run.id,
          checkId: run.checkId,
          checkName: run.checkName,
          status: run.status,
          startedAt: run.startedAt,
          completedAt: run.completedAt,
          durationMs: run.durationMs,
          totalChecked: run.totalChecked,
          passedCount: run.passedCount,
          failedCount: run.failedCount,
          errorMessage: run.errorMessage,
          logs: run.logs,
          createdAt: run.createdAt,
          connection: {
            provider: typedRun.connection.provider
              ? {
                  slug: typedRun.connection.provider.slug,
                  name: typedRun.connection.provider.name,
                }
              : undefined,
          },
          results: typedRun.results.map((r) => ({
            id: r.id,
            passed: r.passed,
            resourceType: r.resourceType,
            resourceId: r.resourceId,
            title: r.title,
            description: r.description,
            severity: r.severity,
            remediation: r.remediation,
            evidence: r.evidence,
            collectedAt: r.collectedAt,
          })),
        };
      }),
      customAutomationRuns: customAutomationRuns.map((run) => {
        const typedRun = run as typeof run & {
          evidenceAutomation: { id: string; name: string };
        };
        return {
          id: run.id,
          status: run.status,
          startedAt: run.startedAt,
          completedAt: run.completedAt,
          runDuration: run.runDuration,
          success: run.success,
          error: run.error,
          logs: run.logs,
          output: run.output,
          evaluationStatus: run.evaluationStatus,
          evaluationReason: run.evaluationReason,
          createdAt: run.createdAt,
          evidenceAutomation: {
            id: typedRun.evidenceAutomation.id,
            name: typedRun.evidenceAutomation.name,
          },
        };
      }),
    });

    // One timestamp for the whole bundle. Every PDF is stamped with it, so
    // re-exporting unchanged evidence at the same instant reproduces the same
    // bytes and the manifest stays comparable.
    summary.exportedAt = exportedAt;

    this.logger.log('Task evidence summary built', {
      organizationId,
      taskId,
      appRuns: appAutomationRuns.length,
      customRuns: customAutomationRuns.length,
      automations: summary.automations.length,
    });

    return summary;
  }

  /**
   * Export a single automation's evidence as PDF
   */
  async exportAutomationPDF(
    organizationId: string,
    taskId: string,
    automationId: string,
  ): Promise<EvidenceFileResult> {
    const exportedAt = new Date();
    const summary = await this.getTaskEvidenceSummary(
      organizationId,
      taskId,
      exportedAt,
    );

    const automation = summary.automations.find((a) => a.id === automationId);

    if (!automation) {
      throw new NotFoundException('Automation not found');
    }

    const pdfBuffer = generateAutomationPDF(automation, {
      organizationName: summary.organizationName,
      taskTitle: summary.taskTitle,
      exportedAt,
    });

    this.logger.log('Automation evidence PDF generated', {
      organizationId,
      taskId,
      automationId,
      runs: automation.runs.length,
      pdfBytes: pdfBuffer.length,
    });

    const filename = `${sanitizeFilename(summary.organizationName)}_${sanitizeFilename(automation.name)}_evidence_${format(exportedAt, 'yyyy-MM-dd')}.pdf`;

    return {
      fileBuffer: pdfBuffer,
      mimeType: 'application/pdf',
      filename,
    };
  }

  /**
   * Export all evidence for a task as a Sealed Evidence Bundle.
   */
  async exportTaskEvidenceZip(
    organizationId: string,
    taskId: string,
    options: { includeRawJson?: boolean } = {},
  ): Promise<EvidenceBundleResult> {
    const exportedAt = new Date();
    const summary = await this.getTaskEvidenceSummary(
      organizationId,
      taskId,
      exportedAt,
    );
    const heldRuns = await this.countHeldRuns(organizationId, taskId);

    const builder = new BundleBuilder({ entryDate: exportedAt });

    await builder.add('reports/00-summary.pdf', generateTaskSummaryPDF(summary), {
      kind: 'report',
      source: { type: 'generated', id: summary.taskId },
      contentSha256: this.summaryContentDigest(summary),
    });

    for (const automation of summary.automations) {
      await this.addAutomation(builder, summary, automation, options);
    }

    return this.finish(builder, {
      exportedAt,
      organization: { id: organizationId, name: summary.organizationName },
      scope: {
        kind: 'task',
        taskId: summary.taskId,
        taskTitle: summary.taskTitle,
        taskCount: 1,
        automationCount: summary.automations.length,
        redacted: !!options.includeRawJson,
        heldRuns,
      },
      filename: `${sanitizeFilename(summary.organizationName)}_${sanitizeFilename(summary.taskTitle)}_evidence_${format(exportedAt, 'yyyy-MM-dd')}.zip`,
      logContext: { organizationId, taskId },
    });
  }

  /**
   * Export all evidence for an organization (auditor bulk export)
   */
  async exportOrganizationEvidenceZip(
    organizationId: string,
    options: { includeRawJson?: boolean } = {},
  ): Promise<EvidenceBundleResult> {
    const exportedAt = new Date();

    const organization = await db.organization.findUnique({
      where: { id: organizationId },
      select: { name: true },
    });

    if (!organization) {
      throw new NotFoundException('Organization not found');
    }

    // Get all tasks with automation runs (only count published runs for custom automations)
    const tasksWithRuns = await db.task.findMany({
      where: {
        organizationId,
        OR: [
          {
            // Only count non-held runs — a task whose only run is a self-heal
            // hold has no customer-facing evidence yet.
            integrationCheckRuns: {
              some: { status: { not: 'inconclusive' } },
            },
          },
          {
            evidenceAutomations: {
              some: {
                runs: {
                  some: { version: { not: null } },
                },
              },
            },
          },
        ],
      },
      select: {
        id: true,
        title: true,
      },
      orderBy: { title: 'asc' },
    });

    // An organisation can hold real evidence and have run no automations at
    // all — uploaded files, published policies, submitted forms. Before this
    // check existed the export 404'd for exactly that case and told the
    // customer they had no evidence, while their files sat in storage.
    const hasArtifacts = await this.artifacts.hasArtifacts(organizationId);

    if (tasksWithRuns.length === 0 && !hasArtifacts) {
      throw new NotFoundException('No tasks with evidence found');
    }

    const heldRuns = await this.countHeldRuns(organizationId);
    const builder = new BundleBuilder({ entryDate: exportedAt });
    let automationCount = 0;
    let exportedTasks = 0;

    for (const task of tasksWithRuns) {
      try {
        const summary = await this.getTaskEvidenceSummary(
          organizationId,
          task.id,
          exportedAt,
        );

        if (summary.automations.length === 0) {
          continue;
        }

        // The short id suffix keeps two tasks apart when their titles sanitize
        // to the same string.
        const taskFolder = `${sanitizeFilename(task.title)}-${task.id.slice(-8)}`;

        await builder.add(
          `reports/${taskFolder}/00-summary.pdf`,
          generateTaskSummaryPDF(summary),
          {
            kind: 'report',
            source: { type: 'generated', id: task.id },
            contentSha256: this.summaryContentDigest(summary),
          },
        );

        for (const automation of summary.automations) {
          await this.addAutomation(builder, summary, automation, options, taskFolder);
          automationCount += 1;
        }

        exportedTasks += 1;
      } catch (error) {
        this.logger.warn(`Failed to export task ${task.id}: ${error}`);
      }
    }

    const artifacts = await this.artifacts.collect(
      builder,
      organizationId,
      organization.name,
    );

    return this.finish(builder, {
      exportedAt,
      organization: { id: organizationId, name: organization.name },
      scope: {
        kind: 'organization',
        taskCount: exportedTasks,
        automationCount,
        redacted: !!options.includeRawJson,
        heldRuns,
        attachmentCount: artifacts.attachmentCount,
        policyCount: artifacts.policyCount,
        submissionCount: artifacts.submissionCount,
        truncated: artifacts.truncated,
        integrityWarnings: artifacts.warnings,
      },
      filename: `${sanitizeFilename(organization.name)}_all-evidence_${format(exportedAt, 'yyyy-MM-dd')}.zip`,
      logContext: { organizationId, tasks: tasksWithRuns.length },
    });
  }

  /**
   * Adds one automation's PDF, and its JSON when the caller asked for it.
   *
   * The PDF's `contentSha256` is computed from the automation data rather than
   * the PDF bytes. A PDF also carries the export timestamp, so its bytes change
   * on every export; the content digest is what makes two bundles comparable.
   */
  private async addAutomation(
    builder: BundleBuilder,
    summary: TaskEvidenceSummary,
    automation: NormalizedAutomation,
    options: { includeRawJson?: boolean },
    taskFolder?: string,
  ): Promise<void> {
    const prefix = automation.type === 'app_automation' ? 'app' : 'custom';
    const stem = `${prefix}-${sanitizeFilename(automation.name)}-${automation.id.slice(-8)}`;
    const dir = taskFolder ? `${taskFolder}/` : '';
    const payload = this.automationPayload(summary, automation);

    await builder.add(
      `reports/${dir}${stem}.pdf`,
      generateAutomationPDF(automation, {
        organizationName: summary.organizationName,
        taskTitle: summary.taskTitle,
        exportedAt: summary.exportedAt,
      }),
      {
        kind: 'report',
        source: { type: 'automation_run', id: automation.id },
        contentSha256: sha256Hex(safeStringify(payload) ?? '{}'),
      },
    );

    if (options.includeRawJson) {
      await builder.addJson(`data/${dir}${stem}.json`, payload, {
        kind: 'data',
        source: { type: 'automation_run', id: automation.id },
      });
    }
  }

  /**
   * The evidence behind one automation, with secrets removed and the export
   * timestamp left out so the digest depends only on the evidence itself.
   */
  private automationPayload(
    summary: TaskEvidenceSummary,
    automation: NormalizedAutomation,
  ): unknown {
    return redactSensitiveData({
      taskId: summary.taskId,
      automation: {
        id: automation.id,
        name: automation.name,
        type: automation.type,
        integrationName: automation.integrationName,
        totalRuns: automation.totalRuns,
        successfulRuns: automation.successfulRuns,
        failedRuns: automation.failedRuns,
        latestRunAt: automation.latestRunAt,
      },
      runs: automation.runs,
    });
  }

  private summaryContentDigest(summary: TaskEvidenceSummary): string {
    return sha256Hex(
      safeStringify({
        taskId: summary.taskId,
        taskTitle: summary.taskTitle,
        organizationId: summary.organizationId,
        automations: summary.automations.map((a) => ({
          id: a.id,
          name: a.name,
          type: a.type,
          totalRuns: a.totalRuns,
          successfulRuns: a.successfulRuns,
          failedRuns: a.failedRuns,
          latestRunAt: a.latestRunAt,
        })),
      }) ?? '{}',
    );
  }

  /**
   * Held runs are excluded from the evidence on purpose, but a gap is not a
   * pass. The count goes into the manifest so a reader can see what is missing.
   */
  private async countHeldRuns(
    organizationId: string,
    taskId?: string,
  ): Promise<number> {
    try {
      return await db.integrationCheckRun.count({
        where: {
          status: 'inconclusive',
          ...(taskId ? { taskId } : {}),
          task: { organizationId },
        },
      });
    } catch (error) {
      this.logger.warn(`Could not count held runs: ${error}`);
      return 0;
    }
  }

  /** Seals the bundle: README, verifier, manifest, signature, and the DB row. */
  private async finish(
    builder: BundleBuilder,
    params: {
      exportedAt: Date;
      organization: { id: string; name: string };
      scope: Omit<
        BundleScope,
        'fileCount' | 'totalBytes' | 'integrityWarnings'
      > & { integrityWarnings?: string[] };
      filename: string;
      logContext: Record<string, unknown>;
    },
  ): Promise<EvidenceBundleResult> {
    const bundleId = `eb_${sha256Hex(`${params.organization.id}:${params.exportedAt.toISOString()}:${params.filename}`).slice(0, 32)}`;

    await builder.addText(
      'README.txt',
      renderReadme({
        organizationName: params.organization.name,
        createdAt: params.exportedAt,
        bundleId,
      }),
      { kind: 'meta' },
    );
    await builder.addText('verify.sh', VERIFY_SCRIPT, { kind: 'meta' });

    const built = await builder.finalize({
      bundleId,
      createdAt: params.exportedAt,
      organization: params.organization,
      scope: params.scope,
      // Without a configured key the bundle ships unsigned rather than failing.
      // It still verifies offline against SHA256SUMS, which is what local and
      // staging environments need.
      sign: this.signer.isEnabled
        ? (digest) => this.signer.signDigest(digest, params.exportedAt)!
        : undefined,
    });

    await this.bundles.record({
      manifest: built.manifest,
      signature: built.signature,
    });

    this.logger.log('Sealed evidence bundle generated', {
      ...params.logContext,
      bundleDigest: built.manifest.bundleDigest,
      files: built.manifest.scope.fileCount,
      signed: built.signature !== null,
      zipBytes: built.zipBytes,
    });

    return {
      zipPath: built.zipPath,
      zipBytes: built.zipBytes,
      dispose: built.dispose,
      mimeType: 'application/zip',
      filename: params.filename,
      bundleDigest: built.manifest.bundleDigest,
    };
  }
}
