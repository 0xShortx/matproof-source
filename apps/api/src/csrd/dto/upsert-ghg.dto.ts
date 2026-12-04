import { ApiProperty } from '@nestjs/swagger';
import {
  IsBoolean,
  IsInt,
  IsNumber,
  IsObject,
  IsOptional,
  IsString,
  Min,
  Max,
} from 'class-validator';

import { IsSensibleDateString } from '../../common/validators/sensible-date.validator';
export class UpsertGhgDto {
  @ApiProperty({ description: 'Reporting year', example: 2025 })
  @IsInt()
  @Min(2024)
  @Max(2030)
  reportingYear: number;

  // Scope 1
  @ApiProperty({
    description: 'Scope 1 total emissions (tCO2e)',
    required: false,
  })
  @IsOptional()
  @IsNumber()
  scope1Total?: number;

  @ApiProperty({
    description: 'Scope 1 emission sources breakdown as JSON',
    required: false,
    example: { stationary_combustion: 120, mobile_combustion: 45 },
  })
  @IsOptional()
  @IsObject()
  scope1Sources?: Record<string, unknown>;

  @ApiProperty({
    description: 'Scope 1 calculation methodology',
    required: false,
  })
  @IsOptional()
  @IsString()
  scope1Method?: string;

  // Scope 2
  @ApiProperty({
    description: 'Scope 2 location-based emissions (tCO2e)',
    required: false,
  })
  @IsOptional()
  @IsNumber()
  scope2LocationBased?: number;

  @ApiProperty({
    description: 'Scope 2 market-based emissions (tCO2e)',
    required: false,
  })
  @IsOptional()
  @IsNumber()
  scope2MarketBased?: number;

  @ApiProperty({
    description: 'Scope 2 emission sources breakdown as JSON',
    required: false,
    example: { electricity: 200, district_heating: 30 },
  })
  @IsOptional()
  @IsObject()
  scope2Sources?: Record<string, unknown>;

  @ApiProperty({
    description: 'Scope 2 calculation methodology',
    required: false,
  })
  @IsOptional()
  @IsString()
  scope2Method?: string;

  // Targets
  @ApiProperty({
    description: 'GHG reduction target percentage',
    required: false,
    example: 42,
  })
  @IsOptional()
  @IsNumber()
  reductionTargetPct?: number;

  @ApiProperty({
    description: 'Target year for reduction goal',
    required: false,
    example: 2030,
  })
  @IsOptional()
  @IsInt()
  reductionTargetYear?: number;

  @ApiProperty({
    description: 'Baseline year for emissions comparison',
    required: false,
    example: 2022,
  })
  @IsOptional()
  @IsInt()
  baselineYear?: number;

  @ApiProperty({
    description: 'Baseline year total emissions (tCO2e)',
    required: false,
  })
  @IsOptional()
  @IsNumber()
  baselineEmissions?: number;

  // Verification
  @ApiProperty({
    description: 'Whether emissions data has been externally verified',
    required: false,
  })
  @IsOptional()
  @IsBoolean()
  isVerified?: boolean;

  @ApiProperty({
    description: 'Name of the external verifier',
    required: false,
  })
  @IsOptional()
  @IsString()
  verifierName?: string;

  @ApiProperty({
    description: 'Date emissions data was verified',
    required: false,
  })
  @IsOptional()
  @IsSensibleDateString()
  verifiedAt?: string;

  // Notes
  @ApiProperty({
    description: 'Methodology notes and assumptions',
    required: false,
  })
  @IsOptional()
  @IsString()
  methodologyNotes?: string;

  @ApiProperty({
    description: 'Notes on exclusions from GHG inventory',
    required: false,
  })
  @IsOptional()
  @IsString()
  exclusionNotes?: string;
}
