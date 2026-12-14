import { Body, Controller, Get, Param, ParseIntPipe, Post, Query, Request, Res } from '@nestjs/common';
import type { Response } from 'express';
import { SaleService } from './sale.service';
import { SaleStoreDto, AnularFacturaDto } from './dto/sale.dto';
import { SaleQueryDto } from './dto/sale-query.dto';
import { MinorSaleQueryDto } from './dto/minor-sale-query.dto';
import { CheckAbility } from '../authorization/decorators/check-ability.decorator';
import { Action } from '../authorization/enums/action.enum';
import { SaleContext } from './sale.service';

/** Datos de sesión que el JWT adjunta a la petición. */
function saleContext(req: any): SaleContext {
  return {
    userId: req?.user?.id,
    branchOfficeId: req?.user?.branchOfficeId,
    pointSaleId: req?.user?.pointSaleId,
  };
}

@Controller('sale')
export class SaleController {
  constructor(private readonly saleService: SaleService) {}

  @CheckAbility({ action: Action.Read, subject: 'Sale' })
  @Get('get_type_money_sale')
  async getTypeMoneySale() {
    return this.saleService.getTypeMoneySale();
  }

  @CheckAbility({ action: Action.Read, subject: 'Sale' })
  @Get()
  async index(@Query() q: SaleQueryDto) {
    return this.saleService.index(q);
  }

  @CheckAbility({ action: Action.Read, subject: 'Report' })
  @Get('export')
  async export(@Query() q: SaleQueryDto, @Res() res: Response) {
    const buffer = await this.saleService.exportExcel(q);
    const stamp = new Date().toISOString().slice(0, 10);
    res.setHeader(
      'Content-Type',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    );
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="reporte-ventas-${stamp}.xlsx"`,
    );
    res.send(buffer);
  }

  @CheckAbility({ action: Action.Read, subject: 'NoteSale' })
  @Get('notes')
  async notasVenta(@Query('page') page?: string, @Query('pageSize') pageSize?: string) {
    return this.saleService.notasVenta({
      page: page ? Number(page) : undefined,
      pageSize: pageSize ? Number(pageSize) : undefined,
    });
  }

  /** Ventas pendientes de facturar con total < 5 Bs (factura 99003). */
  @CheckAbility({ action: Action.Read, subject: 'Sale' })
  @Get('minor_sales')
  async minorSales(@Query() q: MinorSaleQueryDto, @Request() req: any) {
    return this.saleService.minorSales(q, saleContext(req));
  }

  @CheckAbility({ action: Action.Create, subject: 'Sale' })
  @Post('store')
  async store(@Body() body: SaleStoreDto, @Request() req: any) {
    return this.saleService.store(body, saleContext(req));
  }

  @CheckAbility({ action: Action.Create, subject: 'NoteSale' })
  @Post('store_note')
  async storeNote(@Body() body: SaleStoreDto, @Request() req: any) {
    return this.saleService.storeNote(body, saleContext(req));
  }

  @CheckAbility({ action: Action.Delete, subject: 'Sale' })
  @Post('anular')
  async anular(@Body() body: AnularFacturaDto, @Request() req: any) {
    return this.saleService.anularFactura(body, req?.user?.id);
  }

  @CheckAbility({ action: Action.Read, subject: 'Sale' })
  @Post(':id/send-email')
  async sendEmail(
    @Param('id', ParseIntPipe) id: number,
    @Body('email') email?: string,
  ) {
    return this.saleService.sendInvoiceEmailManual(id, email);
  }
}
