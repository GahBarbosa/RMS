import { describe, expect, it, vi } from 'vitest';
import type { Request } from 'express';
import { OperationsController } from './operations.controller.js';
import type { PrismaService } from '../service-sessions/prisma.service.js';
import type { IdentityService } from '../identity/identity.service.js';
import { Prisma } from '../../generated/prisma/client.js';
function setup() {
  const row = { id: 'item', orderId: 'order', station: 'KITCHEN', productionStatus: 'READY', productName: 'Produto', quantity: 2, variantName: 'Grande', containerName: null, notes: 'Sem sal', completedAt: new Date(), canceledAt: null, cancellationReason: null, product: { image: '/product.jpg' }, requestedBy: { number: '1' }, order: { createdAt: new Date(), session: { tableName: '02' } }, ingredients: [{ action: 'ADD', ingredientName: 'Queijo', quantity: 2 }], modifiers: [{ groupName: 'Ponto', optionName: 'Bem passado' }] };
  const db = {
    orderItem: { findMany: vi.fn().mockResolvedValue([row]), updateMany: vi.fn().mockResolvedValue({ count: 1 }) },
    stockItem: { createMany: vi.fn().mockResolvedValue({ count: 1 }), updateMany: vi.fn().mockResolvedValue({ count: 1 }), findMany: vi.fn() },
    stockMovement: { findUnique: vi.fn().mockResolvedValue(null), create: vi.fn() },
  };
  const transaction = vi.fn(async (callback: (client: typeof db) => unknown) => callback(db));
  const identity = { employee: vi.fn().mockResolvedValue({ id: 'operator' }) } as unknown as IdentityService;
  return { controller: new OperationsController({ ...db, $transaction: transaction } as unknown as PrismaService, identity), db, transaction, row };
}
const request = { headers: {} } as Request;
describe('Fila e ações de produção', () => {
  it('retorna mesa atual, lote, personalizações, foto e horário de conclusão', async () => {
    const { controller, row } = setup();
    expect((await controller.kitchen())[0]).toMatchObject({ id: 'item', orderId: 'order', table: '02', tab: '1', status: 'READY', image: '/product.jpg', completedAt: row.completedAt, ingredients: [{ action: 'ADD', name: 'Queijo', quantity: 2 }], modifiers: ['Ponto: Bem passado'] });
  });
  it('separa estações e filtra somente itens em andamento na consulta do garçom', async () => {
    const { controller, db } = setup();
    await controller.bar();
    expect(db.orderItem.findMany).toHaveBeenLastCalledWith(expect.objectContaining({ where: expect.objectContaining({ station: 'BAR' }) }));
    await controller.waiter();
    expect(db.orderItem.findMany).toHaveBeenLastCalledWith(expect.objectContaining({ where: expect.objectContaining({ OR: [expect.objectContaining({ canceledAt: null, productionStatus: { in: ['PENDING', 'PREPARING'] } })] }) }));
  });
  it('conclui item da estação correta e remove a conclusão ao reabrir', async () => {
    const { controller, db } = setup();
    await controller.updateBar('item', { action: 'complete' });
    expect(db.orderItem.updateMany).toHaveBeenLastCalledWith({ where: { id: 'item', station: 'BAR', canceledAt: null, productionStatus: { in: ['PENDING', 'PREPARING'] } }, data: { productionStatus: 'READY', completedAt: expect.any(Date) } });
    await controller.updateKitchen('item', { action: 'reopen' });
    expect(db.orderItem.updateMany).toHaveBeenLastCalledWith(expect.objectContaining({ data: { productionStatus: 'PREPARING', completedAt: null } }));
  });
  it('recusa ação se o item foi cancelado ou mudou de estado', async () => {
    const { controller, db } = setup(); db.orderItem.updateMany.mockResolvedValueOnce({ count: 0 });
    await expect(controller.updateKitchen('item', { action: 'start' })).rejects.toThrow('mudou de estado');
  });
});
describe('Movimentações de estoque', () => {
  it('normaliza cadastro e recusa insumo duplicado', async () => {
    const { controller, db } = setup();
    await controller.createStock({ name: ' Arroz ', unit: ' g ', minimum: 100 });
    expect(db.stockItem.createMany).toHaveBeenCalledWith({ data: { name: 'Arroz', unit: 'g', minimum: 100 }, skipDuplicates: true });
    db.stockItem.createMany.mockResolvedValueOnce({ count: 0 });
    await expect(controller.createStock({ name: 'Arroz', unit: 'g', minimum: 100 })).rejects.toThrow('Já existe');
  });
  it.each([-3, 3])('movimenta %s unidades com responsável e motivo na transação', async (delta) => {
    const { controller, db, transaction } = setup();
    await controller.moveStock('item', { delta, reason: ' Conferência ' }, request);
    expect(db.stockMovement.create).toHaveBeenCalledWith({ data: { itemId: 'item', employeeId: 'operator', delta, reason: 'Conferência', requestId: undefined } });
    expect(db.stockItem.updateMany).toHaveBeenCalledWith(expect.objectContaining({ where: { id: 'item', quantity: { gte: Math.max(0, -delta), lte: 2147483647 - Math.max(0, delta) } } }));
    expect(transaction).toHaveBeenCalledWith(expect.any(Function), { isolationLevel: 'Serializable' });
  });
  it('não grava movimento se não houver saldo suficiente ou item válido', async () => {
    const { controller, db } = setup(); db.stockItem.updateMany.mockResolvedValueOnce({ count: 0 });
    await expect(controller.moveStock('item', { delta: -3, reason: 'Saída' }, request)).rejects.toThrow('saldo fora do limite');
    expect(db.stockMovement.create).not.toHaveBeenCalled();
  });
  it('reenvio não incrementa saldo novamente e recusa identificador reutilizado', async () => {
    const { controller, db } = setup();
    db.stockMovement.findUnique.mockResolvedValue({ itemId: 'item', delta: 3, reason: 'Entrada' });
    await controller.moveStock('item', { requestId: 'request', delta: 3, reason: 'Entrada' }, request);
    expect(db.stockItem.updateMany).not.toHaveBeenCalled();
    await expect(controller.moveStock('item', { requestId: 'request', delta: 4, reason: 'Entrada' }, request)).rejects.toThrow('já utilizado');
  });
  it.each(['P2002', 'P2034'])('trata conflito concorrente %s', async (code) => {
    const { controller, transaction } = setup(); transaction.mockRejectedValueOnce(new Prisma.PrismaClientKnownRequestError('conflict', { code, clientVersion: 'test' }));
    await expect(controller.moveStock('item', { delta: 3, reason: 'Entrada' }, request)).rejects.toThrow('estoque mudou');
  });
});
