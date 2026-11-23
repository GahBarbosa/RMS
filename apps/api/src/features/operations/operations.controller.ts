import {
  BadRequestException,
  Body,
  ConflictException,
  Controller,
  Get,
  Header,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Req,
} from '@nestjs/common';
import {
  IsIn,
  IsOptional,
  IsUUID,
  ValidateIf,
  IsInt,
  IsString,
  Length,
  Matches,
  Max,
  Min,
  NotEquals,
} from 'class-validator';
import type { Request } from 'express';
import { Access, sessionToken } from '../identity/access.guard.js';
import { IdentityService } from '../identity/identity.service.js';
import { PrismaService } from '../service-sessions/prisma.service.js';
import { Prisma } from '../../generated/prisma/client.js';
import type {
  Station,
  ProductionStatus,
} from '../../generated/prisma/client.js';

import { ProductionBatchDto, validateProductionBatch } from './production-batch.js';

class OpenTabDto {
  @IsOptional()
  @IsUUID()
  customerId?: string;

  @ValidateIf((dto: OpenTabDto) => !dto.customerId)
  @IsString()
  @Length(2, 100)
  @Matches(/\S/)
  customerName: string;

  @ValidateIf((dto: OpenTabDto) => !dto.customerId)
  @Matches(/^\+?[0-9 ()-]{8,25}$/)
  customerPhone: string;

  @Matches(/^\d{1,6}$/)
  number: string;
}

class ItemActionDto {
  @IsIn(['start', 'complete', 'reopen'])
  action: 'start' | 'complete' | 'reopen';
}

class CreateStockDto {
  @IsString()
  @Length(2, 100)
  @Matches(/\S/)
  name: string;

  @IsString()
  @Length(1, 30)
  @Matches(/\S/)
  unit: string;

  @IsInt()
  @Min(0)
  @Max(1000000000)
  minimum: number;
}

class MoveStockDto {
  @IsOptional()
  @IsUUID()
  requestId?: string;
  @IsInt()
  @Min(-1000000000)
  @Max(1000000000)
  @NotEquals(0)
  delta: number;

  @IsString()
  @Length(2, 200)
  @Matches(/\S/)
  reason: string;
}

const transitions = {
  start: { from: ['PENDING'], to: 'PREPARING' },
  complete: { from: ['PENDING', 'PREPARING'], to: 'READY' },
  reopen: { from: ['READY'], to: 'PREPARING' },
} satisfies Record<
  ItemActionDto['action'],
  { from: ProductionStatus[]; to: ProductionStatus }
>;

@Controller('operations')
export class OperationsController {
  constructor(
    private readonly db: PrismaService,
    private readonly identity: IdentityService,
  ) {}

  @Get('tabs')
  @Header('Cache-Control', 'no-store')
  @Access(['RECEPTION'])
  async tabs() {
    const tabs = await this.db.registeredTab.findMany({
      orderBy: { number: 'asc' },
    });
    const assigned = await this.db.tab.findMany({
      where: { session: { closedAt: null }, payment: null },
      select: { number: true, session: { select: { tableName: true } } },
    });
    const tables = new Map(
      assigned.map(({ number, session }) => [number, session.tableName]),
    );
    return tabs.map((tab) => ({
      ...tab,
      reserved: tab.closedAt !== null && Date.now() - tab.closedAt.getTime() <= 3600000,
      table: tab.closedAt ? null : (tables.get(tab.number) ?? null),
    }));
  }

  @Post('tabs')
  @HttpCode(204)
  @Access(['RECEPTION'])
  async openTab(@Body() dto: OpenTabDto) {
    const customer = dto.customerId ? await this.db.customer.findUnique({ where: { id: dto.customerId } }) : null;
    if (dto.customerId && !customer) throw new BadRequestException('Cliente não encontrado.');
    const customerName = customer?.name ?? dto.customerName.trim();
    const customerPhone = customer?.phone ?? dto.customerPhone;
    const created = await this.db.registeredTab.createMany({
      data: { number: dto.number, customerName, customerPhone, customerId: customer?.id ?? null },
      skipDuplicates: true,
    });
    if (created.count) return;
    const registered = await this.db.registeredTab.findUniqueOrThrow({
      where: { number: dto.number },
      select: { closedAt: true },
    });
    if (!registered.closedAt)
      throw new ConflictException('Esta comanda já está aberta.');

    if (Date.now() - registered.closedAt.getTime() <= 3600000)
      throw new ConflictException('Número reservado por uma hora após o fechamento. Reative a comanda para continuar o consumo.');
    const active = await this.db.tab.findFirst({
      where: { number: dto.number, session: { closedAt: null }, payment: null },
      select: { id: true },
    });
    if (active)
      throw new ConflictException(
        'Aguarde o fechamento das demais comandas da mesa.',
      );
    const reopened = await this.db.registeredTab.updateMany({
      where: { number: dto.number, closedAt: registered.closedAt },
      data: { closedAt: null, openedAt: new Date(), customerName, customerPhone, customerId: customer?.id ?? null },
    });
    if (!reopened.count)
      throw new ConflictException('Esta comanda já está aberta.');
  }

  @Get('bar')
  @Header('Cache-Control', 'no-store')
  @Access(['BAR'])
  bar() {
    return this.queue('BAR');
  }

  @Get('kitchen')
  @Header('Cache-Control', 'no-store')
  @Access(['KITCHEN'])
  kitchen() {
    return this.queue('KITCHEN');
  }

  @Get('waiter')
  @Header('Cache-Control', 'no-store')
  @Access(['WAITER'])
  waiter() {
    return this.queue();
  }

  private async queue(station?: Station) {
    const items = await this.db.orderItem.findMany({
      where: {
        station,
        OR: [
          { canceledAt: null, productionStatus: station ? { not: 'DELIVERED' } : { in: ['PENDING', 'PREPARING'] }, NOT: { productionStatus: 'READY', order: { session: { closedAt: { not: null } } } } },
          ...(station ? [{ canceledAt: { gte: new Date(Date.now() - 3600000) } }] : []),
        ],
      },
      include: {
        order: { include: { session: { select: { tableName: true } } } },
        requestedBy: { select: { number: true } },
        ingredients: true,
        modifiers: true,
        product: { select: { image: true } },
      },
      orderBy: [{ order: { createdAt: 'asc' } }, { id: 'asc' }],
    });
    return items.map((item) => ({
      id: item.id,
      orderId: item.orderId,
      station: item.station,
      status: item.productionStatus,
      name: item.productName,
      table: item.order.session.tableName,
      tab: item.requestedBy.number,
      quantity: item.quantity,
      variant: item.variantName,
      container: item.containerName,
      notes: item.notes,
      createdAt: item.order.createdAt,
      completedAt: item.completedAt,
      canceledAt: item.canceledAt,
      cancellationReason: item.cancellationReason,
      image: item.product.image,
      ingredients: item.ingredients.map(
        ({ action, ingredientName, quantity }) => ({
          action,
          name: ingredientName,
          quantity,
        }),
      ),
      modifiers: item.modifiers.map(
        ({ groupName, optionName }) => `${groupName}: ${optionName}`,
      ),
    }));
  }

  @Patch('bar/orders/:id')
  @HttpCode(204)
  @Access(['BAR'])
  updateBarOrder(@Param('id', ParseUUIDPipe) id: string, @Body() dto: ProductionBatchDto) {
    return this.transitionOrder(id, 'BAR', dto);
  }

  @Patch('kitchen/orders/:id')
  @HttpCode(204)
  @Access(['KITCHEN'])
  updateKitchenOrder(@Param('id', ParseUUIDPipe) id: string, @Body() dto: ProductionBatchDto) {
    return this.transitionOrder(id, 'KITCHEN', dto);
  }

  private async transitionOrder(orderId: string, station: Station, dto: ProductionBatchDto) {
    try {
      await this.db.$transaction(async (tx) => {
        const where = { orderId, station, canceledAt: null, productionStatus: { not: 'DELIVERED' as const } };
        const current = await tx.orderItem.findMany({ where, select: { id: true, productionStatus: true } });
        validateProductionBatch(current, dto.items);
        const completedAt = new Date();
        for (const item of dto.items) {
          if (item.status === item.expectedStatus) continue;
          const changed = await tx.orderItem.updateMany({
            where: { ...where, id: item.id, productionStatus: item.expectedStatus },
            data: { productionStatus: item.status, completedAt: item.status === 'READY' ? completedAt : null },
          });
          if (changed.count !== 1) throw new ConflictException('O pedido mudou. Atualize o painel.');
        }
      }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2034') throw new ConflictException('O pedido mudou. Atualize o painel.');
      throw error;
    }
  }

  @Patch('bar/:id')
  @HttpCode(204)
  @Access(['BAR'])
  updateBar(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ItemActionDto,
  ) {
    return this.transition(id, 'BAR', dto);
  }

  @Patch('kitchen/:id')
  @HttpCode(204)
  @Access(['KITCHEN'])
  updateKitchen(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ItemActionDto,
  ) {
    return this.transition(id, 'KITCHEN', dto);
  }

  private async transition(id: string, station: Station, dto: ItemActionDto) {
    const { from, to } = transitions[dto.action];
    const changed = await this.db.orderItem.updateMany({
      where: {
        id,
        station,
        canceledAt: null,
        productionStatus: { in: from },
      },
      data: {
        productionStatus: to,
        completedAt: to === 'READY' ? new Date() : null,
      },
    });
    if (!changed.count)
      throw new ConflictException('O item mudou de estado. Confira o painel.');
  }

  @Get('stock')
  @Header('Cache-Control', 'no-store')
  @Access(['STOCK'])
  stock() {
    return this.db.stockItem.findMany({
      orderBy: { name: 'asc' },
      include: {
        counts: { orderBy: { day: 'desc' }, take: 10, include: { employee: { select: { name: true } } } },
        movements: {
          orderBy: { createdAt: 'desc' },
          take: 10,
          include: { employee: { select: { name: true } } },
        },
      },
    });
  }

  @Post('stock')
  @HttpCode(204)
  @Access(['STOCK'])
  async createStock(@Body() dto: CreateStockDto) {
    const result = await this.db.stockItem.createMany({
      data: {
        name: dto.name.trim(),
        unit: dto.unit.trim(),
        minimum: dto.minimum,
      },
      skipDuplicates: true,
    });
    if (!result.count)
      throw new ConflictException('Já existe um insumo com esse nome.');
  }

  @Post('stock/:id/movements')
  @HttpCode(204)
  @Access(['STOCK'])
  async moveStock(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: MoveStockDto,
    @Req() request: Request,
  ) {
    const employee = await this.identity.employee(sessionToken(request));
    try {
    await this.db.$transaction(async (tx) => {
      if (dto.requestId) {
        const previous = await tx.stockMovement.findUnique({ where: { requestId: dto.requestId } });
        if (previous) {
          if (previous.itemId !== id || previous.delta !== dto.delta || previous.reason !== dto.reason.trim()) throw new ConflictException('Identificador já utilizado em outra movimentação.');
          return;
        }
      }
      const updated = await tx.stockItem.updateMany({
        where: {
          id,
          quantity: {
            gte: Math.max(0, -dto.delta),
            lte: 2147483647 - Math.max(0, dto.delta),
          },
        },
        data: { quantity: { increment: dto.delta } },
      });
      if (!updated.count)
        throw new BadRequestException(
          'Insumo inválido ou saldo fora do limite.',
        );
      await tx.stockMovement.create({
        data: {
          itemId: id,
          employeeId: employee.id,
          delta: dto.delta,
          requestId: dto.requestId,
          reason: dto.reason.trim(),
        },
      });
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && ['P2002', 'P2034'].includes(error.code)) throw new ConflictException('O estoque mudou. Atualize e tente novamente.');
      throw error;
    }
  }
}
