import { db } from '@matproof/db';
import {
  Body,
  Controller,
  Get,
  HttpCode,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiHeader, ApiOperation, ApiProperty, ApiTags } from '@nestjs/swagger';
import { ArrayMaxSize, ArrayMinSize, IsArray, IsString } from 'class-validator';
import { InternalTokenGuard } from '../auth/internal-token.guard';

class AckAdsConversionsDto {
  @ApiProperty({ description: 'AdsConversion ids that were uploaded to Google Ads' })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(2000)
  @IsString({ each: true })
  ids: string[];
}

/**
 * Internal feed for the Google Ads offline-conversion uploader cron
 * (Hetzner, ads-engine 2026-06). The cron pulls pending click-attributed
 * conversion events, uploads them as ClickConversions via the Google Ads
 * API (or a manual CSV import while API access is pending), then acks.
 */
@ApiTags('Internal')
@ApiHeader({ name: 'x-internal-token', description: 'Internal API token' })
@Controller({ path: 'internal/ads-conversions', version: '1' })
@UseGuards(InternalTokenGuard)
export class InternalAdsConversionsController {
  @Get('pending')
  @ApiOperation({ summary: 'List conversion events not yet uploaded to Google Ads' })
  async pending(@Query('limit') limit?: string) {
    const take = Math.min(Math.max(Number(limit) || 500, 1), 2000);
    const rows = await db.adsConversion.findMany({
      where: { uploadedAt: null },
      orderBy: { occurredAt: 'asc' },
      take,
      select: {
        id: true,
        organizationId: true,
        gclid: true,
        gbraid: true,
        wbraid: true,
        eventName: true,
        valueCents: true,
        currency: true,
        occurredAt: true,
      },
    });
    return { conversions: rows };
  }

  @Post('ack')
  @HttpCode(200)
  @ApiOperation({ summary: 'Mark conversion events as uploaded' })
  async ack(@Body() dto: AckAdsConversionsDto) {
    const result = await db.adsConversion.updateMany({
      where: { id: { in: dto.ids }, uploadedAt: null },
      data: { uploadedAt: new Date() },
    });
    return { acked: result.count };
  }
}
