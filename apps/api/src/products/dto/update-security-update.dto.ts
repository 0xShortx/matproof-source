import { ApiProperty } from '@nestjs/swagger';
import { IsString, IsOptional, IsBoolean, IsArray } from 'class-validator';

import { IsSensibleDateString } from '../../common/validators/sensible-date.validator';
export class UpdateSecurityUpdateDto {
  @ApiProperty({
    description: 'Version of the security update',
    required: false,
  })
  @IsOptional()
  @IsString()
  version?: string;

  @ApiProperty({
    description: 'Release date of the security update',
    required: false,
  })
  @IsOptional()
  @IsSensibleDateString()
  releaseDate?: string;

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
  })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  cveIds?: string[];

  @ApiProperty({
    description: 'Whether this is an emergency security update',
    required: false,
  })
  @IsOptional()
  @IsBoolean()
  isEmergency?: boolean;
}
