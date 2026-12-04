import { ApiProperty } from '@nestjs/swagger';
import { IsString, IsOptional, IsEnum, IsBoolean } from 'class-validator';
import { IsSensibleDateString } from '../../common/validators/sensible-date.validator';
import {
  AiSystemProviderType,
  AiRiskCategory,
  AiSystemStatus,
  AiConformityStatus,
  AiDocStatus,
  AiHumanOversightType,
} from '@matproof/db';

export class UpdateAiSystemDto {
  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  name?: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  description?: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  provider?: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsEnum(AiSystemProviderType)
  providerType?: AiSystemProviderType;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  purpose?: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  version?: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsEnum(AiRiskCategory)
  riskCategory?: AiRiskCategory;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsEnum(AiSystemStatus)
  status?: AiSystemStatus;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsEnum(AiConformityStatus)
  conformityStatus?: AiConformityStatus;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsEnum(AiDocStatus)
  technicalDocStatus?: AiDocStatus;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsBoolean()
  euDatabaseRegistered?: boolean;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  euDatabaseId?: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsEnum(AiHumanOversightType)
  humanOversightType?: AiHumanOversightType;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsBoolean()
  transparencyObligationMet?: boolean;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsSensibleDateString()
  deployedAt?: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsSensibleDateString()
  lastAssessedAt?: string;

  // GPAI Model Fields (Art. 51-55)
  @ApiProperty({
    required: false,
    description: 'Whether this system uses a GPAI model',
  })
  @IsOptional()
  @IsBoolean()
  isGpaiModel?: boolean;

  @ApiProperty({
    required: false,
    description: 'Whether the GPAI model has systemic risk (>10^25 FLOP)',
  })
  @IsOptional()
  @IsBoolean()
  gpaiHasSystemicRisk?: boolean;

  @ApiProperty({
    required: false,
    description: 'Estimated compute in FLOP, e.g. ">10^25"',
  })
  @IsOptional()
  @IsString()
  gpaiEstimatedFlops?: string;

  @ApiProperty({ required: false, description: 'URL to model card' })
  @IsOptional()
  @IsString()
  gpaiModelCardUrl?: string;

  @ApiProperty({
    required: false,
    description: 'Art. 53(1)(d) training data summary',
  })
  @IsOptional()
  @IsString()
  gpaiTrainingDataSummary?: string;

  @ApiProperty({
    required: false,
    description: 'Art. 53(1)(c) copyright compliance policy documented',
  })
  @IsOptional()
  @IsBoolean()
  gpaiCopyrightPolicy?: boolean;

  // Post-Market Monitoring (Art. 72)
  @ApiProperty({
    required: false,
    description: 'Enable post-market monitoring',
  })
  @IsOptional()
  @IsBoolean()
  postMarketMonitoringEnabled?: boolean;
}
