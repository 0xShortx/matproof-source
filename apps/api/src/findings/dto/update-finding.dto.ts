import { ApiProperty } from '@nestjs/swagger';
import {
  IsString,
  IsEnum,
  IsOptional,
  IsNotEmpty,
  MaxLength,
} from 'class-validator';
import { IsSensibleDateString } from '../../common/validators/sensible-date.validator';
import {
  FindingStatus,
  FindingType,
  FindingSeverity,
  FindingClass,
} from '@matproof/db';

export class UpdateFindingDto {
  @ApiProperty({
    description: 'Finding status',
    enum: FindingStatus,
    required: false,
  })
  @IsEnum(FindingStatus)
  @IsOptional()
  status?: FindingStatus;

  @ApiProperty({
    description: 'Type of finding (SOC 2 or ISO 27001)',
    enum: FindingType,
    required: false,
  })
  @IsEnum(FindingType)
  @IsOptional()
  type?: FindingType;

  @ApiProperty({
    description: 'Finding severity level',
    enum: FindingSeverity,
    required: false,
  })
  @IsEnum(FindingSeverity)
  @IsOptional()
  severity?: FindingSeverity;

  @ApiProperty({
    description:
      'ISO 27001 / SOC 2 audit-finding classification (auditor-set; distinct from severity)',
    enum: FindingClass,
    required: false,
    nullable: true,
  })
  @IsEnum(FindingClass)
  @IsOptional()
  findingClass?: FindingClass | null;

  @ApiProperty({
    description: 'Finding content/message',
    example:
      'The uploaded evidence does not clearly show the Organization Name or URL.',
    maxLength: 5000,
    required: false,
  })
  @IsString()
  @IsOptional()
  @IsNotEmpty({ message: 'Content cannot be empty if provided' })
  @MaxLength(5000)
  content?: string;

  @ApiProperty({
    description:
      'Auditor note when requesting revision (only for needs_revision status)',
    example: 'Please provide clearer screenshots showing the timestamp.',
    maxLength: 2000,
    required: false,
    nullable: true,
  })
  @IsString()
  @IsOptional()
  @MaxLength(2000)
  revisionNote?: string | null;

  @ApiProperty({
    description: 'Due date for finding resolution (ISO 8601)',
    example: '2026-03-15T00:00:00.000Z',
    required: false,
    nullable: true,
  })
  @IsSensibleDateString()
  @IsOptional()
  dueDate?: string | null;
}
