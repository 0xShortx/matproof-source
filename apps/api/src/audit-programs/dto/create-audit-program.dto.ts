import { ApiProperty } from '@nestjs/swagger';
import {
  IsString,
  IsNotEmpty,
  IsEnum,
  IsOptional,
  IsInt,
  MaxLength,
} from 'class-validator';
import {
  IsSensibleDateString,
  IsNotBefore,
} from '../../common/validators/sensible-date.validator';
import { AuditProgramFrequency } from '@matproof/db';

export class CreateAuditProgramDto {
  @ApiProperty({ description: 'Program name' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(500)
  name: string;

  @ApiProperty({ required: false })
  @IsString()
  @IsOptional()
  @MaxLength(5000)
  description?: string;

  @ApiProperty({ enum: AuditProgramFrequency, default: 'annual' })
  @IsEnum(AuditProgramFrequency)
  @IsOptional()
  frequency?: AuditProgramFrequency;

  @ApiProperty({ description: 'Audit year', example: 2026 })
  @IsInt()
  year: number;

  @ApiProperty({ required: false })
  @IsString()
  @IsOptional()
  frameworkId?: string;

  @ApiProperty({ required: false })
  @IsString()
  @IsOptional()
  leadAuditorId?: string;

  @ApiProperty({ required: false })
  @IsSensibleDateString()
  @IsOptional()
  startDate?: string;

  @ApiProperty({ required: false })
  @IsSensibleDateString()
  @IsNotBefore('startDate')
  @IsOptional()
  endDate?: string;
}
