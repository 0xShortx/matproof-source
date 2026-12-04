import { ApiProperty } from '@nestjs/swagger';
import { IsOptional, IsString, IsEnum } from 'class-validator';

import { IsSensibleDateString } from '../../common/validators/sensible-date.validator';
// These enums must match the Prisma-generated ones.
// We re-declare here for class-validator since @matproof/db may not export them yet.
enum CsrdWaveDto {
  wave_1 = 'wave_1',
  wave_2 = 'wave_2',
  wave_3 = 'wave_3',
  wave_4 = 'wave_4',
  omnibus_amended = 'omnibus_amended',
}

enum CsrdDeadlineStatusDto {
  not_started = 'not_started',
  planning = 'planning',
  data_collection = 'data_collection',
  reporting = 'reporting',
  under_assurance = 'under_assurance',
  filed = 'filed',
}

enum CsrdAssuranceLevelDto {
  limited = 'limited',
  reasonable = 'reasonable',
}

export class UpdateDeadlinesDto {
  @ApiProperty({
    description: 'Override CSRD wave (auto-calculated if omitted)',
    enum: CsrdWaveDto,
    required: false,
  })
  @IsOptional()
  @IsEnum(CsrdWaveDto)
  wave?: CsrdWaveDto;

  @ApiProperty({
    description: 'Override deadline status',
    enum: CsrdDeadlineStatusDto,
    required: false,
  })
  @IsOptional()
  @IsEnum(CsrdDeadlineStatusDto)
  status?: CsrdDeadlineStatusDto;

  @ApiProperty({
    description: 'Override assurance level',
    enum: CsrdAssuranceLevelDto,
    required: false,
  })
  @IsOptional()
  @IsEnum(CsrdAssuranceLevelDto)
  assuranceLevel?: CsrdAssuranceLevelDto;

  @ApiProperty({ description: 'Override assurance deadline', required: false })
  @IsOptional()
  @IsSensibleDateString()
  assuranceDeadline?: string;

  @ApiProperty({ description: 'Notes', required: false })
  @IsOptional()
  @IsString()
  notes?: string;
}
