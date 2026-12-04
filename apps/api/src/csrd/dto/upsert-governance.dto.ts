import { ApiProperty } from '@nestjs/swagger';
import { IsBoolean, IsInt, IsOptional, IsString, Min, Max } from 'class-validator';

export class UpsertGovernanceDto {
  @ApiProperty({ description: 'Reporting year', example: 2025 })
  @IsInt()
  @Min(2024)
  @Max(2030)
  reportingYear: number;

  // GOV-1: Board composition & sustainability oversight
  @ApiProperty({ description: 'GOV-1: Board has sustainability oversight', required: false })
  @IsOptional()
  @IsBoolean()
  boardHasSustainabilityOversight?: boolean;

  @ApiProperty({ description: 'GOV-1: Dedicated sustainability committee exists', required: false })
  @IsOptional()
  @IsBoolean()
  sustainabilityCommitteeExists?: boolean;

  @ApiProperty({ description: 'GOV-1: Board sustainability expertise description', required: false })
  @IsOptional()
  @IsString()
  boardSustainabilityExpertise?: string;

  // GOV-2: Sustainability matters in strategy
  @ApiProperty({ description: 'GOV-2: Sustainability integrated in strategy', required: false })
  @IsOptional()
  @IsBoolean()
  sustainabilityIntegratedInStrategy?: boolean;

  @ApiProperty({ description: 'GOV-2: Strategy notes', required: false })
  @IsOptional()
  @IsString()
  strategyNotes?: string;

  // GOV-3: Incentive schemes
  @ApiProperty({ description: 'GOV-3: Sustainability linked to incentives', required: false })
  @IsOptional()
  @IsBoolean()
  sustainabilityLinkedIncentives?: boolean;

  @ApiProperty({ description: 'GOV-3: Incentive details', required: false })
  @IsOptional()
  @IsString()
  incentiveDetails?: string;

  // GOV-4: Due diligence
  @ApiProperty({ description: 'GOV-4: Due diligence process exists', required: false })
  @IsOptional()
  @IsBoolean()
  dueDiligenceProcessExists?: boolean;

  @ApiProperty({ description: 'GOV-4: Due diligence description', required: false })
  @IsOptional()
  @IsString()
  dueDiligenceDescription?: string;

  // GOV-5: Risk management
  @ApiProperty({ description: 'GOV-5: Sustainability risks in ERM', required: false })
  @IsOptional()
  @IsBoolean()
  sustainabilityRisksInERM?: boolean;

  @ApiProperty({ description: 'GOV-5: ERM integration notes', required: false })
  @IsOptional()
  @IsString()
  ermIntegrationNotes?: string;

  // Additional ESRS 2 fields
  @ApiProperty({ description: 'Stakeholder engagement process description', required: false })
  @IsOptional()
  @IsString()
  stakeholderEngagementProcess?: string;

  @ApiProperty({ description: 'Material impacts description', required: false })
  @IsOptional()
  @IsString()
  materialImpactsDescription?: string;
}
