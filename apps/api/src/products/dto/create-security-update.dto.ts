import { ApiProperty } from '@nestjs/swagger';
import {
  IsString,
  IsNotEmpty,
  IsOptional,
  IsBoolean,
  IsArray,
} from 'class-validator';

import { IsSensibleDateString } from '../../common/validators/sensible-date.validator';
export class CreateSecurityUpdateDto {
  @ApiProperty({
    description: 'Version of the security update',
    example: '2.1.1',
  })
  @IsString()
  @IsNotEmpty()
  version: string;

  @ApiProperty({
    description: 'Release date of the security update',
    example: '2026-03-27',
  })
  @IsSensibleDateString()
  @IsNotEmpty()
  releaseDate: string;

  @ApiProperty({
    description: 'Description of the security update',
    required: false,
  })
  @IsOptional()
  @IsString()
  description?: string;

  @ApiProperty({
    description: 'CVE IDs addressed by this update',
    required: false,
    example: ['CVE-2026-1234', 'CVE-2026-5678'],
  })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  cveIds?: string[];

  @ApiProperty({
    description: 'Whether this is an emergency security update',
    required: false,
    default: false,
  })
  @IsOptional()
  @IsBoolean()
  isEmergency?: boolean;
}
