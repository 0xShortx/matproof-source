import { ApiProperty } from '@nestjs/swagger';
import { IsEnum, IsObject, IsOptional, IsString } from 'class-validator';

import { IsSensibleDateString } from '../../common/validators/sensible-date.validator';
export enum AssuranceEngagementStatusDto {
  not_started = 'not_started',
  planning = 'planning',
  fieldwork = 'fieldwork',
  review = 'review',
  completed = 'completed',
  signed_off = 'signed_off',
}

export class UpdateAssuranceDto {
  @ApiProperty({
    description: 'Engagement status',
    enum: AssuranceEngagementStatusDto,
    required: false,
  })
  @IsOptional()
  @IsEnum(AssuranceEngagementStatusDto)
  status?: AssuranceEngagementStatusDto;

  @ApiProperty({ description: 'Findings as JSON object', required: false })
  @IsOptional()
  @IsObject()
  findings?: Record<string, unknown>;

  @ApiProperty({ description: 'S3 key for certificate file', required: false })
  @IsOptional()
  @IsString()
  certificateS3Key?: string;

  @ApiProperty({ description: 'Start date of engagement', required: false })
  @IsOptional()
  @IsSensibleDateString()
  startDate?: string;

  @ApiProperty({
    description: 'Completion date of engagement',
    required: false,
  })
  @IsOptional()
  @IsSensibleDateString()
  completedDate?: string;

  @ApiProperty({ description: 'Additional notes', required: false })
  @IsOptional()
  @IsString()
  notes?: string;
}
