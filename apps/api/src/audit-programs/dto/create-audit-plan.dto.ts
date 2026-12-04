import { ApiProperty } from '@nestjs/swagger';
import {
  IsString,
  IsNotEmpty,
  IsEnum,
  IsOptional,
  MaxLength,
} from 'class-validator';
import {
  IsSensibleDateString,
  IsNotBefore,
} from '../../common/validators/sensible-date.validator';
import { AuditType } from '@matproof/db';

export class CreateAuditPlanDto {
  @ApiProperty({ description: 'Plan name' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(500)
  name: string;

  @ApiProperty({ required: false })
  @IsString()
  @IsOptional()
  @MaxLength(5000)
  description?: string;

  @ApiProperty({
    enum: AuditType,
    required: false,
    description:
      'Real-world audit cycle position (Stage 1 / Stage 2 / surveillance / etc.)',
  })
  @IsEnum(AuditType)
  @IsOptional()
  auditType?: AuditType;

  @ApiProperty({ required: false, description: 'Audit scope (Markdown)' })
  @IsString()
  @IsOptional()
  scope?: string;

  @ApiProperty({ required: false, description: 'Audit objectives (Markdown)' })
  @IsString()
  @IsOptional()
  objectives?: string;

  @ApiProperty({ required: false })
  @IsString()
  @IsOptional()
  methodology?: string;

  @ApiProperty({ required: false })
  @IsSensibleDateString()
  @IsOptional()
  startDate?: string;

  @ApiProperty({ required: false })
  @IsSensibleDateString()
  @IsNotBefore('startDate')
  @IsOptional()
  endDate?: string;

  @ApiProperty({ required: false })
  @IsSensibleDateString()
  @IsOptional()
  fieldworkStart?: string;

  @ApiProperty({ required: false })
  @IsSensibleDateString()
  @IsNotBefore('fieldworkStart')
  @IsOptional()
  fieldworkEnd?: string;
}
