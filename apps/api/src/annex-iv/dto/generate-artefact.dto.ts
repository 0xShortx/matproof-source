import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsBoolean, IsOptional } from 'class-validator';

export class GenerateArtefactDto {
  @ApiPropertyOptional({
    description:
      'Write the generated artefact into the corresponding Annex IV section. Default false — generating a view of existing data should never silently overwrite what an author wrote into the technical file.',
    default: false,
  })
  @IsOptional()
  @IsBoolean()
  persist?: boolean;
}
