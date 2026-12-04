import {
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  Logger,
  Post,
  UseGuards,
} from '@nestjs/common';
import { ApiExcludeController } from '@nestjs/swagger';
import { IsBoolean, IsEmail, IsOptional, IsString } from 'class-validator';
import { InternalTokenGuard } from '../../auth/internal-token.guard';
import { EvidenceExportDeliveryService } from './evidence-export-delivery.service';

class BuildEvidenceBundleDto {
  @IsString()
  organizationId: string;

  @IsEmail()
  recipientEmail: string;

  @IsOptional()
  @IsBoolean()
  includeRawJson?: boolean;
}

/**
 * Builds a large evidence bundle and emails a link to it.
 *
 * Called only by the `evidence-export-bundle` Trigger.dev task, which has no
 * user session — hence `InternalTokenGuard` and an explicit `organizationId`
 * in the body rather than the usual header-derived tenant.
 *
 * It lives behind a job because building can take minutes: an organisation's
 * whole evidence set is fetched from storage, hashed, zipped, signed, uploaded
 * and mailed. Nothing is holding an HTTP request open for that.
 */
@ApiExcludeController()
@Controller({ path: 'internal/evidence-export', version: '1' })
@UseGuards(InternalTokenGuard)
export class InternalEvidenceExportController {
  private readonly logger = new Logger(InternalEvidenceExportController.name);

  constructor(private readonly delivery: EvidenceExportDeliveryService) {}

  @Post('build')
  @HttpCode(HttpStatus.OK)
  async build(@Body() dto: BuildEvidenceBundleDto) {
    this.logger.log('Building evidence bundle for delivery', {
      organizationId: dto.organizationId,
    });

    return this.delivery.buildAndDeliver({
      organizationId: dto.organizationId,
      recipientEmail: dto.recipientEmail,
      includeRawJson: dto.includeRawJson,
    });
  }
}
