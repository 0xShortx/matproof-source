import { Type } from 'class-transformer';
import {
  IsArray,
  IsBoolean,
  IsEnum,
  IsObject,
  IsOptional,
  IsString,
  MaxLength,
  MinLength,
  ValidateNested,
} from 'class-validator';

import { IsSensibleDateString } from '../../common/validators/sensible-date.validator';
class CheckDetailsDto {
  @IsString()
  @MaxLength(100)
  method: string;

  @IsString()
  @MaxLength(2000)
  raw: string;

  @IsString()
  @MaxLength(1000)
  message: string;

  @IsString()
  @MaxLength(500)
  @IsOptional()
  exception?: string;
}

export class CheckResultDto {
  @IsEnum([
    'disk_encryption',
    'antivirus',
    'password_policy',
    'screen_lock',
    'firewall',
    'os_patch_freshness',
    'av_signature_freshness',
    'backup',
    'mdm_enrollment',
    'idle_lock_verified',
    'installed_apps',
  ])
  checkType:
    | 'disk_encryption'
    | 'antivirus'
    | 'password_policy'
    | 'screen_lock'
    | 'firewall'
    | 'os_patch_freshness'
    | 'av_signature_freshness'
    | 'backup'
    | 'mdm_enrollment'
    | 'idle_lock_verified'
    | 'installed_apps';

  @IsBoolean()
  passed: boolean;

  @ValidateNested()
  @Type(() => CheckDetailsDto)
  @IsObject()
  @IsOptional()
  details?: CheckDetailsDto;

  @IsSensibleDateString()
  checkedAt: string;
}

/**
 * One row in the installed-apps inventory the agent reports every 6h.
 * Validated with class-validator decorators so the NestJS ValidationPipe
 * (whitelist + forbidNonWhitelisted) doesn't strip any fields.
 */
export class InstalledAppDto {
  @IsString()
  @MinLength(1)
  @MaxLength(255)
  name: string;

  @IsString()
  @MinLength(1)
  @MaxLength(255)
  version: string;

  @IsString()
  @IsOptional()
  @MaxLength(255)
  bundleId?: string;

  @IsString()
  @IsOptional()
  @MaxLength(1024)
  path?: string;

  @IsEnum(['app', 'browser_extension'])
  @IsOptional()
  kind?: 'app' | 'browser_extension';

  @IsString()
  @IsOptional()
  @MaxLength(255)
  extensionId?: string;

  @IsString()
  @IsOptional()
  @MaxLength(100)
  browser?: string;
}

export class CheckInDto {
  @IsString()
  @MinLength(1)
  deviceId: string;

  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => CheckResultDto)
  checks: CheckResultDto[];

  @IsString()
  @IsOptional()
  agentVersion?: string;

  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => InstalledAppDto)
  @IsOptional()
  installedApps?: InstalledAppDto[];
}
