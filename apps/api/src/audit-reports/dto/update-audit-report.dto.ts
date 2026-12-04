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
import { AuditReportStatus } from '@matproof/db';

export class UpdateAuditReportDto {
  @ApiProperty({ required: false })
  @IsString()
  @IsOptional()
  @MaxLength(500)
  title?: string;

  @ApiProperty({ enum: AuditReportStatus, required: false })
  @IsEnum(AuditReportStatus)
  @IsOptional()
  status?: AuditReportStatus;

  @ApiProperty({ required: false })
  @IsInt()
  @IsOptional()
  version?: number;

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

  @ApiProperty({ required: false })
  @IsString()
  @IsOptional()
  systemDescription?: string;

  @ApiProperty({ required: false })
  @IsString()
  @IsOptional()
  controlEnvironment?: string;

  @ApiProperty({ required: false })
  @IsString()
  @IsOptional()
  findingsSummary?: string;

  @ApiProperty({ required: false })
  @IsString()
  @IsOptional()
  recommendations?: string;

  @ApiProperty({ required: false })
  @IsString()
  @IsOptional()
  conclusion?: string;

  @ApiProperty({ required: false, nullable: true })
  @IsSensibleDateString()
  @IsOptional()
  auditPeriodStart?: string | null;

  @ApiProperty({ required: false, nullable: true })
  @IsSensibleDateString()
  @IsNotBefore('auditPeriodStart')
  @IsOptional()
  auditPeriodEnd?: string | null;

  @ApiProperty({ required: false, nullable: true })
  @IsSensibleDateString()
  @IsOptional()
  reportDate?: string | null;
}
