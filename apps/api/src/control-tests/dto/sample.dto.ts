import { IsEnum, IsOptional, IsString } from 'class-validator';
import { IsSensibleDateString } from '../../common/validators/sensible-date.validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { ControlTestSampleResult } from '@matproof/db';

export class CreateSampleDto {
  @ApiProperty({ description: 'Identifier of the sampled item' })
  @IsString()
  sampleRef: string;

  @ApiProperty({ enum: ControlTestSampleResult })
  @IsEnum(ControlTestSampleResult)
  result: ControlTestSampleResult;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  note?: string;

  @ApiPropertyOptional({ description: 'EvidenceLink backing this sample' })
  @IsOptional()
  @IsString()
  evidenceLinkId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsSensibleDateString()
  testedAt?: string;
}

export class UpdateSampleDto {
  @ApiPropertyOptional({ enum: ControlTestSampleResult })
  @IsOptional()
  @IsEnum(ControlTestSampleResult)
  result?: ControlTestSampleResult;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  note?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  evidenceLinkId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsSensibleDateString()
  testedAt?: string;
}
