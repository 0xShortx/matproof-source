import { ApiProperty } from '@nestjs/swagger';
import { IsString, IsEnum, IsOptional, MaxLength, IsObject } from 'class-validator';
import { WorkpaperStatus } from '@matproof/db';

export class UpdateWorkpaperDto {
  @ApiProperty({ required: false })
  @IsString()
  @IsOptional()
  @MaxLength(500)
  title?: string;

  @ApiProperty({ required: false })
  @IsString()
  @IsOptional()
  @MaxLength(5000)
  description?: string;

  @ApiProperty({ required: false })
  @IsString()
  @IsOptional()
  area?: string;

  @ApiProperty({ enum: WorkpaperStatus, required: false })
  @IsEnum(WorkpaperStatus)
  @IsOptional()
  status?: WorkpaperStatus;

  @ApiProperty({ required: false })
  @IsObject()
  @IsOptional()
  content?: Record<string, unknown>;

  @ApiProperty({ required: false })
  @IsString()
  @IsOptional()
  conclusion?: string;

  @ApiProperty({ required: false })
  @IsString()
  @IsOptional()
  reference?: string;

  @ApiProperty({ required: false })
  @IsString()
  @IsOptional()
  reviewedById?: string;
}
