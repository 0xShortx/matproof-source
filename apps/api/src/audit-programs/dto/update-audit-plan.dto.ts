import { ApiProperty } from '@nestjs/swagger';
import { IsString, IsEnum, IsOptional, MaxLength } from 'class-validator';
import {
  IsSensibleDateString,
  IsNotBefore,
} from '../../common/validators/sensible-date.validator';
import { AuditPlanStatus, AuditType } from '@matproof/db';

export class UpdateAuditPlanDto {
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

  @ApiProperty({ enum: AuditPlanStatus, required: false })
  @IsEnum(AuditPlanStatus)
  @IsOptional()
  status?: AuditPlanStatus;

  @ApiProperty({ enum: AuditType, required: false, nullable: true })
  @IsEnum(AuditType)
  @IsOptional()
  auditType?: AuditType | null;

  @ApiProperty({ required: false })
  @IsString()
  @IsOptional()
  scope?: string;

  @ApiProperty({ required: false })
  @IsString()
  @IsOptional()
  objectives?: string;

  @ApiProperty({ required: false })
  @IsString()
  @IsOptional()
  methodology?: string;

  @ApiProperty({ required: false, nullable: true })
  @IsSensibleDateString()
  @IsOptional()
  startDate?: string | null;

  @ApiProperty({ required: false, nullable: true })
  @IsSensibleDateString()
  @IsNotBefore('startDate')
  @IsOptional()
  endDate?: string | null;

  @ApiProperty({ required: false, nullable: true })
  @IsSensibleDateString()
  @IsOptional()
  fieldworkStart?: string | null;

  @ApiProperty({ required: false, nullable: true })
  @IsSensibleDateString()
  @IsNotBefore('fieldworkStart')
  @IsOptional()
  fieldworkEnd?: string | null;
}
