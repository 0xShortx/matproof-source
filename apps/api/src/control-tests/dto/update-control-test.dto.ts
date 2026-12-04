import { IsEnum, IsInt, IsOptional, IsString, Min } from 'class-validator';
import { IsSensibleDateString } from '../../common/validators/sensible-date.validator';
import { ApiPropertyOptional } from '@nestjs/swagger';
import {
  ControlTestMethod,
  ControlTestSamplingMethod,
  ControlTestStatus,
  ControlTestDesignConclusion,
  ControlTestOperatingConclusion,
} from '@matproof/db';

export class UpdateControlTestDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  name?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  description?: string;

  @ApiPropertyOptional({ enum: ControlTestMethod })
  @IsOptional()
  @IsEnum(ControlTestMethod)
  method?: ControlTestMethod;

  @ApiPropertyOptional()
  @IsOptional()
  @IsSensibleDateString()
  testDate?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsSensibleDateString()
  periodStart?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsSensibleDateString()
  periodEnd?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsInt()
  @Min(0)
  populationSize?: number;

  @ApiPropertyOptional({ enum: ControlTestSamplingMethod })
  @IsOptional()
  @IsEnum(ControlTestSamplingMethod)
  samplingMethod?: ControlTestSamplingMethod;

  @ApiPropertyOptional({ enum: ControlTestDesignConclusion })
  @IsOptional()
  @IsEnum(ControlTestDesignConclusion)
  designConclusion?: ControlTestDesignConclusion;

  @ApiPropertyOptional({ enum: ControlTestOperatingConclusion })
  @IsOptional()
  @IsEnum(ControlTestOperatingConclusion)
  operatingConclusion?: ControlTestOperatingConclusion;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  conclusion?: string;

  @ApiPropertyOptional({
    enum: ControlTestStatus,
    description:
      'Use draft/in_progress/completed; review via the review endpoint',
  })
  @IsOptional()
  @IsEnum(ControlTestStatus)
  status?: ControlTestStatus;
}
