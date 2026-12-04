import { ApiProperty } from '@nestjs/swagger';
import {
  IsString,
  IsNotEmpty,
  IsEnum,
  IsOptional,
  MaxLength,
} from 'class-validator';
import { IsSensibleDateString } from '../../common/validators/sensible-date.validator';
import { CorrectiveActionPriority } from '@matproof/db';

export class CreateCAPDto {
  @ApiProperty({
    description: 'Finding ID this CAP is associated with',
    example: 'fnd_abc123',
  })
  @IsString()
  @IsNotEmpty()
  findingId: string;

  @ApiProperty({
    description: 'CAP title',
    example: 'Implement MFA for admin accounts',
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(500)
  title: string;

  @ApiProperty({ description: 'CAP description', required: false })
  @IsString()
  @IsOptional()
  @MaxLength(5000)
  description?: string;

  @ApiProperty({
    enum: CorrectiveActionPriority,
    default: 'medium',
    required: false,
  })
  @IsEnum(CorrectiveActionPriority)
  @IsOptional()
  priority?: CorrectiveActionPriority;

  @ApiProperty({ description: 'Root cause analysis', required: false })
  @IsString()
  @IsOptional()
  @MaxLength(5000)
  rootCause?: string;

  @ApiProperty({ description: 'Planned remediation action' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(5000)
  plannedAction: string;

  @ApiProperty({ description: 'Due date (ISO 8601)', required: false })
  @IsSensibleDateString()
  @IsOptional()
  dueDate?: string;

  @ApiProperty({ description: 'Assignee member ID', required: false })
  @IsString()
  @IsOptional()
  assigneeId?: string;
}
