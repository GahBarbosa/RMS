import { describe, expect, it, vi } from 'vitest';
import { OperationsController } from './operations.controller.js';
import type { IdentityService } from '../identity/identity.service.js';
import type { PrismaService } from '../service-sessions/prisma.service.js';
import { Prisma } from '../../generated/prisma/client.js';
function setup() {
  const closed = new Date(Date.now() - 1800000);
  const db = {
    orderItem: { findMany: vi.fn().mockResolvedValue([{ id: 'a', productionStatus: 'PREPARING' }, { id: 'b', productionStatus: 'READY' }]), updateMany: vi.fn().mockResolvedValue({ count: 1 }) },
    stockItem: { findMany: vi.fn().mockResolvedValue([]) },
    registeredTab: { findMany: vi.fn().mockResolvedValue([{ number: '1', closedAt: null }, { number: '2', closedAt: closed }, { number: '3', closedAt: new Date(Date.now() - 7200000) }]), createMany: vi.fn().mockResolvedValue({ count: 1 }), findUniqueOrThrow: vi.fn().mockResolvedValue({ closedAt: closed }), updateMany: vi.fn().mockResolvedValue({ count: 1 }) },
    tab: { findMany: vi.fn().mockResolvedValue([{ number: '1', session: { tableName: '01' } }]), findFirst: vi.fn().mockResolvedValue(null) },
    customer: { findUnique: vi.fn().mockResolvedValue({ id: 'customer', name: 'Maria', phone: '11999999999' }) },
  };
  const transaction = vi.fn(async (callback: (tx: typeof db) => unknown) => callback(db));
  return { controller: new OperationsController({ ...db, $transaction: transaction } as unknown as PrismaService, {} as IdentityService), db, transaction };
}
const selection = { items: [{ id: 'a', expectedStatus: 'PREPARING' as const, status: 'READY' as const }, { id: 'b', expectedStatus: 'READY' as const, status: 'PREPARING' as const }] };
describe('Ações do lote por estação', () => {
  it.each(['BAR', 'KITCHEN'] as const)('atualiza somente o lote da estação %s e registra conclusão parcial', async (station) => {
    const { controller, db, transaction } = setup();
    if (station === 'BAR') await controller.updateBarOrder('order', selection);
    else await controller.updateKitchenOrder('order', selection);
    expect(transaction).toHaveBeenCalledWith(expect.any(Function), { isolationLevel: 'Serializable' });
    expect(db.orderItem.findMany).toHaveBeenCalledWith({ where: { orderId: 'order', station, canceledAt: null, productionStatus: { not: 'DELIVERED' } }, select: { id: true, productionStatus: true } });
    expect(db.orderItem.updateMany).toHaveBeenNthCalledWith(1, expect.objectContaining({ data: { productionStatus: 'READY', completedAt: expect.any(Date) } }));
    expect(db.orderItem.updateMany).toHaveBeenNthCalledWith(2, expect.objectContaining({ data: { productionStatus: 'PREPARING', completedAt: null } }));
  });
  it('não regrava itens cujo estado não mudou', async () => {
    const { controller, db } = setup();
    await controller.updateBarOrder('order', { items: [{ id: 'a', expectedStatus: 'PREPARING', status: 'PREPARING' }, { id: 'b', expectedStatus: 'READY', status: 'READY' }] });
    expect(db.orderItem.updateMany).not.toHaveBeenCalled();
  });
  it('recusa alterações concorrentes durante a gravação', async () => {
    const { controller, db } = setup(); db.orderItem.updateMany.mockResolvedValueOnce({ count: 0 });
    await expect(controller.updateKitchenOrder('order', selection)).rejects.toThrow('pedido mudou');
    expect(db.orderItem.updateMany).toHaveBeenCalledTimes(1);
  });
  it('valida a lista completa antes de escrever', async () => {
    const { controller, db } = setup();
    await expect(controller.updateKitchenOrder('order', { items: [selection.items[0]] })).rejects.toThrow('pedido mudou');
    expect(db.orderItem.updateMany).not.toHaveBeenCalled();
  });
  it('traduz conflito de transação, mas preserva falhas inesperadas', async () => {
    const { controller, transaction } = setup();
    transaction.mockRejectedValueOnce(new Prisma.PrismaClientKnownRequestError('conflict', { code: 'P2034', clientVersion: 'test' }));
    await expect(controller.updateBarOrder('order', selection)).rejects.toThrow('pedido mudou');
    const error = new Error('offline'); transaction.mockRejectedValueOnce(error);
    await expect(controller.updateBarOrder('order', selection)).rejects.toBe(error);
  });
});
describe('Portaria e consulta de estoque', () => {
  it('mostra mesa somente para comanda aberta e reserva números recém-fechados', async () => {
    const { controller } = setup();
    expect(await controller.tabs()).toEqual([expect.objectContaining({ number: '1', table: '01', reserved: false }), expect.objectContaining({ number: '2', table: null, reserved: true }), expect.objectContaining({ number: '3', table: null, reserved: false })]);
  });
  it('consulta estoque com histórico recente e identidade do operador', async () => {
    const { controller, db } = setup(); await controller.stock();
    expect(db.stockItem.findMany).toHaveBeenCalledWith(expect.objectContaining({ include: { counts: expect.objectContaining({ take: 10, include: { employee: { select: { name: true } } } }), movements: expect.objectContaining({ take: 10, include: { employee: { select: { name: true } } } }) } }));
  });
  it('reutiliza cadastro do cliente ao abrir comanda e recusa cliente inexistente', async () => {
    const { controller, db } = setup();
    const dto = { number: '1', customerId: 'customer', customerName: 'Ignorado', customerPhone: '11900000000' };
    await controller.openTab(dto);
    expect(db.registeredTab.createMany).toHaveBeenCalledWith({ data: { number: '1', customerId: 'customer', customerName: 'Maria', customerPhone: '11999999999' }, skipDuplicates: true });
    db.customer.findUnique.mockResolvedValueOnce(null);
    await expect(controller.openTab(dto)).rejects.toThrow('Cliente não encontrado');
    expect(db.registeredTab.createMany).toHaveBeenCalledTimes(1);
  });
  it('não reutiliza número ainda vinculado a um atendimento nem sobrescreve abertura concorrente', async () => {
    const { controller, db } = setup();
    const dto = { number: '1', customerName: 'Maria', customerPhone: '11999999999' };
    db.registeredTab.createMany.mockResolvedValue({ count: 0 });
    db.registeredTab.findUniqueOrThrow.mockResolvedValue({ closedAt: new Date(Date.now() - 7200000) });
    db.tab.findFirst.mockResolvedValueOnce({ id: 'active-tab' });
    await expect(controller.openTab(dto)).rejects.toThrow('demais comandas');
    expect(db.registeredTab.updateMany).not.toHaveBeenCalled();
    db.registeredTab.updateMany.mockResolvedValueOnce({ count: 0 });
    await expect(controller.openTab(dto)).rejects.toThrow('já está aberta');
  });
});
