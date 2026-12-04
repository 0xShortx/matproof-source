import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsEnum, IsInt, IsOptional, IsString, Max, Min } from 'class-validator';
import { FriaStatus } from '@matproof/db';

export class ListFriaQueryDto {
  @ApiPropertyOptional({ description: 'Filter by AI System ID' })
  @IsOptional()
  @IsString()
  aiSystemId?: string;

  @ApiPropertyOptional({ description: 'Filter by status', enum: FriaStatus })
  @IsOptional()
  @IsEnum(FriaStatus)
  status?: FriaStatus;

  @ApiPropertyOptional({ description: 'Page (1-based)', default: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number = 1;

  @ApiPropertyOptional({ description: 'Page size', default: 25, maximum: 100 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  pageSize?: number = 25;
}
