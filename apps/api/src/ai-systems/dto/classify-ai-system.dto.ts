import { ApiProperty } from '@nestjs/swagger';
import {
  IsBoolean,
  IsEnum,
  IsOptional,
} from 'class-validator';
import {
  AiAnnexIiiCategory,
} from '@matproof/db';

export class ClassifyAiSystemDto {
  @ApiProperty({
    description: 'Is the system used for any Art. 5 prohibited practice?',
    example: false,
  })
  @IsBoolean()
  isProhibited: boolean;

  @ApiProperty({
    description: 'Is the system a safety component of a product covered by EU harmonisation legislation?',
    example: false,
  })
  @IsBoolean()
  isSafetyComponent: boolean;

  @ApiProperty({
    description: 'Does the system fall under Annex III high-risk categories?',
    example: true,
  })
  @IsBoolean()
  isAnnexIii: boolean;

  @ApiProperty({
    description: 'Annex III category (required if isAnnexIii is true)',
    enum: AiAnnexIiiCategory,
    required: false,
  })
  @IsOptional()
  @IsEnum(AiAnnexIiiCategory)
  annexIiiCategory?: AiAnnexIiiCategory;

  @ApiProperty({
    description: 'Does the system interact directly with natural persons?',
    example: true,
  })
  @IsBoolean()
  interactsWithPersons: boolean;

  @ApiProperty({
    description: 'Does the system generate or manipulate content (deepfakes, text)?',
    example: false,
  })
  @IsBoolean()
  generatesContent: boolean;
}
