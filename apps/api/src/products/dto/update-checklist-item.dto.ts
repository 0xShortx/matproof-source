import { ApiProperty } from '@nestjs/swagger';
import { IsBoolean, IsOptional, IsString } from 'class-validator';

export class UpdateChecklistItemDto {
  @ApiProperty({
    description: 'Whether the checklist item is completed',
  })
  @IsBoolean()
  completed: boolean;

  @ApiProperty({
    description: 'Notes for the checklist item',
    required: false,
  })
  @IsOptional()
  @IsString()
  notes?: string;
}
