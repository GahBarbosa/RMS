import { requireOpenCashShift } from '../cash-shifts/cash-shift.rules.js';
import { BadRequestException, Body, ConflictException, Controller, Get, Header, NotFoundException, Param, ParseUUIDPipe, Post, Query, Req } from '@nestjs/common';
import { IsEnum, IsInt, IsString, IsUUID, Length, Matches, Max, Min } from 'class-validator';
import type { Request } from 'express';
import { PaymentMethod, Prisma } from '../../generated/prisma/client.js';
import { Access, sessionToken } from '../identity/access.guard.js';
import { IdentityService } from '../identity/identity.service.js';
import { PrismaService } from '../service-sessions/prisma.service.js';
import { applyPayment } from '../checkout/payment-rules.js';

export class CreateCustomerDto {
  @IsString() @Length(2, 100) @Matches(/\S/) name: string;
  @IsString() @Matches(/^\+?[0-9 ()-]{8,25}$/) phone: string;
}
export class DebtReceiptDto {
  @IsUUID() requestId: string;
  @IsInt() @Min(1) @Max(2147483647) amountInCents: number;
  @IsInt() @Min(1) @Max(2147483647) expectedBalanceInCents: number;
  @IsEnum(PaymentMethod) method: PaymentMethod;
}
@Controller('customers')
@Access(['RECEPTION'])
export class CustomersController {
  constructor(private readonly db: PrismaService, private readonly identity: IdentityService) {}

  @Get() @Header('Cache-Control', 'no-store')
  list(@Query('search') search = '') {
    const value = search.trim().slice(0, 100), digits = value.replace(/\D/g, '');
    return this.db.customer.findMany({ where: value ? { OR: [{ name: { contains: value, mode: 'insensitive' } }, ...(digits ? [{ phone: { contains: digits } }] : [])] } : {}, orderBy: [{ name: 'asc' }, { id: 'asc' }], take: 50, select: { id: true, name: true, phone: true } });
  }

  @Post()
  async create(@Body() dto: CreateCustomerDto) {
    const name = dto.name.trim(), phone = dto.phone.replace(/\D/g, '');
    if (name.length < 2 || phone.length < 8 || phone.length > 15) throw new BadRequestException('Informe nome e telefone com DDD válidos.');
    try { return await this.db.customer.create({ data: { name, phone } }); }
    catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') throw new ConflictException('Já existe cliente com esse telefone. Consulte o cadastro.');
      throw error;
    }
  }

  @Get('accounts') @Access(['MANAGER']) @Header('Cache-Control', 'no-store')
  async accounts(@Query('search') search = '') {
    const value = search.trim().slice(0, 100), digits = value.replace(/\D/g, '');
    const customers = await this.db.customer.findMany({ where: value ? { OR: [{ name: { contains: value, mode: 'insensitive' } }, ...(digits ? [{ phone: { contains: digits } }] : [])] } : {}, include: { debts: { select: { amountInCents: true, paidInCents: true } } }, orderBy: [{ name: 'asc' }, { id: 'asc' }] });
    return customers.map(({ debts, ...customer }) => ({ ...customer, balanceInCents: -debts.reduce((sum, debt) => sum + debt.amountInCents - debt.paidInCents, 0) }));
  }

  @Get(':id/account') @Access(['MANAGER']) @Header('Cache-Control', 'no-store')
  async account(@Param('id', ParseUUIDPipe) id: string) {
    const customer = await this.db.customer.findUnique({ where: { id } });
    if (!customer) throw new NotFoundException('Cliente não encontrado.');
    const closings = await this.db.tabPayment.findMany({ where: { customerId: id }, orderBy: [{ paidAt: 'desc' }, { id: 'desc' }], include: { debt: { include: { receipts: { orderBy: { createdAt: 'asc' }, include: { employee: { select: { name: true } } } } } }, employee: { select: { name: true } } } });
    const receipts = await this.db.paymentReceipt.findMany({ where: { number: { in: [...new Set(closings.map((closing) => closing.number))] } }, orderBy: { createdAt: 'asc' }, select: { number: true, openedAt: true, amountInCents: true, method: true, createdAt: true } });
    return { ...customer, balanceInCents: -closings.reduce((sum, closing) => sum + (closing.debt ? closing.debt.amountInCents - closing.debt.paidInCents : 0), 0), closings: closings.map((closing) => ({ ...closing, payments: receipts.filter((receipt) => receipt.number === closing.number && receipt.openedAt.getTime() === closing.openedAt?.getTime()) })) };
  }

  @Post('debts/:id/payments') @Access(['MANAGER'])
  async payDebt(@Param('id', ParseUUIDPipe) id: string, @Body() dto: DebtReceiptDto, @Req() request: Request) {
    const employee = await this.identity.employee(sessionToken(request));
    try {
      return await this.db.$transaction(async (tx) => {
        const previous = await tx.customerDebtReceipt.findUnique({ where: { requestId: dto.requestId } });
        if (previous) {
          if (previous.debtId !== id || previous.amountInCents !== dto.amountInCents || previous.method !== dto.method) throw new ConflictException('Identificador já utilizado em outro pagamento.');
          return previous;
        }
        const debt = await tx.customerDebt.findUnique({ where: { id } });
        if (!debt) throw new NotFoundException('Dívida não encontrada.');
        applyPayment(debt.amountInCents, debt.paidInCents, dto.amountInCents, dto.expectedBalanceInCents);
        const cashShiftId = await requireOpenCashShift(tx, employee.id);
        await tx.customerDebt.update({ where: { id }, data: { paidInCents: { increment: dto.amountInCents } } });
        return tx.customerDebtReceipt.create({ data: { cashShiftId, requestId: dto.requestId, debtId: id, employeeId: employee.id, amountInCents: dto.amountInCents, method: dto.method } });
      }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && ['P2002', 'P2034'].includes(error.code)) throw new ConflictException('O saldo mudou. Atualize e tente novamente.');
      throw error;
    }
  }
}
