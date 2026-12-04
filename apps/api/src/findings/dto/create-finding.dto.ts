import { ApiProperty } from '@nestjs/swagger';
import {
  IsString,
  IsNotEmpty,
  IsEnum,
  IsOptional,
  MaxLength,
} from 'class-validator';
import { IsSensibleDateString } from '../../common/validators/sensible-date.validator';
import {
  FindingType,
  FindingSeverity,
  FindingClass,
  FindingScope,
} from '@matproof/db';

export class CreateFindingDto {
  @ApiProperty({
    description:
      'Task ID this finding is associated with. Provide exactly one of taskId or scope.',
    example: 'tsk_abc123',
    required: false,
  })
  @IsString()
  @IsOptional()
  taskId?: string;

  @ApiProperty({
    description:
      'People-area scope for findings not tied to a task (e.g. people directory, devices tab). Provide exactly one of taskId or scope.',
    enum: FindingScope,
    required: false,
  })
  @IsEnum(FindingScope)
  @IsOptional()
  scope?: FindingScope;

  @ApiProperty({
    description:
      'Type of finding (SOC 2, ISO 27001, DORA, GDPR, HIPAA, PCI DSS, NIS 2)',
    enum: FindingType,
    default: FindingType.soc2,
  })
  @IsEnum(FindingType)
  @IsOptional()
  type?: FindingType;

  @ApiProperty({
    description: 'Finding severity level',
    enum: FindingSeverity,
    default: FindingSeverity.medium,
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
  })
  @IsEnum(FindingClass)
  @IsOptional()
  findingClass?: FindingClass;

  @ApiProperty({
    description: 'Finding template ID (optional)',
    example: 'fnd_t_abc123',
    required: false,
  })
  @IsString()
  @IsOptional()
  templateId?: string;

  @ApiProperty({
    description: 'Finding content/message',
    example:
      'The uploaded evidence does not clearly show the Organization Name or URL.',
    maxLength: 5000,
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(5000)
  content: string;

  @ApiProperty({
    description: 'Due date for finding resolution (ISO 8601)',
    example: '2026-03-15T00:00:00.000Z',
    required: false,
  })
  @IsSensibleDateString()
  @IsOptional()
  dueDate?: string;
}
