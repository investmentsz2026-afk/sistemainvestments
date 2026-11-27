import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Body,
  Param,
  Query,
  UseGuards,
  Req,
} from '@nestjs/common';
import { LoansService } from './loans.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';

@Controller('loans')
@UseGuards(JwtAuthGuard)
export class LoansController {
  constructor(private readonly loansService: LoansService) {}

  @Post()
  create(@Req() req: any, @Body() data: any) {
    return this.loansService.create(req.user.id, data);
  }

  @Get()
  findAll(@Query() query: any) {
    return this.loansService.findAll(query);
  }

  @Get('stats')
  getStats() {
    return this.loansService.getStats();
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.loansService.findOne(id);
  }

  @Post(':id/installments/:installmentId/pay')
  payInstallment(
    @Param('id') id: string,
    @Param('installmentId') installmentId: string,
    @Body() data: any,
  ) {
    return this.loansService.payInstallment(id, installmentId, data);
  }

  @Post(':id/investments')
  createInvestment(@Param('id') id: string, @Body() data: any) {
    return this.loansService.createInvestment(id, data);
  }

  @Patch(':id/investments/:investmentId')
  updateInvestment(
    @Param('id') id: string,
    @Param('investmentId') investmentId: string,
    @Body() data: any,
  ) {
    return this.loansService.updateInvestment(id, investmentId, data);
  }

  @Delete(':id/investments/:investmentId')
  deleteInvestment(
    @Param('id') id: string,
    @Param('investmentId') investmentId: string,
  ) {
    return this.loansService.deleteInvestment(id, investmentId);
  }

  @Delete(':id')
  delete(@Param('id') id: string) {
    return this.loansService.delete(id);
  }
}
