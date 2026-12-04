import { ApiProperty } from '@nestjs/swagger';
import {
  IsString,
  IsOptional,
  IsBoolean,
  IsInt,
  IsNumber,
  IsEnum,
  Min,
  Max,
} from 'class-validator';
import {
  EsgRating,
  EsgDataQuality,
  DueDiligenceStatus,
} from '@matproof/db';

export class UpsertEsgProfileDto {
  @ApiProperty({ description: 'Number of employees (self-reported)', required: false })
  @IsOptional()
  @IsInt()
  @Min(0)
  employeeCount?: number;

  @ApiProperty({ description: 'Mark supplier as value chain capped (<1,000 employees)', required: false })
  @IsOptional()
  @IsBoolean()
  isValueChainCapped?: boolean;

  @ApiProperty({ description: 'Use VSME Basic Module for this supplier', required: false })
  @IsOptional()
  @IsBoolean()
  useVsmeBasicModule?: boolean;

  @ApiProperty({ description: 'ESG rating', enum: EsgRating, required: false })
  @IsOptional()
  @IsEnum(EsgRating)
  esgRating?: EsgRating;

  @ApiProperty({ description: 'Due diligence status', enum: DueDiligenceStatus, required: false })
  @IsOptional()
  @IsEnum(DueDiligenceStatus)
  dueDiligenceStatus?: DueDiligenceStatus;

  @ApiProperty({ description: 'Whether supplier has anti-corruption policy', required: false })
  @IsOptional()
  @IsBoolean()
  hasAntiCorruptionPolicy?: boolean;

  @ApiProperty({ description: 'Anti-corruption policy URL', required: false })
  @IsOptional()
  @IsString()
  antiCorruptionPolicyUrl?: string;

  @ApiProperty({ description: 'Whether supplier has whistleblower channel', required: false })
  @IsOptional()
  @IsBoolean()
  hasWhistleblowerChannel?: boolean;

  @ApiProperty({ description: 'Whether supplier has labor concerns', required: false })
  @IsOptional()
  @IsBoolean()
  hasLaborConcerns?: boolean;

  @ApiProperty({ description: 'Labor concerns notes', required: false })
  @IsOptional()
  @IsString()
  laborConcernsNotes?: string;

  @ApiProperty({ description: 'Internal notes', required: false })
  @IsOptional()
  @IsString()
  internalNotes?: string;
}
