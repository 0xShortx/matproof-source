import { ApiProperty } from '@nestjs/swagger';
import { IsEnum, IsNotEmpty } from 'class-validator';

export enum EnisaStage {
  early_warning = 'early_warning',
  notification = 'notification',
  final_report = 'final_report',
}

export class EnisaNotificationDto {
  @ApiProperty({
    description: 'ENISA notification stage to advance to',
    enum: EnisaStage,
    example: 'early_warning',
  })
  @IsEnum(EnisaStage)
  @IsNotEmpty()
  stage: EnisaStage;
}
