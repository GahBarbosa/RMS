import { Body, Controller, Get, Header, Param, ParseUUIDPipe, Post, Req } from '@nestjs/common';
import type { Request } from 'express';
import { Access, sessionToken } from '../identity/access.guard.js';
import { IdentityService } from '../identity/identity.service.js';
import { CashDrawerService } from './cash-drawer.service.js';
import { CreateCashDrawerDto, AdjustDrawerBalanceDto, CorrectWithdrawalDto, DrawerWithdrawalDto } from './cash-drawer.dto.js';
@Controller('cash-drawers')
@Access(['MANAGER'])
export class CashDrawerController {
  constructor(private readonly drawers: CashDrawerService, private readonly identity: IdentityService) {}
  @Get() @Header('Cache-Control', 'no-store')
  list() { return this.drawers.list(); }
  @Post()
  async create(@Body() dto: CreateCashDrawerDto, @Req() request: Request) { return this.drawers.create(dto, await this.identity.employee(sessionToken(request))); }
  @Post(':id/withdrawals')
  async withdraw(@Param('id', ParseUUIDPipe) id: string, @Body() dto: DrawerWithdrawalDto, @Req() request: Request) { return this.drawers.withdraw(id, dto, await this.identity.employee(sessionToken(request))); }
  @Post(':id/balance')
  async adjust(@Param('id', ParseUUIDPipe) id: string, @Body() dto: AdjustDrawerBalanceDto, @Req() request: Request) { return this.drawers.adjust(id, dto, await this.identity.employee(sessionToken(request))); }
  @Post(':id/withdrawals/:movementId/correct')
  async correct(@Param('id', ParseUUIDPipe) id: string, @Param('movementId', ParseUUIDPipe) movementId: string, @Body() dto: CorrectWithdrawalDto, @Req() request: Request) { return this.drawers.correctWithdrawal(id, movementId, dto, await this.identity.employee(sessionToken(request))); }
}
