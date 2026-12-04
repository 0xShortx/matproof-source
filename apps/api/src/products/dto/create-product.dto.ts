import { ApiProperty } from '@nestjs/swagger';
import {
  IsString,
  IsNotEmpty,
  IsOptional,
  IsEnum,
  IsInt,
  IsEmail,
  IsUrl,
} from 'class-validator';
import { IsSensibleDateString } from '../../common/validators/sensible-date.validator';
import { CraProductClass } from '@matproof/db';

export class CreateProductDto {
  @ApiProperty({
    description: 'Product name',
    example: 'Smart Home Hub v2',
  })
  @IsString()
  @IsNotEmpty()
  name: string;

  @ApiProperty({
    description: 'Product description',
    required: false,
    example: 'IoT gateway for smart home devices with wireless connectivity',
  })
  @IsOptional()
  @IsString()
  description?: string;

  @ApiProperty({
    description: 'Product version',
    required: false,
    example: '2.1.0',
  })
  @IsOptional()
  @IsString()
  version?: string;

  @ApiProperty({
    description: 'CRA product classification',
    enum: CraProductClass,
    default: CraProductClass.default_class,
  })
  @IsOptional()
  @IsEnum(CraProductClass)
  craClass?: CraProductClass;

  @ApiProperty({
    description: 'Security contact email address (CRA Art. 13)',
    required: false,
    example: 'security@example.com',
  })
  @IsOptional()
  @IsEmail()
  securityContactEmail?: string;

  @ApiProperty({
    description: 'Security contact URL for vulnerability reporting',
    required: false,
    example: 'https://example.com/.well-known/security.txt',
  })
  @IsOptional()
  @IsUrl()
  securityContactUrl?: string;

  @ApiProperty({
    description: 'Product release date',
    required: false,
  })
  @IsOptional()
  @IsSensibleDateString()
  releaseDate?: string;

  @ApiProperty({
    description: 'Support period in years (CRA minimum: 5)',
    required: false,
    default: 5,
  })
  @IsOptional()
  @IsInt()
  supportPeriodYears?: number;
}
