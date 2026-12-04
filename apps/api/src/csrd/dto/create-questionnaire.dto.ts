import { ApiProperty } from '@nestjs/swagger';
import {
  IsString,
  IsNotEmpty,
  IsOptional,
  IsInt,
  IsEnum,
  IsEmail,
  Min,
  Max,
} from 'class-validator';
import { IsSensibleDateString } from '../../common/validators/sensible-date.validator';
import { CsrdQuestionnaireType } from '@matproof/db';

export class CreateCsrdQuestionnaireDto {
  @ApiProperty({ description: 'Vendor ESG profile ID', example: 'esg_abc123' })
  @IsString()
  @IsNotEmpty()
  vendorEsgProfileId: string;

  @ApiProperty({
    description: 'Questionnaire type',
    enum: CsrdQuestionnaireType,
  })
  @IsEnum(CsrdQuestionnaireType)
  questionnaireType: CsrdQuestionnaireType;

  @ApiProperty({ description: 'Reporting year', example: 2025 })
  @IsInt()
  @Min(2024)
  @Max(2030)
  reportingYear: number;

  @ApiProperty({
    description: 'Email to send questionnaire to',
    required: false,
  })
  @IsOptional()
  @IsEmail()
  sentToEmail?: string;

  @ApiProperty({ description: 'Due date for submission', required: false })
  @IsOptional()
  @IsSensibleDateString()
  dueDate?: string;
}
