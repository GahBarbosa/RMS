import { describe, expect, it, vi } from 'vitest';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import type { Request } from 'express';
import { DailyCountController, DailyCountDto, countDifference, stockDay } from './daily-count.controller.js';
import type { PrismaService } from '../service-sessions/prisma.service.js';
import type { IdentityService } from '../identity/identity.service.js';

const dto = { requestId: 'd8ec6db8-d2ae-466b-b998-3af77cfabf62', day: stockDay(), quantity: 17, expectedQuantity: 20, notes: 'Conferência física' };
function setup(existing?: object, counted = false) {
  const tx = {
    stockDailyCount: { findUnique: vi.fn().mockResolvedValueOnce(existing ?? null).mockResolvedValue(counted ? {} : null), create: vi.fn(async ({ data }: { data: object }) => data) },
    stockItem: { findUnique: vi.fn().mockResolvedValue({ quantity: 20 }), update: vi.fn() },
    stockMovement: { create: vi.fn() },
  };
  const transaction = vi.fn(async (fn: (client: typeof tx) => Promise<unknown>) => fn(tx));
  const controller = new DailyCountController({ $transaction: transaction } as unknown as PrismaService, { employee: vi.fn().mockResolvedValue({ id: 'operator' }) } as unknown as IdentityService);
  return { controller, tx, transaction };
}
const request = { headers: {} } as Request;
describe('Contagem diária de estoque', () => {
  it('usa o dia operacional de São Paulo na virada UTC', () => {
    expect(stockDay(new Date('2026-11-20T01:00:00Z'))).toBe('2026-11-19');
  });
  it('calcula diferenças positivas, negativas e nulas', () => {
    expect(countDifference(20, 17, 20)).toBe(-3);
    expect(countDifference(20, 25, 20)).toBe(5);
    expect(countDifference(20, 20, 20)).toBe(0);
  });
  it('rejeita saldo desatualizado e quantidades inválidas', () => {
    expect(() => countDifference(21, 17, 20)).toThrow('saldo mudou');
    for (const value of [-1, 0.5, NaN, Infinity, 2147483648]) expect(() => countDifference(20, value, 20)).toThrow();
  });
  it('valida o payload de contagem na API', async () => {
    expect(await validate(plainToInstance(DailyCountDto, dto))).toHaveLength(0);
    for (const patch of [{ quantity: -1 }, { quantity: 1.5 }, { expectedQuantity: -1 }, { requestId: 'x' }, { day: 'hoje' }, { notes: '  ' }]) {
      expect(await validate(plainToInstance(DailyCountDto, { ...dto, ...patch }))).not.toHaveLength(0);
    }
  });
  it('substitui o saldo e registra somente a diferença na mesma transação', async () => {
    const { controller, tx, transaction } = setup();
    await controller.create('item', dto, request);
    expect(tx.stockItem.update).toHaveBeenCalledWith({ where: { id: 'item' }, data: { quantity: 17 } });
    expect(tx.stockMovement.create).toHaveBeenCalledWith({ data: expect.objectContaining({ delta: -3, employeeId: 'operator' }) });
    expect(tx.stockDailyCount.create).toHaveBeenCalledWith({ data: expect.objectContaining({ previousQuantity: 20, countedQuantity: 17, difference: -3 }) });
    expect(transaction).toHaveBeenCalledWith(expect.any(Function), { isolationLevel: 'Serializable' });
  });
  it('preserva contagem sem diferença sem criar movimentação artificial', async () => {
    const { controller, tx } = setup();
    await controller.create('item', { ...dto, quantity: 20 }, request);
    expect(tx.stockDailyCount.create).toHaveBeenCalled();
    expect(tx.stockMovement.create).not.toHaveBeenCalled();
  });
  it('reenvio retorna a mesma contagem sem movimentar novamente', async () => {
    const previous = { itemId: 'item', countedQuantity: 17, day: new Date(dto.day + 'T00:00:00Z'), notes: dto.notes };
    const { controller, tx } = setup(previous);
    expect(await controller.create('item', dto, request)).toBe(previous);
    expect(tx.stockItem.update).not.toHaveBeenCalled();
    await expect(setup(previous).controller.create('other', dto, request)).rejects.toThrow('Identificador já utilizado');
  });
  it('impede segunda contagem diária e data retroativa antes de alterar saldo', async () => {
    const { controller, tx } = setup(undefined, true);
    await expect(controller.create('item', dto, request)).rejects.toThrow('Já existe contagem');
    expect(tx.stockItem.update).not.toHaveBeenCalled();
    await expect(setup().controller.create('item', { ...dto, day: '2020-01-01' }, request)).rejects.toThrow('data de hoje');
  });
});
