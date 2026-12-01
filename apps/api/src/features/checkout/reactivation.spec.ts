import { afterEach, describe, expect, it, vi } from 'vitest';
import { CheckoutController } from './checkout.controller.js';
import { OperationsController } from '../operations/operations.controller.js';
import type { IdentityService } from '../identity/identity.service.js';
import type { PrismaService } from '../service-sessions/prisma.service.js';

const now = new Date('2026-11-18T12:00:00Z');
function setup(age: number, changed = false) {
  const paidAt = new Date(now.getTime() - age);
  const tx = {
    restaurantTable: { update: vi.fn() },
    tabPayment: { findUnique: vi.fn().mockResolvedValue({
      number: '123', paidAt, customerName: 'Cliente', customerPhone: '11999999999',
      tab: { session: { id: 'session', tableId: 'table' } },
    }) },
    registeredTab: {
      updateMany: vi.fn().mockResolvedValue({ count: changed ? 0 : 1 }),
      createMany: vi.fn().mockResolvedValue({ count: 0 }),
      findUniqueOrThrow: vi.fn().mockResolvedValue({ closedAt: paidAt }),
    },
    serviceSession: { findFirst: vi.fn().mockResolvedValue(null), update: vi.fn().mockResolvedValue({ id: 'session' }) },
    tab: { create: vi.fn(), findFirst: vi.fn().mockResolvedValue(null) },
  };
  const db = { ...tx, $transaction: vi.fn(async (fn: (client: typeof tx) => unknown) => fn(tx)) } as unknown as PrismaService;
  const identity = {} as IdentityService;
  return { tx, checkout: new CheckoutController(db, identity), operations: new OperationsController(db, identity) };
}
describe('Reserva e reativação de comandas', () => {
  afterEach(() => vi.useRealTimers());
  it('reativa dentro de uma hora preservando o pagamento e criando consumo separado', async () => {
    vi.useFakeTimers(); vi.setSystemTime(now);
    const { tx, checkout } = setup(3599999);
    expect(await checkout.reactivate('11111111-1111-1111-1111-111111111111')).toEqual({ number: '123' });
    expect(tx.tab.create).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ number: '123', sessionId: 'session', customerName: 'Cliente' }) }));
    expect(tx.registeredTab.updateMany).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ closedAt: null, openedAt: now }) }));
  });
  it('bloqueia reativação após uma hora e reenvios sobre comanda já reativada', async () => {
    vi.useFakeTimers(); vi.setSystemTime(now);
    const expired = setup(3600001);
    await expect(expired.checkout.reactivate('11111111-1111-1111-1111-111111111111')).rejects.toThrow('prazo');
    expect(expired.tx.tab.create).not.toHaveBeenCalled();
    const repeated = setup(1000, true);
    await expect(repeated.checkout.reactivate('11111111-1111-1111-1111-111111111111')).rejects.toThrow('já foi reativada');
    expect(repeated.tx.tab.create).not.toHaveBeenCalled();
  });
  it('reserva número até uma hora e permite novo cliente depois do prazo', async () => {
    vi.useFakeTimers(); vi.setSystemTime(now);
    const reserved = setup(3600000);
    await expect(reserved.operations.openTab({ number: '123', customerName: 'Novo', customerPhone: '11999999999' })).rejects.toThrow('reservado');
    const released = setup(3600001);
    await released.operations.openTab({ number: '123', customerName: 'Novo', customerPhone: '11999999999' });
    expect(released.tx.registeredTab.updateMany).toHaveBeenCalled();
  });
});

describe('Consulta de fechamentos', () => {
  it('busca nome sem diferenciar maiúsculas e mostra somente os dez últimos sem filtro', async () => {
    const rows = Array.from({ length: 11 }, (_, index) => ({ id: String(index), number: '123', paidAt: now, customerName: 'Cliente' }));
    const findMany = vi.fn().mockResolvedValue(rows);
    const db = {
      tabPayment: { findMany },
      registeredTab: { findMany: vi.fn().mockResolvedValue([{ number: '123', closedAt: now }]) },
    } as unknown as PrismaService;
    const controller = new CheckoutController(db, {} as IdentityService);
    const recent = await controller.history({ by: 'recent', value: '', page: 0 });
    expect(recent.entries).toHaveLength(10);
    expect(recent.hasMore).toBe(false);
    expect(findMany).toHaveBeenLastCalledWith(expect.objectContaining({ where: {}, take: 11, orderBy: [{ paidAt: 'desc' }, { id: 'desc' }] }));
    await controller.history({ by: 'name', value: '  Cliente  ', page: 0 });
    expect(findMany).toHaveBeenLastCalledWith(expect.objectContaining({ where: { customerName: { contains: 'Cliente', mode: 'insensitive' } } }));
    await expect(controller.history({ by: 'name', value: 'a', page: 0 })).rejects.toThrow('nome');
  });
});
