import {
  Controller,
  Get,
  NotFoundException,
  Param,
  Res,
  UseGuards,
} from '@nestjs/common';
import { ApiOperation, ApiParam, ApiTags } from '@nestjs/swagger';
import type { Response } from 'express';
import { getTemplate } from './registry';
import { HybridAuthGuard } from '../auth/hybrid-auth.guard';
import { PermissionGuard } from '../auth/permission.guard';
import { RequirePermission } from '../auth/require-permission.decorator';
import { ApiSecurity } from '@nestjs/swagger';

@ApiTags('Evidence Templates')
@UseGuards(HybridAuthGuard, PermissionGuard)
@ApiSecurity('apikey')
@Controller({ path: 'evidence-templates', version: '1' })
export class EvidenceTemplatesController {
  /**
   * Download a blank evidence template as a file the user fills in locally.
   * Public route (no auth): templates are generic compliance documents, not
   * customer data. Replaces the previous pattern of linking to Matproof-owned
   * Google Sheets that customers couldn't actually own or copy.
   */
  @Get(':filename')
  @RequirePermission('task', 'read')
  @ApiOperation({ summary: 'Download a blank evidence template (xlsx/docx)' })
  @ApiParam({ name: 'filename', example: 'access-review.xlsx' })
  async download(
    @Param('filename') filename: string,
    @Res() res: Response,
  ): Promise<void> {
    const match = /^([a-z0-9-]+)\.(xlsx|docx)$/i.exec(filename);
    if (!match) {
      throw new NotFoundException(
        'Template not found. Expected format: <template-id>.xlsx or <template-id>.docx',
      );
    }
    const [, id, format] = match;
    const template = getTemplate(id);
    if (!template) {
      throw new NotFoundException(`Template "${id}" not found`);
    }
    if (template.format !== format) {
      throw new NotFoundException(
        `Template "${id}" is a .${template.format} file, not .${format}`,
      );
    }

    const buffer = await template.generator();
    const contentType =
      template.format === 'xlsx'
        ? 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
        : 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';

    res.setHeader('Content-Type', contentType);
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="${template.filename}"`,
    );
    res.setHeader('Content-Length', buffer.length);
    res.send(buffer);
  }
}
