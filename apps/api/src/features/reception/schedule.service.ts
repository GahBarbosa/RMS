import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '../../generated/prisma/client.js';
import { PrismaService } from '../service-sessions/prisma.service.js';
import { selectSpaces, assertSpaceAvailability } from './schedule-spaces.js';
import type { ScheduleDto, UpdateScheduleDto, ScheduleQuery } from './schedule.dto.js';

export function scheduleDates(from: string, to: string, maximumDays = 93) {
  const startsAt = new Date(from), endsAt = new Date(to);
  const duration = endsAt.getTime() - startsAt.getTime();
  if (!Number.isFinite(duration) || duration <= 0 || duration > maximumDays * 86400000) throw new BadRequestException('Informe um período válido com início antes do fim.');
  return { startsAt, endsAt };
}

@Injectable()
export class ScheduleService {
  constructor(private readonly db: PrismaService) {}

  list(query: ScheduleQuery) {
    const { startsAt, endsAt } = scheduleDates(query.from, query.to);
    return this.db.scheduleEntry.findMany({
      where: { startsAt: { lt: endsAt }, endsAt: { gt: startsAt } },
      include: { table: { select: { name: true, sector: true } }, reservedTables: { select: { id: true, name: true, sector: true } } },
      orderBy: [{ startsAt: 'asc' }, { id: 'asc' }],
    });
  }

  async save(dto: ScheduleDto | UpdateScheduleDto, employeeId: string, id?: string) {
    const { startsAt, endsAt } = scheduleDates(dto.startsAt, dto.endsAt, 366);
    if (dto.kind === 'RESERVATION' && (!dto.customerName?.trim() || !dto.customerPhone || !dto.guestCount)) throw new BadRequestException('Reserva exige nome, telefone e quantidade de pessoas.');
    try {
      return await this.db.$transaction(async (tx) => {
        if (id) {
          const current = await tx.scheduleEntry.findUnique({ where: { id } });
          if (!current) throw new NotFoundException('Registro não encontrado.');
          if (!('expectedUpdatedAt' in dto) || current.updatedAt.toISOString() !== dto.expectedUpdatedAt) throw new ConflictException('O registro mudou. Atualize o calendário antes de editar.');
        }
        const tables = await tx.restaurantTable.findMany({ select: { id: true, sector: true } });
        const spaces = selectSpaces(dto, tables);
        if (dto.status === 'PLANNED' || dto.status === 'CONFIRMED') {
          const existing = await tx.scheduleEntry.findMany({ where: {
            id: id ? { not: id } : undefined, status: { in: ['PLANNED', 'CONFIRMED'] },
            startsAt: { lt: endsAt }, endsAt: { gt: startsAt },
          }, include: { reservedTables: { select: { id: true, sector: true } } } });
          assertSpaceAvailability({ kind: dto.kind, ...spaces, startsAt, endsAt }, existing, tables);
        }
        const data = {
          kind: dto.kind, status: dto.status, title: dto.title.trim(),
          customerName: dto.customerName?.trim() || null, customerPhone: dto.customerPhone?.replace(/\D/g, '') || null,
          guestCount: dto.guestCount ?? null, tableId: null, tableCount: spaces.tableCount, sectors: spaces.sectors, startsAt, endsAt, notes: dto.notes?.trim() || null, updatedById: employeeId,
        };
        return id ? tx.scheduleEntry.update({ where: { id }, data: { ...data, reservedTables: { set: spaces.tableIds.map((tableId) => ({ id: tableId })) } } }) : tx.scheduleEntry.create({ data: { ...data, createdById: employeeId, reservedTables: { connect: spaces.tableIds.map((tableId) => ({ id: tableId })) } } });
      }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2034') throw new ConflictException('A agenda mudou. Atualize e tente novamente.');
      throw error;
    }
  }
}
