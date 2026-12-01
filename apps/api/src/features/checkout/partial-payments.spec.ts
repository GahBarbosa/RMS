import { describe, expect, it, vi } from 'vitest';
import type { Request } from 'express';
import { CheckoutController } from './checkout.controller.js';
import { applyPayment } from './payment-rules.js';
import type { PrismaService } from '../service-sessions/prisma.service.js';
import type { IdentityService } from '../identity/identity.service.js';

describe('Regras de pagamento', () => {
  it('mantém aberta até quitar o total usando valores inteiros', () => {
    expect(applyPayment(10000, 0, 4000, 10000)).toEqual({ remainingInCents: 6000, closed: false });
    expect(applyPayment(10000, 4000, 6000, 6000)).toEqual({ remainingInCents: 0, closed: true });
    expect(applyPayment(0, 0, 0, 0).closed).toBe(true);
  });
  it('rejeita excesso, zero indevido, frações e saldo desatualizado', () => {
    for (const amount of [-1, 0, 10001, 1.5]) expect(() => applyPayment(10000, 0, amount)).toThrow();
    expect(() => applyPayment(10000, 4000, 4000, 10000)).toThrow('saldo mudou');
  });
});

function setup() {
  const openedAt = new Date('2026-11-18T12:00:00Z');
  type Receipt = { requestId: string; number: string; openedAt: Date; amountInCents: number; method: string; closed: boolean; remainingInCents: number; createdAt: Date };
  const receipts: Receipt[] = [];
  const tx = {
    restaurantTable: { update: vi.fn() },
    cashShift: { findFirst: vi.fn().mockResolvedValue({ id: "shift", drawerId: "drawer" }) },
    registeredTab: { findMany: vi.fn().mockResolvedValue([{ number: "123", openedAt }]), findUnique: vi.fn().mockResolvedValue({ number: '123', openedAt, customerName: 'Maria Silva', customerPhone: '11999999999' }), update: vi.fn() },
    tab: {
      findFirst: vi.fn().mockResolvedValue({ id: 'tab', sessionId: 'session', session: { tableId: 'table', tableName: '02' }, shares: [{ amountInCents: 10000, item: { id: 'item', productName: 'Produto', quantity: 2, order: { createdByName: 'Garçom', createdAt: openedAt }, participants: [{ tab: { number: '123' } }] } }] }),
      count: vi.fn().mockResolvedValue(0),
    },
    orderItem: { findUniqueOrThrow: vi.fn().mockResolvedValue({ participants: [{ tab: { number: "123", payment: null } }] }), updateMany: vi.fn().mockResolvedValue({ count: 1 }) },
    paymentReceipt: {
      count: vi.fn().mockResolvedValue(0),
      findUnique: vi.fn(async ({ where }: { where: { requestId: string } }) => receipts.find((entry) => entry.requestId === where.requestId) ?? null),
      findMany: vi.fn(async () => receipts),
      create: vi.fn(async ({ data }: { data: Omit<Receipt, 'createdAt'> }) => { const receipt = { ...data, createdAt: new Date() }; receipts.push(receipt); return receipt; }),
    },
    tabPayment: { create: vi.fn().mockResolvedValue({ id: 'closing' }) },
    serviceSession: { update: vi.fn() },
  };
  const db = { ...tx, $transaction: vi.fn(async (fn: (client: typeof tx) => unknown) => fn(tx)) } as unknown as PrismaService;
  const identity = { employee: vi.fn().mockResolvedValue({ id: 'employee', roles: ['CASHIER'] }) } as unknown as IdentityService;
  return { controller: new CheckoutController(db, identity), tx, receipts, openedAt: openedAt.toISOString() };
}
describe('Pagamentos parciais no controller', () => {
  it('registra dois métodos, deduplica reenvio e fecha apenas na quitação', async () => {
    const { controller, tx, receipts, openedAt } = setup();
    const request = { headers: {} } as Request;
    const first = { requestId: '11111111-1111-4111-8111-111111111111', method: 'PIX' as const, amountInCents: 4000, expectedBalanceInCents: 10000, openedAt };
    const partial = await controller.pay('123', first, request);
    expect(partial).toMatchObject({
      closed: false, remainingInCents: 6000,
      statement: { paidInCents: 4000, remainingInCents: 6000, payments: [{ method: 'PIX', amountInCents: 4000 }] },
    });
    expect(tx.registeredTab.update).not.toHaveBeenCalled();
    expect(tx.restaurantTable.update).not.toHaveBeenCalled();
    expect(tx.tabPayment.create).not.toHaveBeenCalled();
    await controller.pay('123', first, request);
    expect(receipts).toHaveLength(1);
    expect((await controller.pay('123', { ...first, requestId: '22222222-2222-4222-8222-222222222222', method: 'CREDIT', amountInCents: 6000, expectedBalanceInCents: 6000 }, request)).closed).toBe(true);
    expect(receipts).toHaveLength(2);
    expect(tx.tabPayment.create).toHaveBeenCalledOnce();
    expect(tx.tabPayment.create).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ amountInCents: 10000 }) }));
    expect(tx.registeredTab.update).toHaveBeenCalledOnce();
    expect(tx.restaurantTable.update).toHaveBeenCalledWith({ where: { id: "table" }, data: { occupancy: "CLEANING", availableAt: expect.any(Date) } });
  });
  it('não grava quando o valor supera o saldo e rejeita id reutilizado com outro valor', async () => {
    const { controller, tx, openedAt } = setup();
    const body = { requestId: '11111111-1111-4111-8111-111111111111', method: 'PIX' as const, amountInCents: 20000, openedAt };
    await expect(controller.pay('123', body, { headers: {} } as Request)).rejects.toThrow('saldo');
    expect(tx.paymentReceipt.create).not.toHaveBeenCalled();
    await controller.pay('123', { ...body, amountInCents: 1000 }, { headers: {} } as Request);
    await expect(controller.pay('123', { ...body, amountInCents: 2000 }, { headers: {} } as Request)).rejects.toThrow('Identificador');
  });
});

describe('Cancelamento de produtos', () => {
  it('registra motivo e operador no cancelamento', async () => {
    const { controller, tx } = setup();
    const itemId = '11111111-1111-4111-8111-111111111111';
    tx.tab.findFirst.mockResolvedValueOnce({
      id: 'tab', sessionId: 'session', session: { tableId: 'table', tableName: '02' },
      shares: [{ amountInCents: 10000, item: { id: itemId, productName: 'Produto', quantity: 2, order: { createdByName: 'Garçom', createdAt: new Date() }, participants: [{ tab: { number: '123' } }] } }],
    });
    await controller.cancel('123', itemId, { reason: 'Cliente desistiu' }, { headers: {} } as Request);
    expect(tx.orderItem.updateMany).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ cancellationReason: 'Cliente desistiu', canceledById: 'employee', canceledAt: expect.any(Date) }) }));
  });
  it('não cancela produto após pagamento de participante', async () => {
    const { controller, tx } = setup();
    const itemId = '11111111-1111-4111-8111-111111111111';
    tx.tab.findFirst.mockResolvedValueOnce({
      id: 'tab', sessionId: 'session', session: { tableId: 'table', tableName: '02' },
      shares: [{ amountInCents: 10000, item: { id: itemId, productName: 'Produto', quantity: 2, order: { createdByName: 'Garçom', createdAt: new Date() }, participants: [{ tab: { number: '123' } }] } }],
    });
    tx.paymentReceipt.count.mockResolvedValueOnce(1);
    await expect(controller.cancel('123', itemId, { reason: 'Cliente desistiu' }, { headers: {} } as Request)).rejects.toThrow('estorno');
    expect(tx.orderItem.updateMany).not.toHaveBeenCalled();
  });
});

describe('Fechamento pela portaria', () => {
  it('recusa comandas com débito, mesmo quando o cliente envia valor zero', async () => {
    const { controller, tx, openedAt } = setup();
    await expect(controller.closeWithoutDebt('123', { method: 'CASH', amountInCents: 0, openedAt }, { headers: {} } as Request)).rejects.toThrow('saldo devedor');
    expect(tx.paymentReceipt.create).not.toHaveBeenCalled();
    expect(tx.tabPayment.create).not.toHaveBeenCalled();
  });
  it('fecha comanda sem consumo e não permite registrar valor positivo', async () => {
    const { controller, tx, openedAt } = setup();
    tx.tab.findFirst.mockResolvedValueOnce(null);
    expect((await controller.closeWithoutDebt('123', { method: 'CASH', amountInCents: 0, openedAt }, { headers: {} } as Request)).closed).toBe(true);
    await expect(controller.closeWithoutDebt('123', { method: 'CASH', amountInCents: 100, openedAt }, { headers: {} } as Request)).rejects.toThrow('sem saldo devedor');
  });
});
