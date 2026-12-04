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
import { AuditReportType } from '@matproof/db';

export class CreateAuditReportDto {
  @ApiProperty({ description: 'Report title' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(500)
  title: string;

  @ApiProperty({ enum: AuditReportType, default: 'custom' })
  @IsEnum(AuditReportType)
  @IsOptional()
  type?: AuditReportType;

  @ApiProperty({ required: false })
  @IsString()
  @IsOptional()
  auditPlanId?: string;

  @ApiProperty({ required: false })
  @IsSensibleDateString()
  @IsOptional()
  auditPeriodStart?: string;

  @ApiProperty({ required: false })
  @IsSensibleDateString()
  @IsNotBefore('auditPeriodStart')
  @IsOptional()
  auditPeriodEnd?: string;

  @ApiProperty({ required: false })
  @IsString()
  @IsOptional()
  executiveSummary?: string;

  @ApiProperty({ required: false })
  @IsString()
  @IsOptional()
  scope?: string;

  @ApiProperty({ required: false })
  @IsString()
  @IsOptional()
  methodology?: string;
}
