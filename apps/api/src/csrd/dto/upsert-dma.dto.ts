import { ApiProperty } from '@nestjs/swagger';
import {
  IsInt,
  IsOptional,
  IsBoolean,
  IsString,
  IsObject,
  IsEnum,
  Min,
  Max,
} from 'class-validator';
import { DmaStatus, EsrsVersion } from '@matproof/db';

export class UpsertDmaDto {
  @ApiProperty({ description: 'Reporting year', example: 2025 })
  @IsInt()
  @Min(2024)
  @Max(2030)
  reportingYear: number;

  @ApiProperty({ description: 'DMA status', enum: DmaStatus, required: false })
  @IsOptional()
  @IsEnum(DmaStatus)
  status?: DmaStatus;

  @ApiProperty({
    description: 'ESRS topic materiality map',
    example: { E1: 'material', S2: 'material', G1: 'material', E2: 'not_material' },
    required: false,
  })
  @IsOptional()
  @IsObject()
  topics?: Record<string, 'material' | 'not_material' | 'not_assessed'>;

  @ApiProperty({ description: 'Methodology notes', required: false })
  @IsOptional()
  @IsString()
  methodologyNotes?: string;

  @ApiProperty({ description: 'Stakeholder engagement completed', required: false })
  @IsOptional()
  @IsBoolean()
  stakeholderEngaged?: boolean;

  @ApiProperty({ description: 'Stakeholder engagement notes', required: false })
  @IsOptional()
  @IsString()
  stakeholderNotes?: string;

  @ApiProperty({ description: 'ESRS version to apply', enum: EsrsVersion, required: false })
  @IsOptional()
  @IsEnum(EsrsVersion)
  esrsVersion?: EsrsVersion;

  @ApiProperty({ description: 'Is organization in scope for CSRD', required: false })
  @IsOptional()
  @IsBoolean()
  isInScopeForCsrd?: boolean;

  @ApiProperty({ description: 'Organization employee count', required: false })
  @IsOptional()
  @IsInt()
  @Min(0)
  employeeCount?: number;

  @ApiProperty({ description: 'Annual turnover in EUR', required: false })
  @IsOptional()
  annualTurnoverEur?: number;

  @ApiProperty({ description: 'Total assets in EUR', required: false })
  @IsOptional()
  totalAssetsEur?: number;
}
