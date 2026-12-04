import { ApiProperty } from '@nestjs/swagger';
import {
  IsString,
  IsNotEmpty,
  IsOptional,
  IsEnum,
  IsBoolean,
  IsInt,
  IsNumber,
} from 'class-validator';
import { IsSensibleDateString } from '../../common/validators/sensible-date.validator';
import {
  ICTIncidentStatus,
  ICTIncidentSeverity,
  ICTIncidentCategory,
} from '@matproof/db';

export class CreateIncidentDto {
  @ApiProperty({
    description: 'Incident title',
    example: 'Ransomware attack on core banking system',
  })
  @IsString()
  @IsNotEmpty()
  title: string;

  @ApiProperty({
    description: 'Detailed description of the incident',
    example:
      'Ransomware detected on production servers affecting payment processing',
  })
  @IsString()
  @IsNotEmpty()
  description: string;

  @ApiProperty({
    description: 'Incident severity',
    enum: ICTIncidentSeverity,
    default: ICTIncidentSeverity.medium,
  })
  @IsOptional()
  @IsEnum(ICTIncidentSeverity)
  severity?: ICTIncidentSeverity;

  @ApiProperty({
    description: 'Incident category',
    enum: ICTIncidentCategory,
    default: ICTIncidentCategory.other,
  })
  @IsOptional()
  @IsEnum(ICTIncidentCategory)
  category?: ICTIncidentCategory;

  @ApiProperty({
    description: 'Incident status',
    enum: ICTIncidentStatus,
    default: ICTIncidentStatus.open,
  })
  @IsOptional()
  @IsEnum(ICTIncidentStatus)
  status?: ICTIncidentStatus;

  @ApiProperty({ description: 'Affected services', required: false })
  @IsOptional()
  @IsString()
  affectedServices?: string;

  @ApiProperty({
    description: 'Estimated number of affected clients',
    required: false,
  })
  @IsOptional()
  @IsInt()
  affectedClientsEstimate?: number;

  @ApiProperty({
    description: 'Geographic spread of the incident',
    required: false,
  })
  @IsOptional()
  @IsString()
  geographicSpread?: string;

  @ApiProperty({ description: 'Economic impact in EUR', required: false })
  @IsOptional()
  @IsNumber()
  economicImpact?: number;

  @ApiProperty({ description: 'Whether data loss occurred', default: false })
  @IsOptional()
  @IsBoolean()
  dataLossOccurred?: boolean;

  @ApiProperty({
    description: 'When the incident was detected',
    required: false,
  })
  @IsOptional()
  @IsSensibleDateString()
  detectedAt?: string;

  @ApiProperty({ description: 'Root cause analysis', required: false })
  @IsOptional()
  @IsString()
  rootCause?: string;

  @ApiProperty({ description: 'Containment actions taken', required: false })
  @IsOptional()
  @IsString()
  containmentActions?: string;

  @ApiProperty({ description: 'Resolution notes', required: false })
  @IsOptional()
  @IsString()
  resolutionNotes?: string;

  @ApiProperty({ description: 'Lessons learned', required: false })
  @IsOptional()
  @IsString()
  lessonsLearned?: string;

  @ApiProperty({
    description: 'Whether BaFin report is required',
    default: false,
  })
  @IsOptional()
  @IsBoolean()
  bafinReportRequired?: boolean;

  @ApiProperty({
    description: 'Recovery Time Objective in minutes',
    required: false,
  })
  @IsOptional()
  @IsInt()
  recoveryTimeObjective?: number;

  @ApiProperty({
    description: 'Recovery Point Objective in minutes',
    required: false,
  })
  @IsOptional()
  @IsInt()
  recoveryPointObjective?: number;

  @ApiProperty({ description: 'Assignee member ID', required: false })
  @IsOptional()
  @IsString()
  assigneeId?: string;

  @ApiProperty({ description: 'Related vendor ID', required: false })
  @IsOptional()
  @IsString()
  relatedVendorId?: string;

  @ApiProperty({
    description:
      'Reporter member ID. Optional for session auth — defaults to the authenticated member. Required when calling via API key (no session-bound member).',
    required: false,
  })
  @IsOptional()
  @IsString()
  reportedById?: string;
}
