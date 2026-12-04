import { ApiProperty } from '@nestjs/swagger';
import { IsString, IsNotEmpty, IsOptional, MaxLength, IsObject } from 'class-validator';

export class CreateWorkpaperDto {
  @ApiProperty({ description: 'Workpaper title' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(500)
  title: string;

  @ApiProperty({ required: false })
  @IsString()
  @IsOptional()
  @MaxLength(5000)
  description?: string;

  @ApiProperty({ description: 'Area covered (e.g., "Access Controls")' })
  @IsString()
  @IsNotEmpty()
  area: string;

  @ApiProperty({ required: false, description: 'Rich text content (JSON)' })
  @IsObject()
  @IsOptional()
  content?: Record<string, unknown>;

  @ApiProperty({ required: false })
  @IsString()
  @IsOptional()
  conclusion?: string;

  @ApiProperty({ required: false, description: 'Reference number (e.g., WP-001)' })
  @IsString()
  @IsOptional()
  reference?: string;
}
