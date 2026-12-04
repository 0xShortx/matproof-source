import { ApiProperty } from '@nestjs/swagger';
import {
  IsString,
  IsEnum,
  IsOptional,
  IsNotEmpty,
  MaxLength,
} from 'class-validator';
import { IsSensibleDateString } from '../../common/validators/sensible-date.validator';
import { CorrectiveActionStatus, CorrectiveActionPriority } from '@matproof/db';

export class UpdateCAPDto {
  @ApiProperty({ description: 'CAP title', required: false })
  @IsString()
  @IsOptional()
  @IsNotEmpty()
  @MaxLength(500)
  title?: string;

  @ApiProperty({ description: 'CAP description', required: false })
  @IsString()
  @IsOptional()
  @MaxLength(5000)
  description?: string;

  @ApiProperty({ enum: CorrectiveActionStatus, required: false })
  @IsEnum(CorrectiveActionStatus)
  @IsOptional()
  status?: CorrectiveActionStatus;

  @ApiProperty({ enum: CorrectiveActionPriority, required: false })
  @IsEnum(CorrectiveActionPriority)
  @IsOptional()
  priority?: CorrectiveActionPriority;

  @ApiProperty({ description: 'Root cause analysis', required: false })
  @IsString()
  @IsOptional()
  @MaxLength(5000)
  rootCause?: string;

  @ApiProperty({ description: 'Planned action', required: false })
  @IsString()
  @IsOptional()
  @MaxLength(5000)
  plannedAction?: string;

  @ApiProperty({
    description: 'Due date (ISO 8601)',
    required: false,
    nullable: true,
  })
  @IsSensibleDateString()
  @IsOptional()
  dueDate?: string | null;

  @ApiProperty({
    description: 'Assignee member ID',
    required: false,
    nullable: true,
  })
  @IsString()
  @IsOptional()
  assigneeId?: string | null;
}
