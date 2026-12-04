import { ApiProperty } from '@nestjs/swagger';
import { IsString, IsOptional, IsInt, Min, Max } from 'class-validator';

export class VectorStoreQueryDto {
  @ApiProperty({
    description: 'The question to answer using the knowledge base',
    example: 'What is our data retention policy?',
  })
  @IsString()
  question: string;

  @ApiProperty({
    description: 'Maximum number of source chunks to retrieve',
    example: 10,
    required: false,
  })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(50)
  topK?: number;
}
