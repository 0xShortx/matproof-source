import { ApiProperty } from '@nestjs/swagger';
import { IsEnum, IsOptional, IsString, IsObject } from 'class-validator';
import { CsrdDisclosureStatus } from '@matproof/db';

export class UpdateDisclosureDto {
  @ApiProperty({ description: 'Narrative response text', required: false })
  @IsOptional()
  @IsString()
  narrativeResponse?: string;

  @ApiProperty({
    description: 'Structured data points as JSON',
    required: false,
    example: { metricA: 123, metricB: 'value' },
  })
  @IsOptional()
  @IsObject()
  dataPoints?: Record<string, unknown>;

  @ApiProperty({
    description: 'XBRL taxonomy tags as JSON',
    required: false,
    example: { 'esrs:E1-1': 'tag_value' },
  })
  @IsOptional()
  @IsObject()
  xbrlTags?: Record<string, unknown>;

  @ApiProperty({
    description: 'Disclosure status',
    enum: CsrdDisclosureStatus,
    required: false,
  })
  @IsOptional()
  @IsEnum(CsrdDisclosureStatus)
  status?: CsrdDisclosureStatus;

  @ApiProperty({ description: 'Notes about supporting evidence', required: false })
  @IsOptional()
  @IsString()
  evidenceNotes?: string;

  @ApiProperty({ description: 'Review notes from reviewer', required: false })
  @IsOptional()
  @IsString()
  reviewNotes?: string;
}
