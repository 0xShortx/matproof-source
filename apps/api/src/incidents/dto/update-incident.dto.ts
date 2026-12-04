import { PartialType } from '@nestjs/swagger';
import { CreateIncidentDto } from './create-incident.dto';
import { ApiProperty } from '@nestjs/swagger';
import { IsOptional, IsString, IsInt } from 'class-validator';

import { IsSensibleDateString } from '../../common/validators/sensible-date.validator';
export class UpdateIncidentDto extends PartialType(CreateIncidentDto) {
  @ApiProperty({
    description: 'When the incident was classified',
    required: false,
  })
  @IsOptional()
  @IsSensibleDateString()
  classifiedAt?: string;

  @ApiProperty({
    description: 'When the incident was contained',
    required: false,
  })
  @IsOptional()
  @IsSensibleDateString()
  containedAt?: string;

  @ApiProperty({
    description: 'When the incident was resolved',
    required: false,
  })
  @IsOptional()
  @IsSensibleDateString()
  resolvedAt?: string;

  @ApiProperty({ description: 'When the incident was closed', required: false })
  @IsOptional()
  @IsSensibleDateString()
  closedAt?: string;

  @ApiProperty({ description: 'BaFin reference number', required: false })
  @IsOptional()
  @IsString()
  bafinReferenceNumber?: string;

  @ApiProperty({
    description: 'When initial BaFin report was submitted',
    required: false,
  })
  @IsOptional()
  @IsSensibleDateString()
  bafinInitialReportAt?: string;

  @ApiProperty({
    description: 'When intermediate BaFin report was submitted',
    required: false,
  })
  @IsOptional()
  @IsSensibleDateString()
  bafinIntermediateReportAt?: string;

  @ApiProperty({
    description: 'When final BaFin report was submitted',
    required: false,
  })
  @IsOptional()
  @IsSensibleDateString()
  bafinFinalReportAt?: string;

  @ApiProperty({
    description: 'Actual recovery time in minutes',
    required: false,
  })
  @IsOptional()
  @IsInt()
  actualRecoveryTime?: number;
}
