import { ApiProperty } from '@nestjs/swagger';
import {
  IsString,
  IsNotEmpty,
  IsOptional,
  IsEnum,
  IsBoolean,
} from 'class-validator';
import { IsSensibleDateString } from '../../common/validators/sensible-date.validator';
import {
  AiSystemProviderType,
  AiRiskCategory,
  AiSystemStatus,
  AiHumanOversightType,
} from '@matproof/db';

export class CreateAiSystemDto {
  @ApiProperty({
    description: 'AI system name',
    example: 'Customer Support Chatbot',
  })
  @IsString()
  @IsNotEmpty()
  name: string;

  @ApiProperty({ description: 'Description of the AI system', required: false })
  @IsOptional()
  @IsString()
  description?: string;

  @ApiProperty({ description: 'Provider or vendor name', required: false })
  @IsOptional()
  @IsString()
  provider?: string;

  @ApiProperty({
    description: 'Provider type',
    enum: AiSystemProviderType,
    default: AiSystemProviderType.third_party,
  })
  @IsOptional()
  @IsEnum(AiSystemProviderType)
  providerType?: AiSystemProviderType;

  @ApiProperty({
    description: 'Intended purpose of the AI system',
    required: false,
  })
  @IsOptional()
  @IsString()
  purpose?: string;

  @ApiProperty({ description: 'Version of the AI system', required: false })
  @IsOptional()
  @IsString()
  version?: string;

  @ApiProperty({
    description: 'Risk category',
    enum: AiRiskCategory,
    required: false,
  })
  @IsOptional()
  @IsEnum(AiRiskCategory)
  riskCategory?: AiRiskCategory;

  @ApiProperty({ description: 'Status', enum: AiSystemStatus, required: false })
  @IsOptional()
  @IsEnum(AiSystemStatus)
  status?: AiSystemStatus;

  @ApiProperty({
    description: 'Human oversight type',
    enum: AiHumanOversightType,
    required: false,
  })
  @IsOptional()
  @IsEnum(AiHumanOversightType)
  humanOversightType?: AiHumanOversightType;

  @ApiProperty({
    description: 'Whether transparency obligation is met',
    required: false,
  })
  @IsOptional()
  @IsBoolean()
  transparencyObligationMet?: boolean;

  @ApiProperty({ description: 'Deployment date', required: false })
  @IsOptional()
  @IsSensibleDateString()
  deployedAt?: string;
}
