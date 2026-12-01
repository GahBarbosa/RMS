import { effectiveTableStatus, tableCleaningData, transferCleaningMs } from './table-state.js';
import { Access } from '../identity/access.guard.js';
import {
  Body,
  ConflictException,
  Controller,
  Patch,
  Get,
  Header,
  NotFoundException,
  Param,
} from '@nestjs/common';
import { IsIn, IsUUID, Length } from 'class-validator';
import { Prisma } from '../../generated/prisma/client.js';
import { catalogRelations } from './pricing.js';
import { PrismaService } from './prisma.service.js';

class TableStatusDto {
  @IsIn(['FREE', 'OCCUPIED']) status: 'FREE' | 'OCCUPIED';
}

class TransferTableDto {
  @IsUUID()
  sessionId: string;

  @Length(1, 100)
  targetId: string;
}

@Controller()
@Access(['WAITER', 'RECEPTION'])
export class CatalogController {
  constructor(private readonly prisma: PrismaService) {}

  @Get('catalog')
  @Header('Cache-Control', 'no-store')
  catalog() {
    return this.prisma.product.findMany({
      where: { active: true, ingredients: { none: { ingredient: { active: false } } } },
      include: catalogRelations,
      orderBy: { name: 'asc' },
    });
  }

  @Get('open-tabs')
  @Header('Cache-Control', 'no-store')
  openTabs() {
    return this.prisma.registeredTab.findMany({
      where: { closedAt: null },
      select: { number: true, customerName: true },
      orderBy: { number: 'asc' },
    });
  }

  @Get('open-tabs/:number')
  @Header('Cache-Control', 'no-store')
  async openTab(@Param('number') number: string) {
    const tab = await this.prisma.registeredTab.findUnique({
      where: { number, closedAt: null },
      select: { number: true },
    });
    if (!tab)
      throw new NotFoundException('Comanda não está aberta na portaria.');
    return tab;
  }

  @Get('tables')
  @Header('Cache-Control', 'no-store')
  async tables() {
    const tables = await this.prisma.restaurantTable.findMany({
      orderBy: { id: 'asc' },
      include: {
        sessions: {
          where: { closedAt: null, tabs: { some: { payment: null } } },
          take: 1,
          select: {
            tabs: {
              where: { payment: null },
              select: { number: true },
              orderBy: { number: 'asc' },
            },
          },
        },
      },
    });
    return tables.map(({ sessions, occupancy, ...table }) => ({
      ...table,
      tabNumbers: sessions[0]?.tabs.map(({ number }) => number) ?? [],
      status: effectiveTableStatus({ occupancy, availableAt: table.availableAt }, sessions.length > 0),
    }));
  }

  @Patch('tables/:id/status')
  @Access(['WAITER'])
  async status(@Param('id') id: string, @Body() dto: TableStatusDto) {
    try {
      return await this.prisma.$transaction(async (tx) => {
        const table = await tx.restaurantTable.findUnique({ where: { id }, include: { sessions: { where: { closedAt: null, tabs: { some: { payment: null } } }, take: 1, select: { id: true } } } });
        if (!table) throw new NotFoundException('Mesa não encontrada.');
        if (dto.status === 'FREE' && table.sessions.length) throw new ConflictException('Finalize ou transfira as comandas antes de liberar a mesa.');
        await tx.restaurantTable.update({ where: { id }, data: { occupancy: dto.status, availableAt: null } });
        return { status: dto.status };
      }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2034') throw new ConflictException('A mesa mudou. Atualize antes de continuar.');
      throw error;
    }
  }

  @Get('tables/:id/attendance')
  @Header('Cache-Control', 'no-store')
  async attendance(@Param('id') id: string) {
    const table = await this.prisma.restaurantTable.findUnique({
      where: { id },
      include: {
        sessions: {
          where: { closedAt: null, tabs: { some: { payment: null } } },
          take: 1,
          select: {
            id: true,
            tabs: {
              where: { payment: null },
              orderBy: { number: 'asc' },
              select: { number: true, customerName: true, customerPhone: true, payment: { select: { id: true } } },
            },
            orders: {
              orderBy: { createdAt: 'desc' },
              select: {
                id: true,
                createdAt: true,
                items: {
                  where: { canceledAt: null, participants: { some: { tab: { payment: null } } } },
                  select: {
                    id: true,
                    productName: true,
                    quantity: true,
                    productionStatus: true,
                    requestedBy: { select: { number: true } },
                    participants: {
                      where: { tab: { payment: null } },
                      select: {
                        amountInCents: true,
                        tab: { select: { number: true } },
                      },
                    },
                  },
                },
              },
            },
          },
        },
      },
    });
    if (!table) throw new NotFoundException('Mesa não encontrada.');
    return table.sessions[0] ?? null;
  }

  @Patch('tables/:id/attendance')
  async transfer(@Param('id') id: string, @Body() dto: TransferTableDto) {
    if (id === dto.targetId) throw new ConflictException('Escolha outra mesa.');
    try {
      return await this.prisma.$transaction(
        async (tx) => {
          const destination = await tx.restaurantTable.findUnique({
            where: { id: dto.targetId },
            select: {
              id: true,
              name: true,
              occupancy: true, availableAt: true,
              sessions: { where: { closedAt: null, tabs: { some: { payment: null } } }, take: 1 },
            },
          });
          if (!destination)
            throw new NotFoundException('Mesa de destino não encontrada.');
          if (effectiveTableStatus(destination, destination.sessions.length > 0) !== 'FREE')
            throw new ConflictException('A mesa de destino está ocupada ou aguardando limpeza.');
          const updated = await tx.serviceSession.updateMany({
            where: { id: dto.sessionId, tableId: id, closedAt: null },
            data: { tableId: destination.id, tableName: destination.name },
          });
          if (!updated.count)
            throw new ConflictException(
              'O atendimento mudou. Atualize a lista de mesas.',
            );
          await tx.restaurantTable.update({ where: { id }, data: tableCleaningData(transferCleaningMs) });
          await tx.restaurantTable.update({ where: { id: destination.id }, data: { occupancy: 'OCCUPIED', availableAt: null } });
          return { tableId: destination.id };
        },
        { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
      );
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        (error.code === 'P2002' || error.code === 'P2034')
      ) {
        throw new ConflictException(
          'Uma das mesas mudou. Atualize a lista antes de tentar novamente.',
        );
      }
      throw error;
    }
  }
}
