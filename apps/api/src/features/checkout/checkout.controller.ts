import { paymentCleaningMs, tableCleaningData } from '../service-sessions/table-state.js';
import { requireOpenCashShift } from '../cash-shifts/cash-shift.rules.js';
import { BadRequestException, Body, ConflictException, Controller, Get, Header, Param, Post, Req, Query, NotFoundException } from '@nestjs/common';
import { IsEnum, IsInt, IsISO8601, Max, Min, IsIn, IsString, MaxLength, IsOptional, IsUUID, Length } from 'class-validator';
import { randomUUID } from 'node:crypto';
import { Type } from 'class-transformer';
import type { Request } from 'express';
import { applyPayment } from './payment-rules.js';
import { PaymentMethod, Prisma } from '../../generated/prisma/client.js';
import { Access, sessionToken } from '../identity/access.guard.js';
import { IdentityService } from '../identity/identity.service.js';
import { PrismaService } from '../service-sessions/prisma.service.js';

class PayTabDto {
  @IsOptional()
  @IsUUID()
  requestId?: string;

  @IsOptional()
  @IsInt()
  @Min(0)
  expectedBalanceInCents?: number;

  @IsEnum(PaymentMethod)
  method: PaymentMethod;

  @IsInt()
  @Min(0)
  @Max(2147483647)
  amountInCents: number;

  @IsISO8601()
  openedAt: string;
}

class CreditCloseDto {
  @IsUUID() requestId: string;
  @IsISO8601() openedAt: string;
  @IsInt() @Min(1) @Max(2147483647) expectedBalanceInCents: number;
}

class CancelItemDto {
  @IsString()
  @Length(3, 300)
  reason: string;
}

export class ClosedTabsQuery {
  @IsIn(['number', 'phone', 'name', 'recent'])
  by: 'number' | 'phone' | 'name' | 'recent';

  @IsString()
  @MaxLength(100)
  value: string = "";

  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(100000)
  page: number = 0;
}

@Controller('checkout')
@Access(['CASHIER'])
export class CheckoutController {
  constructor(private readonly db: PrismaService, private readonly identity: IdentityService) {}

  @Get()
  @Header('Cache-Control', 'no-store')
  tabs() {
    return this.db.registeredTab.findMany({
      where: { closedAt: null }, select: { number: true }, orderBy: { number: 'asc' },
    });
  }

  @Get('history')
  @Access(['CASHIER', 'RECEPTION'])
  @Header('Cache-Control', 'no-store')
  async history(@Query() query: ClosedTabsQuery) {
    const digits = query.value.replace(/\D/g, '');
    if ((query.by === 'number' && !/^[0-9]{1,6}$/.test(query.value)) ||
      (query.by === 'phone' && !/^[0-9]{8,13}$/.test(digits)) ||
      (query.by === 'name' && query.value.trim().length < 2)) {
      throw new BadRequestException('Informe uma comanda, telefone com DDD ou nome com pelo menos dois caracteres.');
    }
    const where: Prisma.TabPaymentWhereInput = query.by === 'number' ? { number: digits }
      : query.by === 'phone' ? { customerPhone: { endsWith: digits } }
      : query.by === 'name' ? { customerName: { contains: query.value.trim(), mode: 'insensitive' } } : {};
    const limit = query.by === 'recent' ? 10 : 20;
    const rows = await this.db.tabPayment.findMany({
      where,
      orderBy: [{ paidAt: 'desc' }, { id: 'desc' }],
      skip: query.page * limit, take: limit + 1,
      select: { id: true, number: true, customerName: true, customerPhone: true, paidAt: true, amountInCents: true, method: true, tableName: true, debt: { select: { amountInCents: true, paidInCents: true } } },
    });
    const registrations = await this.db.registeredTab.findMany({ where: { number: { in: rows.map((row) => row.number) } }, select: { number: true, closedAt: true } });
    return { entries: rows.slice(0, limit).map((row) => ({
      ...row, canReactivate: Date.now() - row.paidAt.getTime() <= 3600000 &&
        registrations.some((entry) => entry.number === row.number && entry.closedAt?.getTime() === row.paidAt.getTime()),
    })), hasMore: query.by !== 'recent' && rows.length > limit };
  }

  @Get('history/:id')
  @Access(['CASHIER', 'RECEPTION'])
  @Header('Cache-Control', 'no-store')
  async closedTab(@Param('id') id: string) {
    // Avoid passing malformed UUIDs to PostgreSQL.
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) throw new BadRequestException('Fechamento inválido.');
    const payment = await this.db.tabPayment.findUnique({
      where: { id },
      select: { id: true, number: true, customerName: true, customerPhone: true, openedAt: true, paidAt: true, amountInCents: true, method: true, tableName: true, itemsSnapshot: true, debt: { select: { amountInCents: true, paidInCents: true } }, employee: { select: { name: true } } },
    });
    if (!payment) throw new NotFoundException('Fechamento não encontrado.');
    const registration = await this.db.registeredTab.findUnique({ where: { number: payment.number } });
    const payments = payment.openedAt ? await this.db.paymentReceipt.findMany({
      where: { number: payment.number, openedAt: payment.openedAt },
      select: { amountInCents: true, method: true, createdAt: true }, orderBy: { createdAt: 'asc' },
    }) : [];
    return { ...payment, payments, canReactivate: Date.now() - payment.paidAt.getTime() <= 3600000 && registration?.closedAt?.getTime() === payment.paidAt.getTime() };
  }

  @Post('history/:id/reactivate')
  @Access(['CASHIER', 'RECEPTION'])
  async reactivate(@Param('id') id: string) {
    if (!/^[0-9a-f-]{36}$/i.test(id)) throw new BadRequestException('Fechamento inválido.');
    try {
      return await this.db.$transaction(async (tx) => {
        const payment = await tx.tabPayment.findUnique({ where: { id }, include: { debt: true, tab: { include: { session: true } } } });
        if (!payment) throw new NotFoundException('Fechamento não encontrado.');
        const now = new Date();
        if (now.getTime() - payment.paidAt.getTime() > 3600000) throw new ConflictException('O prazo de uma hora para reativar terminou.');
        const updated = await tx.registeredTab.updateMany({
          where: { number: payment.number, closedAt: payment.paidAt },
          data: { closedAt: null, openedAt: now, customerName: payment.customerName, customerPhone: payment.customerPhone, customerId: payment.customerId },
        });
        if (!updated.count) throw new ConflictException('Esta comanda já foi reativada ou o número foi reutilizado.');
        if (payment.tab) {
          const previous = payment.tab.session;
          const active = await tx.serviceSession.findFirst({ where: { tableId: previous.tableId, closedAt: null } });
          const session = active ?? await tx.serviceSession.update({ where: { id: previous.id }, data: { closedAt: null } });
          await tx.tab.create({ data: { id: randomUUID(), number: payment.number, sessionId: session.id, customerName: payment.customerName, customerPhone: payment.customerPhone } });
          await tx.restaurantTable.update({ where: { id: previous.tableId }, data: { occupancy: 'OCCUPIED', availableAt: null } });
        }
        return { number: payment.number };
      }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && ['P2002', 'P2034'].includes(error.code)) throw new ConflictException('A comanda mudou. Atualize antes de reativar.');
      throw error;
    }
  }

  @Post(':number/items/:id/cancel')
  @Access(['CASHIER', 'WAITER'])
  async cancel(@Param('number') number: string, @Param('id') id: string, @Body() dto: CancelItemDto, @Req() request: Request) {
    if (!/^[0-9a-f-]{36}$/i.test(id)) throw new BadRequestException('Produto inválido.');
    if (dto.reason.trim().length < 3) throw new BadRequestException('Informe o motivo do cancelamento.');
    const employee = await this.identity.employee(sessionToken(request));
    const waiterOnly = !employee.roles.includes('CASHIER') && !employee.roles.includes('MANAGER');
    try {
      await this.db.$transaction(async (tx) => {
        const statement = await this.statement(tx, number);
        if (!statement.items.some((item) => item.id === id)) throw new BadRequestException('Produto não pertence à comanda aberta.');
        const item = await tx.orderItem.findUniqueOrThrow({ where: { id }, include: { participants: { include: { tab: { include: { payment: true } } } } } });
        if (waiterOnly && item.productionStatus !== 'PENDING') throw new ConflictException('O preparo já foi iniciado. O garçom só pode cancelar itens na fila.');
        const numbers = item.participants.map(({ tab }) => tab.number);
        const registrations = await tx.registeredTab.findMany({ where: { number: { in: numbers } } });
        if (item.participants.some(({ tab }) => tab.payment)) throw new ConflictException('Produto dividido com comanda já quitada. Cancelamento requer estorno.');
        for (const registered of registrations) {
          const receipts = await tx.paymentReceipt.count({ where: { number: registered.number, openedAt: registered.openedAt, amountInCents: { gt: 0 } } });
          if (receipts) throw new ConflictException('Já há pagamento registrado em uma comanda participante. Cancelamento requer estorno.');
        }
        const changed = await tx.orderItem.updateMany({ where: { id, canceledAt: null, ...(waiterOnly ? { productionStatus: 'PENDING' as const } : {}) }, data: { canceledAt: new Date(), canceledById: employee.id, cancellationReason: dto.reason.trim() } });
        if (changed.count !== 1) throw new ConflictException('O item mudou. Atualize a fila antes de cancelar.');
      }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
      const { registered: _registered, tab: _tab, ...updated } = await this.statement(this.db, number);
      return updated;
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2034') throw new ConflictException('O pedido mudou. Atualize antes de cancelar.');
      throw error;
    }
  }

  @Get(':number')
  @Access(['CASHIER', 'WAITER', 'RECEPTION'])
  @Header('Cache-Control', 'no-store')
  async get(@Param('number') number: string) {
    const { registered: _registered, tab: _tab, ...result } = await this.statement(this.db, number);
    return result;
  }

  @Post(':number/close-credit')
  @Access(['CASHIER', 'RECEPTION'])
  async closeOnCredit(@Param('number') number: string, @Body() dto: CreditCloseDto, @Req() request: Request) {
    const employee = await this.identity.employee(sessionToken(request));
    return this.registerPayment(number, { requestId: dto.requestId, openedAt: dto.openedAt, expectedBalanceInCents: dto.expectedBalanceInCents, method: PaymentMethod.CASH, amountInCents: 0 }, employee.id, false, true);
  }

  @Post(':number/close-no-debt')
  @Access(['RECEPTION'])
  async closeWithoutDebt(@Param('number') number: string, @Body() dto: PayTabDto, @Req() request: Request) {
    if (dto.amountInCents !== 0) throw new BadRequestException('A portaria só pode fechar comandas sem saldo devedor.');
    const employee = await this.identity.employee(sessionToken(request));
    return this.registerPayment(number, dto, employee.id, true);
  }

  @Post(':number')
  @Access(['CASHIER', 'WAITER'])
  async pay(@Param('number') number: string, @Body() dto: PayTabDto, @Req() request: Request) {
    const employee = await this.identity.employee(sessionToken(request));
    return this.registerPayment(number, dto, employee.id, false, false, employee.roles.includes('CASHIER') || employee.roles.includes('MANAGER'));
  }

  private async registerPayment(number: string, dto: PayTabDto, employeeId: string, onlyWithoutDebt = false, onCredit = false, needsShift = false) {
    try {
      return await this.db.$transaction(async (tx) => {
        const requestId = dto.requestId ?? randomUUID();
        if (onCredit) {
          const previousDebt = await tx.customerDebt.findUnique({ where: { requestId }, include: { closing: true } });
          if (previousDebt) {
            if (previousDebt.closing.number !== number || previousDebt.closing.openedAt?.toISOString() !== dto.openedAt || previousDebt.amountInCents !== dto.expectedBalanceInCents) throw new ConflictException('Identificador de encerramento já utilizado.');
            return { closed: true, debtInCents: previousDebt.amountInCents };
          }
        }
        const previous = await tx.paymentReceipt.findUnique({ where: { requestId } });
        if (previous) {
          if (onCredit) throw new ConflictException('Identificador já utilizado em um pagamento.');
          if (previous.number !== number || previous.method !== dto.method || previous.amountInCents !== dto.amountInCents || previous.openedAt.toISOString() !== dto.openedAt) throw new ConflictException('Identificador de pagamento já utilizado.');
          return { closed: previous.closed, remainingInCents: previous.remainingInCents };
        }
        const current = await this.statement(tx, number);
        const { registered, tab, items, amountInCents, paidInCents } = current;
        if (registered.openedAt.toISOString() !== dto.openedAt) throw new ConflictException('A comanda mudou. Consulte novamente.');
        if (onlyWithoutDebt && current.remainingInCents !== 0) throw new ConflictException("A comanda possui saldo devedor. Encaminhe ao caixa.");
        if (onCredit && (!registered.customerId || current.remainingInCents <= 0)) throw new BadRequestException('O encerramento com saldo devedor exige cliente cadastrado e valor pendente positivo.');
        if (onCredit && current.remainingInCents !== dto.expectedBalanceInCents) throw new ConflictException('O saldo mudou. Consulte novamente.');
        const result = onCredit ? { closed: true, remainingInCents: 0 } : applyPayment(amountInCents, paidInCents, dto.amountInCents, dto.expectedBalanceInCents);
        const cashShiftId = needsShift ? await requireOpenCashShift(tx, employeeId) : undefined;
        if (!onCredit) await tx.paymentReceipt.create({ data: {
          cashShiftId,
          requestId, number, openedAt: registered.openedAt, amountInCents: dto.amountInCents,
          remainingInCents: result.remainingInCents, closed: result.closed, method: dto.method, employeeId,
        } });
        if (!result.closed) {
          const { registered: _registered, tab: _tab, ...updatedStatement } = await this.statement(tx, number);
          return { ...result, statement: updatedStatement };
        }
        const now = new Date();
        await tx.registeredTab.update({ where: { number }, data: { closedAt: now } });
        const payment = await tx.tabPayment.create({
          data: {
            number, tabId: tab?.id, employeeId, amountInCents, method: dto.method, paidAt: now,
            customerId: registered.customerId,
            customerName: registered.customerName,
            customerPhone: registered.customerPhone?.replace(/\D/g, ''),
            openedAt: registered.openedAt, tableName: tab?.session.tableName,
            itemsSnapshot: items,
          },
        });
        if (onCredit) await tx.customerDebt.create({ data: { requestId, customerId: registered.customerId!, closingId: payment.id, employeeId, amountInCents: current.remainingInCents } });
        if (tab) {
          const others = await tx.tab.count({ where: { sessionId: tab.sessionId, payment: null } });
          if (others === 0) {
            await tx.serviceSession.update({ where: { id: tab.sessionId }, data: { closedAt: now } });
            await tx.restaurantTable.update({ where: { id: tab.session.tableId }, data: tableCleaningData(paymentCleaningMs, now.getTime()) });
          }
        }
        return { ...payment, ...result, ...(onCredit ? { debtInCents: current.remainingInCents } : {}) };
      }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && ['P2002', 'P2034'].includes(error.code)) {
        throw new ConflictException('A comanda mudou. Consulte novamente antes de fechar.');
      }
      throw error;
    }
  }

  private async statement(db: Prisma.TransactionClient, number: string) {
    const registered = await db.registeredTab.findUnique({ where: { number, closedAt: null } });
    if (!registered) throw new BadRequestException('Comanda aberta não encontrada.');
    const tab = await db.tab.findFirst({
      where: { number, session: { closedAt: null }, payment: null },
      include: { session: { select: { tableName: true, tableId: true } }, shares: {
        where: { item: { canceledAt: null } },
        select: { amountInCents: true, item: { select: { id: true, productName: true, quantity: true, order: { select: { createdByName: true, createdAt: true } }, participants: { select: { tab: { select: { number: true } } } } } } },
        orderBy: { item: { order: { createdAt: 'asc' } } },
      } },
    });
    const items = tab?.shares.map(({ item, amountInCents }) => ({
      id: item.id, productName: item.productName, quantity: item.quantity, amountInCents,
      waiterName: item.order.createdByName, orderedAt: item.order.createdAt.toISOString(),
      participants: item.participants.map(({ tab }) => tab.number),
    })) ?? [];
    const payments = await db.paymentReceipt.findMany({ where: { number, openedAt: registered.openedAt }, orderBy: { createdAt: 'asc' }, select: { amountInCents: true, method: true, createdAt: true } });
    const amountInCents = items.reduce((total, item) => total + item.amountInCents, 0);
    const paidInCents = payments.reduce((total, payment) => total + payment.amountInCents, 0);
    return { registered, tab, number, customerId: registered.customerId, customerName: registered.customerName, customerPhone: registered.customerPhone,
      table: tab?.session.tableName, openedAt: registered.openedAt, items, amountInCents, paidInCents,
      remainingInCents: amountInCents - paidInCents, payments };

  }
}
