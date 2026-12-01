import { Body, Controller, Get, Header, Param, ParseUUIDPipe, Post, Req } from '@nestjs/common';
import type { Request } from 'express';
import { Access, sessionToken } from '../identity/access.guard.js';
import { IdentityService } from '../identity/identity.service.js';
import { CashShiftService } from './cash-shift.service.js';
import { OpenCashShiftDto, CashMovementDto, CloseCashShiftDto, AssignCashDrawerDto } from './cash-shift.dto.js';
@Controller('cash-shifts')
@Access(['CASHIER'])
export class CashShiftController {
  constructor(private readonly shifts: CashShiftService, private readonly identity: IdentityService) {}
  @Get('current') @Header('Cache-Control', 'no-store')
  async current(@Req() request: Request) { return this.shifts.state((await this.identity.employee(sessionToken(request))).id); }
  @Post()
  async open(@Body() dto: OpenCashShiftDto, @Req() request: Request) { return this.shifts.open(dto, await this.identity.employee(sessionToken(request))); }
  @Post(':id/drawer')
  async assignDrawer(@Param('id', ParseUUIDPipe) id: string, @Body() dto: AssignCashDrawerDto, @Req() request: Request) { return this.shifts.assignDrawer(id, dto, (await this.identity.employee(sessionToken(request))).id); }
  @Post(':id/movements')
  async move(@Param('id', ParseUUIDPipe) id: string, @Body() dto: CashMovementDto, @Req() request: Request) { return this.shifts.move(id, dto, (await this.identity.employee(sessionToken(request))).id); }
  @Post(':id/close')
  async close(@Param('id', ParseUUIDPipe) id: string, @Body() dto: CloseCashShiftDto, @Req() request: Request) { return this.shifts.close(id, dto, (await this.identity.employee(sessionToken(request))).id); }
}
