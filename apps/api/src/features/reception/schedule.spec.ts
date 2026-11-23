import { describe, expect, it, vi } from 'vitest';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import type { PrismaService } from '../service-sessions/prisma.service.js';
import { ScheduleDto } from './schedule.dto.js';
import { ScheduleService, scheduleDates } from './schedule.service.js';
const dto = {
  kind: 'RESERVATION', status: 'CONFIRMED', title: 'Reserva de Maria',
  customerName: 'Maria Silva', customerPhone: '11999999999', guestCount: 4, tableId: '02',
  startsAt: '2026-11-20T18:00:00Z', endsAt: '2026-11-20T20:00:00Z',
} satisfies ScheduleDto;
function setup(conflict = false) {
  const tx = {
    restaurantTable: { findMany: vi.fn().mockResolvedValue([{ id: '02', sector: 'Salão' }]) },
    scheduleEntry: {
      findMany: vi.fn().mockResolvedValue(conflict ? [{ id: 'existing', kind: 'RESERVATION', tableId: '02', startsAt: new Date(dto.startsAt), endsAt: new Date(dto.endsAt) }] : []),
      create: vi.fn().mockResolvedValue({ id: 'new' }),
      findUnique: vi.fn().mockResolvedValue({ id: 'existing', updatedAt: new Date('2026-11-18T12:00:00Z') }),
      update: vi.fn().mockResolvedValue({ id: 'existing' }),
    },
  };
  const db = { $transaction: vi.fn(async (fn: (client: typeof tx) => unknown) => fn(tx)) } as unknown as PrismaService;
  return { service: new ScheduleService(db), tx };
}
describe('Agenda da portaria', () => {
  it('valida datas, quantidade de pessoas e tipo', async () => {
    expect(() => scheduleDates(dto.endsAt, dto.startsAt)).toThrow();
    expect(() => scheduleDates('invalid', dto.endsAt)).toThrow();
    expect(await validate(plainToInstance(ScheduleDto, { ...dto, guestCount: 0, kind: 'invalid' }))).not.toHaveLength(0);
    expect(await validate(plainToInstance(ScheduleDto, dto))).toHaveLength(0);
  });
  it('exige identificação do cliente na reserva', async () => {
    const { service } = setup();
    await expect(service.save({ ...dto, customerName: undefined }, 'employee')).rejects.toThrow('Reserva exige');
  });
  it('grava período, mesa e operador em transação', async () => {
    const { service, tx } = setup();
    await service.save(dto, 'employee');
    expect(tx.scheduleEntry.create).toHaveBeenCalledWith({ data: expect.objectContaining({
      createdById: 'employee', updatedById: 'employee', customerName: 'Maria Silva', guestCount: 4, reservedTables: { connect: [{ id: '02' }] },
    }) });
    expect(tx.scheduleEntry.findMany).toHaveBeenCalledWith({ where: expect.objectContaining({
      startsAt: { lt: new Date(dto.endsAt) }, endsAt: { gt: new Date(dto.startsAt) },
    }), include: expect.any(Object) });
  });
  it('bloqueia sobreposição de mesa e edição com versão antiga', async () => {
    const { service, tx } = setup(true);
    await expect(service.save(dto, 'employee')).rejects.toThrow('já está reservada');
    expect(tx.scheduleEntry.create).not.toHaveBeenCalled();
    await expect(service.save({ ...dto, expectedUpdatedAt: '2026-11-17T00:00:00Z' }, 'employee', 'existing')).rejects.toThrow('registro mudou');
    expect(tx.scheduleEntry.update).not.toHaveBeenCalled();
  });
  it('permite cancelar um registro sem bloqueio de horário', async () => {
    const { service, tx } = setup(true);
    await service.save({ ...dto, status: 'CANCELED', expectedUpdatedAt: '2026-11-18T12:00:00.000Z' }, 'employee', 'existing');
    expect(tx.scheduleEntry.findMany).not.toHaveBeenCalled();
    expect(tx.scheduleEntry.update).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ status: 'CANCELED' }) }));
  });
});
