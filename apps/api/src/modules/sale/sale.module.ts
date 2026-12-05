import { Module } from '@nestjs/common';
import { SaleController } from './sale.controller';
import { SaleService } from './sale.service';
import { InventoryModule } from '../inventory/inventory.module';
import { SignificantEventModule } from '../significant-event/significant-event.module';
import { MailModule } from '../mail/mail.module';
import { FacturasModule } from '../facturas/facturas.module';

@Module({
  imports: [
    InventoryModule,
    SignificantEventModule,
    MailModule,
    FacturasModule,
  ],
  controllers: [SaleController],
  providers: [SaleService],
  exports: [SaleService],
})
export class SaleModule {}