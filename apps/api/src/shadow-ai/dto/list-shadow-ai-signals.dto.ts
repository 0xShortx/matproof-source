import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsIn, IsOptional } from 'class-validator';
import { ShadowAiSignalStatus, ShadowAiSource } from '@matproof/db';

export class ListShadowAiSignalsQueryDto {
  @ApiPropertyOptional({ enum: ShadowAiSignalStatus })
  @IsOptional()
  @IsIn(Object.values(ShadowAiSignalStatus))
  status?: ShadowAiSignalStatus;

  @ApiPropertyOptional({ enum: ShadowAiSource })
  @IsOptional()
  @IsIn(Object.values(ShadowAiSource))
  source?: ShadowAiSource;
}
