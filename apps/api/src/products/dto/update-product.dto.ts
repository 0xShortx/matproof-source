import { PartialType } from '@nestjs/swagger';
import { CreateProductDto } from './create-product.dto';
import { ApiProperty } from '@nestjs/swagger';
import { IsOptional, IsEnum, IsBoolean } from 'class-validator';
import { IsSensibleDateString } from '../../common/validators/sensible-date.validator';
import { ProductStatus, ProductConformityStatus } from '@matproof/db';

export class UpdateProductDto extends PartialType(CreateProductDto) {
  @ApiProperty({
    description: 'Product lifecycle status',
    enum: ProductStatus,
    required: false,
  })
  @IsOptional()
  @IsEnum(ProductStatus)
  status?: ProductStatus;

  @ApiProperty({
    description: 'Conformity assessment status',
    enum: ProductConformityStatus,
    required: false,
  })
  @IsOptional()
  @IsEnum(ProductConformityStatus)
  conformityStatus?: ProductConformityStatus;

  @ApiProperty({
    description: 'Whether CE marking has been applied',
    required: false,
  })
  @IsOptional()
  @IsBoolean()
  ceMarkingApplied?: boolean;

  @ApiProperty({
    description: 'End of support date',
    required: false,
  })
  @IsOptional()
  @IsSensibleDateString()
  endOfSupportDate?: string;
}
