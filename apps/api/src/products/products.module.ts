import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { ProductsController } from './products.controller';
import { ProductsService } from './products.service';
import { VulnerabilitiesService } from './vulnerabilities.service';
import { EnisaService } from './enisa.service';
import { ProductPdfGenerator } from './product-pdf-generator';

@Module({
  imports: [AuthModule],
  controllers: [ProductsController],
  providers: [
    ProductsService,
    VulnerabilitiesService,
    EnisaService,
    ProductPdfGenerator,
  ],
  exports: [ProductsService],
})
export class ProductsModule {}
