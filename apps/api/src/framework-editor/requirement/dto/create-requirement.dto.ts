import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsString,
  IsNotEmpty,
  IsOptional,
  IsArray,
  MaxLength,
} from 'class-validator';

import { IsSensibleDateString } from '../../../common/validators/sensible-date.validator';
export class CreateRequirementDto {
  @ApiProperty({ example: 'frk_abc123' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  frameworkId: string;

  @ApiProperty({ example: 'CC1.1' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  name: string;

  @ApiPropertyOptional({ example: 'cc1-1' })
  @IsString()
  @IsOptional()
  @MaxLength(255)
  identifier?: string;

  @ApiProperty({ example: 'Control environment requirements' })
  @IsString()
  @MaxLength(10000)
  description: string;

  @ApiPropertyOptional({ example: 'Chapter II - ICT Risk Management' })
  @IsString()
  @IsOptional()
  @MaxLength(500)
  module?: string;

  @ApiPropertyOptional({ example: '2025-01-17T00:00:00.000Z' })
  @IsSensibleDateString()
  @IsOptional()
  enforcementDate?: string;

  @ApiPropertyOptional({ example: 'high' })
  @IsString()
  @IsOptional()
  severity?: string;

  @ApiPropertyOptional({ example: ['ESG', 'GPAI'] })
  @IsArray()
  @IsString({ each: true })
  @IsOptional()
  tags?: string[];
}
