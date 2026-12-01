import { describe, expect, it, vi } from 'vitest';
import { createHash } from 'node:crypto';
import { ServiceSessionsService } from './service-sessions.service.js';
import { Prisma } from '../../generated/prisma/client.js';
import type { PrismaService } from './prisma.service.js';
import type { CreateServiceSessionDto } from './dto/create-service-session.dto.js';
import { product, item } from '../../../test/fixtures/catalog.js';
const dto = (): CreateServiceSessionDto => ({ requestId: 'af6d81dd-3358-4606-b575-2c8bd76ff738', tableId: 'table-1', tabs: [{ number: '1', items: [item()] }] });
function setup() {
  const saved = { id: 'session', tableId: 'table-1', createdAt: new Date('2026-11-20T12:00:00Z'), tabs: [{ id: 'tab-1', number: '1' }] };
  const tx = {
    order: { findUnique: vi.fn().mockResolvedValue(null), create: vi.fn().mockResolvedValue({}) },
    restaurantTable: { update: vi.fn(), findUnique: vi.fn().mockResolvedValue({ id: 'table-1', name: '01' }) },
    registeredTab: { findMany: vi.fn().mockResolvedValue([{ number: '1', customerName: 'Maria', customerPhone: '11999999999' }]) },
    product: { findMany: vi.fn().mockResolvedValue([product()]) },
    tab: { findMany: vi.fn().mockResolvedValue([]), createMany: vi.fn() },
    serviceSession: { findFirst: vi.fn().mockResolvedValue(null), create: vi.fn().mockResolvedValue({ ...saved, tabs: [] }), findUniqueOrThrow: vi.fn().mockResolvedValue(saved) },
  };
  const transaction = vi.fn(async (callback: (client: typeof tx) => unknown) => callback(tx));
  return { service: new ServiceSessionsService({ $transaction: transaction } as unknown as PrismaService), tx, transaction, saved };
}
describe('Confirmação de atendimento', () => {
  it('persiste snapshots, dados do cliente, estação, garçom e participação financeira', async () => {
    const { service, tx, transaction } = setup();
    expect(await service.create(dto(), { id: 'waiter', name: 'Maria' })).toMatchObject({ id: 'session', status: 'OPEN', tableId: 'table-1', tabs: [{ id: 'tab-1', number: '1' }] });
    expect(transaction).toHaveBeenCalledWith(expect.any(Function), { isolationLevel: 'Serializable' });
    expect(tx.tab.createMany).toHaveBeenCalledWith({ data: [expect.objectContaining({ number: '1', customerName: 'Maria', customerPhone: '11999999999', sessionId: 'session' })] });
    expect(tx.order.create).toHaveBeenCalledWith({ data: expect.objectContaining({ createdById: 'waiter', createdByName: 'Maria', sessionId: 'session', items: { create: [expect.objectContaining({ productId: 'burger', productName: 'Hambúrguer', quantity: 1, unitPriceInCents: 1001, station: 'KITCHEN', participants: { createMany: { data: [expect.objectContaining({ amountInCents: 1001 })] } } })] } }) });
  });
  it('reenvio devolve atendimento existente sem persistir outro pedido', async () => {
    const { service, tx, saved } = setup();
    tx.order.findUnique.mockResolvedValueOnce({ session: saved, requestHash: createHash('sha256').update(JSON.stringify(dto())).digest('hex') });
    expect((await service.create(dto())).id).toBe('session');
    expect(tx.order.create).not.toHaveBeenCalled();
    expect(tx.restaurantTable.findUnique).not.toHaveBeenCalled();
  });
  it('rejeita o mesmo identificador com outro conteúdo', async () => {
    const { service, tx, saved } = setup();
    tx.order.findUnique.mockResolvedValueOnce({ session: saved, requestHash: 'another-payload' });
    await expect(service.create(dto())).rejects.toThrow('outro atendimento');
  });
  it('reutiliza mesa ocupada e comanda existente, sem abrir outro atendimento', async () => {
    const { service, tx, saved } = setup();
    tx.serviceSession.findFirst.mockResolvedValueOnce(saved);
    tx.tab.findMany.mockResolvedValueOnce([{ number: '1', session: { tableId: 'table-1' }, payment: null }]);
    await service.create(dto());
    expect(tx.serviceSession.create).not.toHaveBeenCalled();
    expect(tx.tab.createMany).not.toHaveBeenCalled();
    expect(tx.order.create).toHaveBeenCalledWith({ data: expect.objectContaining({ items: { create: [expect.objectContaining({ requestedById: 'tab-1' })] } }) });
  });
  it.each(['mesa inválida', 'comanda não aberta', 'produto inválido', 'outra mesa', 'comanda paga'])('rejeita %s sem criar pedido', async (kind) => {
    const { service, tx } = setup();
    if (kind === 'mesa inválida') tx.restaurantTable.findUnique.mockResolvedValueOnce(null);
    if (kind === 'comanda não aberta') tx.registeredTab.findMany.mockResolvedValueOnce([]);
    if (kind === 'produto inválido') tx.product.findMany.mockResolvedValueOnce([]);
    if (kind === 'outra mesa') tx.tab.findMany.mockResolvedValueOnce([{ number: '1', session: { tableId: 'other', tableName: '02' }, payment: null }]);
    if (kind === 'comanda paga') tx.tab.findMany.mockResolvedValueOnce([{ number: '1', session: { tableId: 'table-1' }, payment: { id: 'payment' } }]);
    await expect(service.create(dto())).rejects.toThrow();
    expect(tx.order.create).not.toHaveBeenCalled();
  });
  it.each(['duplicada', 'sem itens', 'solicitante', 'sem participação', 'participante inexistente'])('rejeita estrutura de atendimento: %s', async (kind) => {
    const { service, tx } = setup();
    const input = dto();
    if (kind === 'duplicada') input.tabs.push({ number: '1', items: [] });
    if (kind === 'sem itens') input.tabs[0].items = [];
    if (kind === 'solicitante') input.tabs[0].items[0].requestedBy = '2';
    if (kind === 'sem participação') input.tabs[0].items[0].participants = ['2'];
    if (kind === 'participante inexistente') input.tabs[0].items[0].participants = ['1', '2'];
    await expect(service.create(input)).rejects.toThrow();
    expect(tx.order.create).not.toHaveBeenCalled();
  });
  it('agrupa itens idênticos e registra personalizações em tabelas próprias', async () => {
    const { service, tx } = setup(); const input = dto();
    input.tabs[0].items.push(item());
    await service.create(input);
    expect(tx.order.create).toHaveBeenCalledWith({ data: expect.objectContaining({ items: { create: [expect.objectContaining({ quantity: 2, ingredients: { createMany: { data: [] } }, modifiers: { createMany: { data: [] } } })] } }) });
  });
  it.each(['P2002', 'P2034'])('repete conflito transitório %s e devolve resultado', async (code) => {
    const { service, transaction } = setup();
    transaction.mockRejectedValueOnce(new Prisma.PrismaClientKnownRequestError('conflict', { code, clientVersion: 'test' }));
    expect((await service.create(dto())).id).toBe('session');
    expect(transaction).toHaveBeenCalledTimes(2);
  });
  it('limita tentativas e não repete falhas inesperadas', async () => {
    const { service, transaction } = setup();
    transaction.mockRejectedValue(new Prisma.PrismaClientKnownRequestError('conflict', { code: 'P2034', clientVersion: 'test' }));
    await expect(service.create(dto())).rejects.toThrow('simultaneamente');
    expect(transaction).toHaveBeenCalledTimes(4);
    transaction.mockClear();
    const failure = new Error('database unavailable'); transaction.mockRejectedValue(failure);
    await expect(service.create(dto())).rejects.toBe(failure);
    expect(transaction).toHaveBeenCalledTimes(1);
  });
});
