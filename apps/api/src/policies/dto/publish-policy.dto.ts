import { ApiProperty } from '@nestjs/swagger';
import { IsOptional, IsString } from 'class-validator';

export class PublishPolicyDto {
  @ApiProperty({
    description: 'Changelog entry describing what changed in this version',
    example: 'Updated data retention section to comply with new DORA requirements',
    required: false,
  })
  @IsOptional()
  @IsString()
  changelog?: string;
}
