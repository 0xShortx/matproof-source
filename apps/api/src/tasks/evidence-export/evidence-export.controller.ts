import {
  BadRequestException,
  Controller,
  Get,
  HttpStatus,
  Param,
  Query,
  Res,
  UseGuards,
  Logger,
} from '@nestjs/common';
import {
  ApiHeader,
  ApiOperation,
  ApiParam,
  ApiQuery,
  ApiResponse,
  ApiSecurity,
  ApiTags,
} from '@nestjs/swagger';
import { createReadStream } from 'node:fs';
import { pipeline } from 'node:stream/promises';
import type { Response } from 'express';
import {
  AuthContext,
  OrganizationId,
} from '../../auth/auth-context.decorator';
import type { AuthContext as AuthContextType } from '../../auth/types';
import { HybridAuthGuard } from '../../auth/hybrid-auth.guard';
import { RequireRoles } from '../../auth/role-validator.guard';
import { buildEvidenceBundleTask } from '../../trigger/tasks/build-evidence-bundle';
import { EvidenceExportDeliveryService } from './evidence-export-delivery.service';
import { EvidenceExportService } from './evidence-export.service';
import type { EvidenceBundleResult } from './evidence-export.types';
import { TasksService } from '../tasks.service';

/**
 * Streams a finished bundle from disk and always removes the temporary copy.
 *
 * A bundle can carry every file an organisation has uploaded, so it is never
 * buffered into the response. `dispose()` runs in `finally` because a client
 * that disconnects mid-download would otherwise leave the ZIP on the container
 * disk forever.
 */
async function sendBundle(
  res: Response,
  result: EvidenceBundleResult,
): Promise<void> {
  try {
    res.setHeader('Content-Type', result.mimeType);
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="${result.filename}"`,
    );
    res.setHeader('Content-Length', String(result.zipBytes));
    // Lets the caller record the bundle identity without unzipping.
    res.setHeader('X-Matproof-Bundle-Digest', result.bundleDigest);
    await pipeline(createReadStream(result.zipPath), res);
  } finally {
    await result.dispose();
  }
}


@ApiTags('Evidence Export')
@Controller({ path: 'tasks', version: '1' })
@UseGuards(HybridAuthGuard)
@ApiSecurity('apikey')
@ApiHeader({
  name: 'X-Organization-Id',
  description:
    'Organization ID (required for session auth, optional for API key auth)',
  required: false,
})
export class EvidenceExportController {
  private readonly logger = new Logger(EvidenceExportController.name);

  constructor(
    private readonly evidenceExportService: EvidenceExportService,
    private readonly tasksService: TasksService,
  ) {}

  /**
   * Get evidence summary for a task
   */
  @Get(':taskId/evidence')
  @ApiOperation({
    summary: 'Get task evidence summary',
    description:
      'Retrieve a summary of all automation evidence for a specific task',
  })
  @ApiParam({
    name: 'taskId',
    description: 'Unique task identifier',
    example: 'tsk_abc123def456',
  })
  @ApiResponse({
    status: 200,
    description: 'Evidence summary retrieved successfully',
  })
  @ApiResponse({
    status: 404,
    description: 'Task not found',
  })
  async getTaskEvidenceSummary(
    @OrganizationId() organizationId: string,
    @Param('taskId') taskId: string,
  ) {
    this.logger.log('Get task evidence summary', { organizationId, taskId });
    await this.tasksService.verifyTaskAccess(organizationId, taskId);
    return this.evidenceExportService.getTaskEvidenceSummary(
      organizationId,
      taskId,
    );
  }

  /**
   * Export a single automation's evidence as PDF
   */
  @Get(':taskId/evidence/automation/:automationId/pdf')
  @ApiOperation({
    summary: 'Export automation evidence as PDF',
    description:
      'Generate and download a PDF containing all evidence for a specific automation',
  })
  @ApiParam({
    name: 'taskId',
    description: 'Unique task identifier',
  })
  @ApiParam({
    name: 'automationId',
    description: 'Unique automation identifier (checkId for app automations)',
  })
  @ApiResponse({
    status: 200,
    description: 'PDF file generated successfully',
    content: {
      'application/pdf': {},
    },
  })
  @ApiResponse({
    status: 404,
    description: 'Task or automation not found',
  })
  async exportAutomationPDF(
    @OrganizationId() organizationId: string,
    @Param('taskId') taskId: string,
    @Param('automationId') automationId: string,
    @Res() res: Response,
  ) {
    this.logger.log('Export automation evidence PDF', {
      organizationId,
      taskId,
      automationId,
    });
    await this.tasksService.verifyTaskAccess(organizationId, taskId);

    const result = await this.evidenceExportService.exportAutomationPDF(
      organizationId,
      taskId,
      automationId,
    );

    res.setHeader('Content-Type', result.mimeType);
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="${result.filename}"`,
    );
    res.send(result.fileBuffer);
  }

  /**
   * Export all evidence for a task as ZIP
   */
  @Get(':taskId/evidence/export')
  @ApiOperation({
    summary: 'Export task evidence as ZIP',
    description:
      'Generate and download a ZIP file containing all automation evidence for a task',
  })
  @ApiParam({
    name: 'taskId',
    description: 'Unique task identifier',
  })
  @ApiQuery({
    name: 'includeJson',
    description: 'Include raw JSON files alongside PDFs',
    type: 'boolean',
    required: false,
  })
  @ApiResponse({
    status: 200,
    description: 'ZIP file generated successfully',
    content: {
      'application/zip': {},
    },
  })
  @ApiResponse({
    status: 404,
    description: 'Task not found',
  })
  async exportTaskEvidenceZip(
    @OrganizationId() organizationId: string,
    @Param('taskId') taskId: string,
    @Query('includeJson') includeJson: string,
    @Res() res: Response,
  ) {
    this.logger.log('Export task evidence ZIP', {
      organizationId,
      taskId,
      includeJson: includeJson === 'true',
    });
    await this.tasksService.verifyTaskAccess(organizationId, taskId);

    const result = await this.evidenceExportService.exportTaskEvidenceZip(
      organizationId,
      taskId,
      { includeRawJson: includeJson === 'true' },
    );

    await sendBundle(res, result);
  }
}

/**
 * Auditor-only controller for bulk evidence export
 */
@ApiTags('Evidence Export (Auditor)')
@Controller({ path: 'evidence-export', version: '1' })
@UseGuards(HybridAuthGuard)
@ApiSecurity('apikey')
@ApiHeader({
  name: 'X-Organization-Id',
  description:
    'Organization ID (required for session auth, optional for API key auth)',
  required: false,
})
export class AuditorEvidenceExportController {
  private readonly logger = new Logger(AuditorEvidenceExportController.name);

  constructor(
    private readonly evidenceExportService: EvidenceExportService,
    private readonly delivery: EvidenceExportDeliveryService,
  ) {}

  /**
   * Export all evidence for the organization (auditor only)
   */
  @Get('all')
  @UseGuards(RequireRoles('auditor', 'admin', 'owner'))
  @ApiOperation({
    summary: 'Export all organization evidence as ZIP (Auditor only)',
    description:
      'Generate and download a ZIP file containing all automation evidence across all tasks. Only accessible by auditors.',
  })
  @ApiQuery({
    name: 'includeJson',
    description: 'Include raw JSON files alongside PDFs',
    type: 'boolean',
    required: false,
  })
  @ApiResponse({
    status: 200,
    description: 'ZIP file generated successfully',
    content: {
      'application/zip': {},
    },
  })
  @ApiResponse({
    status: 403,
    description: 'Access denied - Auditor role required',
  })
  async exportAllEvidence(
    @OrganizationId() organizationId: string,
    @AuthContext() auth: AuthContextType,
    @Query('includeJson') includeJson: string,
    @Res() res: Response,
  ) {
    const includeRawJson = includeJson === 'true';
    this.logger.log('Auditor exporting all evidence', {
      organizationId,
      includeJson: includeRawJson,
    });

    // Decided before building, not after: measuring by building means a 20 GB
    // export gets assembled only to be refused.
    const route = await this.delivery.route(organizationId);

    if (route.mode === 'async') {
      // @UserId() THROWS for API-key requests rather than returning undefined,
      // which 500'd this endpoint for every API-key caller. @AuthContext()
      // carries userEmail directly and is safe for both auth types.
      const recipientEmail =
        auth.userEmail ?? (await this.delivery.recipientEmail(auth.userId));
      if (!recipientEmail) {
        throw new BadRequestException(
          'This export is too large to download directly, and this request has no user we can email a link to. Export a single framework or task instead.',
        );
      }

      await buildEvidenceBundleTask.trigger({
        organizationId,
        recipientEmail,
        includeRawJson,
      });

      this.logger.log('Evidence export queued for background delivery', {
        organizationId,
        predictedBytes: route.predictedBytes,
      });

      // 202 rather than a download. The client shows "we will email you"
      // instead of trying to read a body that is not a ZIP.
      res.status(HttpStatus.ACCEPTED).json({
        queued: true,
        email: recipientEmail,
        predictedBytes: route.predictedBytes,
        message:
          'This export is too large to download directly. We are building it now and will email you a link.',
      });
      return;
    }

    const result =
      await this.evidenceExportService.exportOrganizationEvidenceZip(
        organizationId,
        { includeRawJson },
      );

    await sendBundle(res, result);
  }
}
