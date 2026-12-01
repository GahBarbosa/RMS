import { describe, expect, it, vi } from 'vitest';
import { CatalogController } from './catalog.controller.js';
import type { PrismaService } from './prisma.service.js';
import { Prisma } from '../../generated/prisma/client.js';
function setup() {
  const db = {
    restaurantTable: { update: vi.fn(), findMany: vi.fn().mockResolvedValue([{ id: 'one', sessions: [] }, { id: 'two', sessions: [{ tabs: [{ number: '2' }, { number: '3' }] }] }]), findUnique: vi.fn().mockResolvedValue({ id: 'target', name: '02', sessions: [] }) },
    serviceSession: { updateMany: vi.fn().mockResolvedValue({ count: 1 }) },
    registeredTab: { findUnique: vi.fn().mockResolvedValue(null), findMany: vi.fn() },
    product: { findMany: vi.fn() },
  };
  const transaction = vi.fn(async (callback: (tx: typeof db) => unknown) => callback(db));
  return { controller: new CatalogController({ ...db, $transaction: transaction } as unknown as PrismaService), db, transaction };
}
describe('Consulta e transferência das mesas', () => {
  it('retorna mesas vazias e ocupadas com as comandas vinculadas', async () => {
    const { controller } = setup();
    expect(await controller.tables()).toEqual([{ id: 'one', status: 'FREE', tabNumbers: [] }, { id: 'two', status: 'OCCUPIED', tabNumbers: ['2', '3'] }]);
  });
  it('diferencia mesa inexistente, vazia e atendimento ativo', async () => {
    const { controller, db } = setup();
    expect(await controller.attendance('target')).toBeNull();
    db.restaurantTable.findUnique.mockResolvedValueOnce(null);
    await expect(controller.attendance('missing')).rejects.toThrow('Mesa não encontrada');
    const session = { id: 'session', tabs: [], orders: [] };
    db.restaurantTable.findUnique.mockResolvedValueOnce({ sessions: [session] });
    expect(await controller.attendance('target')).toBe(session);
  });
  it('recusa comanda sem abertura na portaria', async () => {
    const { controller, db } = setup();
    await expect(controller.openTab('1')).rejects.toThrow('não está aberta');
    db.registeredTab.findUnique.mockResolvedValueOnce({ number: '1' });
    expect(await controller.openTab('1')).toEqual({ number: '1' });
  });
  it('transfere o atendimento atualizando nome e ID da mesa juntos', async () => {
    const { controller, db, transaction } = setup();
    expect(await controller.transfer('source', { sessionId: 'session', targetId: 'target' })).toEqual({ tableId: 'target' });
    expect(db.serviceSession.updateMany).toHaveBeenCalledWith({ where: { id: 'session', tableId: 'source', closedAt: null }, data: { tableId: 'target', tableName: '02' } });
    expect(transaction).toHaveBeenCalledWith(expect.any(Function), { isolationLevel: 'Serializable' });
  });
  it.each(['mesma mesa', 'inexistente', 'ocupada', 'atendimento alterado'])('impede transferência para %s', async (kind) => {
    const { controller, db } = setup();
    if (kind === 'inexistente') db.restaurantTable.findUnique.mockResolvedValueOnce(null);
    if (kind === 'ocupada') db.restaurantTable.findUnique.mockResolvedValueOnce({ id: 'target', sessions: [{ id: 'other' }] });
    if (kind === 'atendimento alterado') db.serviceSession.updateMany.mockResolvedValueOnce({ count: 0 });
    await expect(controller.transfer('source', { sessionId: 'session', targetId: kind === 'mesma mesa' ? 'source' : 'target' })).rejects.toThrow();
    if (kind !== 'atendimento alterado') expect(db.serviceSession.updateMany).not.toHaveBeenCalled();
  });
  it.each(['P2002', 'P2034'])('traduz conflito concorrente %s', async (code) => {
    const { controller, transaction } = setup();
    transaction.mockRejectedValueOnce(new Prisma.PrismaClientKnownRequestError('conflict', { code, clientVersion: 'test' }));
    await expect(controller.transfer('source', { sessionId: 'session', targetId: 'target' })).rejects.toThrow('Uma das mesas mudou');
  });
  it('preserva falhas inesperadas sem apresentar sucesso', async () => {
    const { controller, transaction } = setup(); const error = new Error('database unavailable'); transaction.mockRejectedValueOnce(error);
    await expect(controller.transfer('source', { sessionId: 'session', targetId: 'target' })).rejects.toBe(error);
  });
});
