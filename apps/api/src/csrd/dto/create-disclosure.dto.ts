import { ApiProperty } from '@nestjs/swagger';
import {
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  IsObject,
  Min,
  Max,
} from 'class-validator';
import { EsrsStandard, CsrdDisclosureStatus } from '@matproof/db';

export class CreateDisclosureDto {
  @ApiProperty({
    description: 'ESRS standard this disclosure belongs to',
    enum: EsrsStandard,
    example: 'esrs_e1',
  })
  @IsEnum(EsrsStandard)
  esrsStandard: EsrsStandard;

  @ApiProperty({
    description: 'Disclosure reference code (e.g. E1-1, S1-6)',
    example: 'E1-1',
  })
  @IsString()
  disclosureRef: string;

  @ApiProperty({ description: 'Human-readable disclosure title', required: false })
  @IsOptional()
  @IsString()
  disclosureTitle?: string;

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
    description: 'Disclosure status',
    enum: CsrdDisclosureStatus,
    required: false,
    default: 'not_started',
  })
  @IsOptional()
  @IsEnum(CsrdDisclosureStatus)
  status?: CsrdDisclosureStatus;

  @ApiProperty({ description: 'Reporting year', example: 2025 })
  @IsInt()
  @Min(2024)
  @Max(2030)
  reportingYear: number;
}
