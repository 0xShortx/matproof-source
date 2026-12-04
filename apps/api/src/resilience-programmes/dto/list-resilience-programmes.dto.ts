import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsIn, IsInt, IsOptional, IsString, Max, Min } from 'class-validator';
import { ResilienceProgrammeStatus } from '@matproof/db';

export class ListResilienceProgrammesQueryDto {
  @ApiPropertyOptional({ description: 'Filter by the DORA framework instance.' })
  @IsOptional()
  @IsString()
  frameworkInstanceId?: string;

  @ApiPropertyOptional({
    enum: ResilienceProgrammeStatus,
    description: 'Filter by lifecycle status.',
  })
  @IsOptional()
  @IsIn(Object.values(ResilienceProgrammeStatus))
  status?: ResilienceProgrammeStatus;

  @ApiPropertyOptional({ default: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number;

  @ApiPropertyOptional({ default: 25 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  pageSize?: number;
}
