import {
  IsEnum,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Min,
} from 'class-validator';
import { IsSensibleDateString } from '../../common/validators/sensible-date.validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  ControlTestType,
  ControlTestMethod,
  ControlTestSamplingMethod,
} from '@matproof/db';

export class CreateControlTestDto {
  @ApiProperty({ description: 'Control being tested' })
  @IsString()
  controlId: string;

  @ApiProperty({ description: 'Test name' })
  @IsString()
  name: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  description?: string;

  @ApiProperty({ enum: ControlTestType })
  @IsEnum(ControlTestType)
  testType: ControlTestType;

  @ApiProperty({ enum: ControlTestMethod })
  @IsEnum(ControlTestMethod)
  method: ControlTestMethod;

  @ApiProperty({ description: 'Date the test was performed (ISO 8601)' })
  // @IsNotEmpty is load-bearing: IsSensibleDateString now maps '' to undefined
  // so optional date fields stop rejecting an untouched date input, and an
  // undefined value passes the constraint. This is the one required date field
  // in the API, so it has to say so itself.
  @IsNotEmpty()
  @IsSensibleDateString()
  testDate: string;

  @ApiPropertyOptional({ description: 'Operating-effectiveness period start' })
  @IsOptional()
  @IsSensibleDateString()
  periodStart?: string;

  @ApiPropertyOptional({ description: 'Operating-effectiveness period end' })
  @IsOptional()
  @IsSensibleDateString()
  periodEnd?: string;

  @ApiPropertyOptional({ description: 'Total population size' })
  @IsOptional()
  @IsInt()
  @Min(0)
  populationSize?: number;

  @ApiPropertyOptional({ enum: ControlTestSamplingMethod })
  @IsOptional()
  @IsEnum(ControlTestSamplingMethod)
  samplingMethod?: ControlTestSamplingMethod;

  @ApiPropertyOptional({
    description: 'Framework instance this test evidences',
  })
  @IsOptional()
  @IsString()
  frameworkInstanceId?: string;

  @ApiPropertyOptional({
    description: 'Member who performed the test (defaults to the caller)',
  })
  @IsOptional()
  @IsString()
  testerId?: string;
}
