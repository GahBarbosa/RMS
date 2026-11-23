import { describe, expect, it, vi } from 'vitest';
import type { Request } from 'express';
import { CustomersController } from './customers.controller.js';
import type { PrismaService } from '../service-sessions/prisma.service.js';
import type { IdentityService } from '../identity/identity.service.js';
import { Prisma } from '../../generated/prisma/client.js';
function setup() {
  const db = {
    customer: { findMany: vi.fn().mockResolvedValue([]), findUnique: vi.fn().mockResolvedValue({ id: 'customer', name: 'Maria' }), create: vi.fn().mockResolvedValue({ id: 'customer' }) },
    tabPayment: { findMany: vi.fn().mockResolvedValue([]) },
    paymentReceipt: { findMany: vi.fn().mockResolvedValue([]) },
    customerDebt: { findUnique: vi.fn().mockResolvedValue(null), update: vi.fn() },
    customerDebtReceipt: { findUnique: vi.fn().mockResolvedValue(null), create: vi.fn() },
  };
  const transaction = vi.fn(async (callback: (client: typeof db) => unknown) => callback(db));
  const identity = { employee: vi.fn().mockResolvedValue({ id: 'manager' }) } as unknown as IdentityService;
  return { controller: new CustomersController({ ...db, $transaction: transaction } as unknown as PrismaService, identity), db, transaction };
}
const request = { headers: {} } as Request;
const receipt = { requestId: 'request', amountInCents: 100, expectedBalanceInCents: 500, method: 'PIX' as const };
describe('Cadastro e extratos de clientes', () => {
  it.each(['', ' Maria ', '(11) 9999'])('busca clientes por nome/telefone: %s', async (search) => {
    const { controller, db } = setup();
    await controller.list(search);
    const value = search.trim(), digits = value.replace(/\D/g, '');
    expect(db.customer.findMany).toHaveBeenCalledWith(expect.objectContaining({ take: 50, where: value ? { OR: [{ name: { contains: value, mode: 'insensitive' } }, ...(digits ? [{ phone: { contains: digits } }] : [])] } : {} }));
  });
  it('normaliza nome e telefone antes do cadastro', async () => {
    const { controller, db } = setup();
    await controller.create({ name: ' Maria ', phone: '+55 (11) 99999-9999' });
    expect(db.customer.create).toHaveBeenCalledWith({ data: { name: 'Maria', phone: '5511999999999' } });
  });
  it.each([{ name: ' ', phone: '11999999999' }, { name: 'Maria', phone: '123' }, { name: 'Maria', phone: '1'.repeat(16) }])('recusa dados inválidos sem gravar: %j', async (dto) => {
    const { controller, db } = setup(); await expect(controller.create(dto)).rejects.toThrow('válidos');
    expect(db.customer.create).not.toHaveBeenCalled();
  });
  it('traduz telefone duplicado e preserva erros inesperados', async () => {
    const { controller, db } = setup();
    db.customer.create.mockRejectedValueOnce(new Prisma.PrismaClientKnownRequestError('duplicate', { code: 'P2002', clientVersion: 'test' }));
    await expect(controller.create({ name: 'Maria', phone: '11999999999' })).rejects.toThrow('esse telefone');
    const error = new Error('database unavailable'); db.customer.create.mockRejectedValueOnce(error);
    await expect(controller.create({ name: 'Maria', phone: '11999999999' })).rejects.toBe(error);
  });
  it.each(['', 'Maria', '11999'])('soma somente o saldo em aberto no painel gerencial: %s', async (search) => {
    const { controller, db } = setup();
    db.customer.findMany.mockResolvedValueOnce([{ id: 'customer', name: 'Maria', debts: [{ amountInCents: 1000, paidInCents: 400 }, { amountInCents: 500, paidInCents: 500 }] }, { id: 'clear', debts: [] }]);
    expect(await controller.accounts(search)).toEqual([{ id: 'customer', name: 'Maria', balanceInCents: -600 }, { id: 'clear', balanceInCents: -0 }]);
  });
  it('não mistura pagamentos de reutilizações da mesma comanda', async () => {
    const { controller, db } = setup();
    const first = new Date('2026-11-19T10:00:00Z'), second = new Date('2026-11-20T10:00:00Z');
    db.tabPayment.findMany.mockResolvedValueOnce([{ id: 'old', number: '1', openedAt: first, debt: { amountInCents: 1000, paidInCents: 200 } }, { id: 'new', number: '1', openedAt: second, debt: null }]);
    const receipts = [{ number: '1', openedAt: first, amountInCents: 200 }, { number: '1', openedAt: second, amountInCents: 900 }, { number: '2', openedAt: first, amountInCents: 300 }];
    db.paymentReceipt.findMany.mockResolvedValueOnce(receipts);
    const result = await controller.account('customer');
    expect(result.balanceInCents).toBe(-800);
    expect(result.closings[0].payments).toEqual([receipts[0]]);
    expect(result.closings[1].payments).toEqual([receipts[1]]);
  });
  it('recusa cliente inexistente antes de consultar consumo', async () => {
    const { controller, db } = setup(); db.customer.findUnique.mockResolvedValueOnce(null);
    await expect(controller.account('unknown')).rejects.toThrow('Cliente não encontrado');
    expect(db.tabPayment.findMany).not.toHaveBeenCalled();
  });
  it('recusa dívida inexistente e identificador reutilizado em outro pagamento', async () => {
    const { controller, db } = setup();
    await expect(controller.payDebt('debt', receipt, request)).rejects.toThrow('Dívida não encontrada');
    db.customerDebtReceipt.findUnique.mockResolvedValueOnce({ debtId: 'other', amountInCents: 100, method: 'PIX' });
    await expect(controller.payDebt('debt', receipt, request)).rejects.toThrow('já utilizado');
    expect(db.customerDebt.update).not.toHaveBeenCalled();
  });
  it.each(['P2002', 'P2034'])('converte conflito de recebimento %s em mensagem para atualizar saldo', async (code) => {
    const { controller, transaction } = setup(); transaction.mockRejectedValueOnce(new Prisma.PrismaClientKnownRequestError('conflict', { code, clientVersion: 'test' }));
    await expect(controller.payDebt('debt', receipt, request)).rejects.toThrow('saldo mudou');
  });
});
