import { describe, expect, it, vi } from 'vitest';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import type { Request } from 'express';
import { CustomersController, CreateCustomerDto, DebtReceiptDto } from './customers.controller.js';
import { CheckoutController } from '../checkout/checkout.controller.js';
import type { PrismaService } from '../service-sessions/prisma.service.js';
import type { IdentityService } from '../identity/identity.service.js';
const employee = { employee: vi.fn().mockResolvedValue({ id: 'operator' }) } as unknown as IdentityService;
const request = { headers: {} } as Request;
const openedAt = new Date('2026-11-19T12:00:00Z');
function setup(paid = 500, customerId: string | null = 'customer') {
  const registered = { number: '18', openedAt, customerId, customerName: 'Maria', customerPhone: '11999999999' };
  const closing = { id: 'closing', number: '18', openedAt, amountInCents: 1500 };
  const debt = { id: 'debt', amountInCents: 1000, paidInCents: 0 };
  const tx = {
    restaurantTable: { update: vi.fn() },
    cashShift: { findFirst: vi.fn().mockResolvedValue({ id: "shift", drawerId: "drawer" }) },
    registeredTab: { findUnique: vi.fn().mockResolvedValue(registered), update: vi.fn(), updateMany: vi.fn().mockResolvedValue({ count: 1 }) },
    tab: { findFirst: vi.fn().mockResolvedValue({ id: 'tab', sessionId: 'session', session: { tableId: 'table', tableName: '02' }, shares: [{ amountInCents: 1500, item: { id: 'item', productName: 'Suco', quantity: 1, order: { createdByName: 'João', createdAt: openedAt }, participants: [{ tab: { number: '18' } }] } }] }), count: vi.fn().mockResolvedValue(0) },
    paymentReceipt: { findUnique: vi.fn().mockResolvedValue(null), findMany: vi.fn().mockResolvedValue(paid ? [{ amountInCents: paid }] : []), create: vi.fn() },
    tabPayment: { create: vi.fn().mockResolvedValue(closing), findUnique: vi.fn().mockResolvedValue({ ...closing, debt }) },
    serviceSession: { update: vi.fn() },
    customerDebt: { findUnique: vi.fn().mockResolvedValue(null), create: vi.fn().mockResolvedValue(debt), update: vi.fn() },
    customerDebtReceipt: { findUnique: vi.fn().mockResolvedValue(null), create: vi.fn().mockResolvedValue({ id: 'receipt' }) },
  };
  const transaction = vi.fn(async (fn: (client: typeof tx) => unknown) => fn(tx));
  const db = { ...tx, $transaction: transaction } as unknown as PrismaService;
  return { tx, transaction, checkout: new CheckoutController(db, employee), customers: new CustomersController(db, employee) };
}
describe('Clientes e fiado', () => {
  it('valida cadastro e recebimentos positivos', async () => {
    expect(await validate(plainToInstance(CreateCustomerDto, { name: 'Maria', phone: '11999999999' }))).toHaveLength(0);
    expect(await validate(plainToInstance(CreateCustomerDto, { name: ' ', phone: 'abc' }))).not.toHaveLength(0);
    expect(await validate(plainToInstance(DebtReceiptDto, { requestId: 'bad', amountInCents: 0, expectedBalanceInCents: -1, method: 'FIADO' }))).not.toHaveLength(0);
  });
  it.each([0, 500])('transfere somente o saldo após pagamento de %i e libera atendimento', async (paid) => {
    const { tx, checkout, transaction } = setup(paid);
    const response = await checkout.closeOnCredit('18', { requestId: 'request', openedAt: openedAt.toISOString(), expectedBalanceInCents: 1500 - paid }, request);
    expect(response).toMatchObject({ closed: true, debtInCents: 1500 - paid });
    expect(tx.customerDebt.create).toHaveBeenCalledWith({ data: expect.objectContaining({ amountInCents: 1500 - paid, customerId: 'customer', closingId: 'closing' }) });
    expect(tx.paymentReceipt.create).not.toHaveBeenCalled();
    expect(tx.tabPayment.create).toHaveBeenCalledWith({ data: expect.objectContaining({ amountInCents: 1500, customerId: 'customer', itemsSnapshot: expect.arrayContaining([expect.objectContaining({ productName: 'Suco', orderedAt: openedAt.toISOString() })]) }) });
    expect(tx.serviceSession.update).toHaveBeenCalled();
    expect(transaction).toHaveBeenCalledWith(expect.any(Function), { isolationLevel: 'Serializable' });
  });
  it('exige cliente cadastrado e saldo atualizado', async () => {
    const dto = { requestId: 'request', openedAt: openedAt.toISOString(), expectedBalanceInCents: 1000 };
    const missing = setup(500, null);
    await expect(missing.checkout.closeOnCredit('18', dto, request)).rejects.toThrow('cliente cadastrado');
    expect(missing.tx.customerDebt.create).not.toHaveBeenCalled();
    const changed = setup();
    await expect(changed.checkout.closeOnCredit('18', { ...dto, expectedBalanceInCents: 800 }, request)).rejects.toThrow('saldo mudou');
    expect(changed.tx.registeredTab.update).not.toHaveBeenCalled();
  });
  it('reenvio retorna o encerramento existente sem duplicar dívida', async () => {
    const { tx, checkout } = setup();
    tx.customerDebt.findUnique.mockResolvedValue({ amountInCents: 1000, closing: { number: '18', openedAt } });
    const dto = { requestId: 'request', openedAt: openedAt.toISOString(), expectedBalanceInCents: 1000 };
    await expect(checkout.closeOnCredit('18', dto, request)).resolves.toMatchObject({ debtInCents: 1000 });
    expect(tx.customerDebt.create).not.toHaveBeenCalled();
    await expect(checkout.closeOnCredit('19', dto, request)).rejects.toThrow('já utilizado');
  });
  it('reativa um novo ciclo sem apagar nem duplicar o fiado anterior', async () => {
    const { checkout, tx } = setup();
    tx.tabPayment.findUnique.mockResolvedValue({ id: 'closing', number: '18', openedAt, paidAt: new Date(), debt: { amountInCents: 1000 } });
    await expect(checkout.reactivate('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa')).resolves.toMatchObject({ number: '18' });
    expect(tx.customerDebt.create).not.toHaveBeenCalled();
    expect(tx.customerDebt.update).not.toHaveBeenCalled();
  });
  it('recebe dívida parcialmente, rejeita excesso e preserva idempotência', async () => {
    const { tx, customers } = setup();
    tx.customerDebt.findUnique.mockResolvedValue({ id: 'debt', amountInCents: 1000, paidInCents: 200 });
    const dto = { requestId: 'request', amountInCents: 300, expectedBalanceInCents: 800, method: 'PIX' as const };
    await customers.payDebt('debt', dto, request);
    expect(tx.customerDebt.update).toHaveBeenCalledWith({ where: { id: 'debt' }, data: { paidInCents: { increment: 300 } } });
    tx.customerDebt.update.mockClear();
    await expect(customers.payDebt('debt', { ...dto, amountInCents: 900 }, request)).rejects.toThrow('saldo em aberto');
    expect(tx.customerDebt.update).not.toHaveBeenCalled();
    tx.customerDebtReceipt.findUnique.mockResolvedValue({ debtId: 'debt', amountInCents: 300, method: 'PIX' });
    await customers.payDebt('debt', dto, request);
    expect(tx.customerDebt.update).not.toHaveBeenCalled();
  });
});
