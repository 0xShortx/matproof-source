import { ApiProperty } from '@nestjs/swagger';
import {
  IsString,
  IsEnum,
  IsOptional,
  IsInt,
  MaxLength,
} from 'class-validator';
import {
  IsSensibleDateString,
  IsNotBefore,
} from '../../common/validators/sensible-date.validator';
import { AuditProgramStatus, AuditProgramFrequency } from '@matproof/db';

export class UpdateAuditProgramDto {
  @ApiProperty({ required: false })
  @IsString()
  @IsOptional()
  @MaxLength(500)
  name?: string;

  @ApiProperty({ required: false })
  @IsString()
  @IsOptional()
  @MaxLength(5000)
  description?: string;

  @ApiProperty({ enum: AuditProgramStatus, required: false })
  @IsEnum(AuditProgramStatus)
  @IsOptional()
  status?: AuditProgramStatus;

  @ApiProperty({ enum: AuditProgramFrequency, required: false })
  @IsEnum(AuditProgramFrequency)
  @IsOptional()
  frequency?: AuditProgramFrequency;

  @ApiProperty({ required: false })
  @IsInt()
  @IsOptional()
  year?: number;

  @ApiProperty({ required: false })
  @IsString()
  @IsOptional()
  frameworkId?: string;

  @ApiProperty({ required: false })
  @IsString()
  @IsOptional()
  leadAuditorId?: string;

  @ApiProperty({ required: false, nullable: true })
  @IsSensibleDateString()
  @IsOptional()
  startDate?: string | null;

  @ApiProperty({ required: false, nullable: true })
  @IsSensibleDateString()
  @IsNotBefore('startDate')
  @IsOptional()
  endDate?: string | null;
}
