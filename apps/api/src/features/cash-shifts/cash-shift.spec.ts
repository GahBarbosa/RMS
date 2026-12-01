import { describe, expect, it, vi } from 'vitest';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { CashShiftService } from './cash-shift.service.js';
import { expectedCash, requireOpenCashShift, verifyOpening } from './cash-shift.rules.js';
import { OpenCashShiftDto, CashMovementDto, CloseCashShiftDto } from './cash-shift.dto.js';
import { Prisma } from '../../generated/prisma/client.js';
import type { PrismaService } from '../service-sessions/prisma.service.js';
const requestId = '648ebd3d-8bdb-4193-87e7-7aa6b0b4cb91';
const drawerId = "e2fcbd97-f323-4bd1-a93d-fc902a72e0e9";
const open = { requestId, drawerId, openingInCents: 10000, confirmationInCents: 10000 };
function setup() {
  const shift = { id: 'shift', drawerId, drawerName: 'Gaveta 1', employeeId: 'operator', employeeName: 'Maria', openingInCents: 10000, openedAt: new Date(), closedAt: null, closeRequestId: null, countedClosingInCents: null, closingNotes: null };
  const tx = {
    cashDrawer: { findMany: vi.fn().mockResolvedValue([]), findUnique: vi.fn().mockResolvedValue({ id: drawerId, name: "Gaveta 1", active: true, balanceInCents: 10000 }), update: vi.fn() },
    cashDrawerAdjustment: { create: vi.fn(), findUnique: vi.fn(), groupBy: vi.fn().mockResolvedValue([]), findMany: vi.fn().mockResolvedValue([]) },
    cashShift: { findUnique: vi.fn().mockResolvedValue(null), findFirst: vi.fn().mockResolvedValue(shift), findMany: vi.fn().mockResolvedValue([]), create: vi.fn(async ({ data }: { data: object }) => ({ id: 'shift', ...data })), update: vi.fn(async ({ data }: { data: object }) => ({ ...shift, ...data })) },
    paymentReceipt: { groupBy: vi.fn().mockResolvedValue([{ method: 'CASH', _sum: { amountInCents: 2000 } }, { method: 'PIX', _sum: { amountInCents: 3000 } }]) },
    customerDebtReceipt: { groupBy: vi.fn().mockResolvedValue([{ method: 'CASH', _sum: { amountInCents: 1000 } }]) },
    cashMovement: { groupBy: vi.fn().mockResolvedValue([{ kind: 'SUPPLY', _sum: { amountInCents: 500 } }, { kind: 'WITHDRAWAL', _sum: { amountInCents: 1000 } }]), findMany: vi.fn().mockResolvedValue([]), findUnique: vi.fn().mockResolvedValue(null), create: vi.fn(async ({ data }: { data: object }) => data) },
  };
  const transaction = vi.fn(async (callback: (value: typeof tx) => unknown) => callback(tx));
  return { tx, shift, transaction, service: new CashShiftService({ $transaction: transaction } as unknown as PrismaService) };
}
describe('Conferência do caixa', () => {
  it('confere dois valores iguais, inclusive saldo zero', () => { expect(() => verifyOpening(0, 0)).not.toThrow(); expect(() => verifyOpening(10000, 10000)).not.toThrow(); });
  it('rejeita divergência, frações, negativos e excesso no saldo inicial', () => {
    expect(() => verifyOpening(10000, 9999)).toThrow('conferência');
    for (const value of [-1, .5, Infinity, NaN, 2147483648]) expect(() => verifyOpening(value, value)).toThrow('válido');
  });
  it('calcula dinheiro com entradas e retiradas sem misturar meios digitais', () => {
    expect(expectedCash(10000, 3000, 500, 1000)).toBe(12500);
    expect(() => expectedCash(100, 0, 0, 200)).toThrow('fora do limite');
    expect(() => expectedCash(2147483647, 1, 0, 0)).toThrow('fora do limite');
  });
  it('valida DTOs de abertura, movimentos e encerramento', async () => {
    expect(await validate(plainToInstance(OpenCashShiftDto, open))).toHaveLength(0);
    expect(await validate(plainToInstance(OpenCashShiftDto, { ...open, openingInCents: -1 }))).not.toHaveLength(0);
    expect(await validate(plainToInstance(CashMovementDto, { requestId, kind: 'WITHDRAWAL', amountInCents: 100, expectedCashInCents: 1000, reason: 'Compra' }))).toHaveLength(0);
    expect(await validate(plainToInstance(CashMovementDto, { requestId, kind: 'OTHER', amountInCents: 0, expectedCashInCents: 1000, reason: '  ' }))).not.toHaveLength(0);
    expect(await validate(plainToInstance(CloseCashShiftDto, { requestId, countedInCents: 0, expectedCashInCents: 0 }))).toHaveLength(0);
  });
});
describe('Turnos persistidos por operador', () => {
  it('abre com autoria e saldo em transação serializável', async () => {
    const { service, tx, transaction } = setup(); tx.cashShift.findFirst.mockResolvedValueOnce(null).mockResolvedValueOnce(null);
    await service.open(open, { id: 'operator', name: 'Maria' });
    expect(tx.cashShift.create).toHaveBeenCalledWith({ data: { requestId, employeeId: 'operator', employeeName: 'Maria', openingInCents: 10000, drawerId, drawerName: 'Gaveta 1' } });
    expect(transaction).toHaveBeenCalledWith(expect.any(Function), { isolationLevel: 'Serializable' });
  });
  it('reenvio não cria outro turno e protege requestId de outro operador/valor', async () => {
    const { service, tx, shift } = setup(); tx.cashShift.findUnique.mockResolvedValue(shift);
    expect(await service.open(open, { id: 'operator', name: 'Maria' })).toBe(shift);
    expect(tx.cashShift.create).not.toHaveBeenCalled();
    await expect(service.open(open, { id: 'other', name: 'Outro' })).rejects.toThrow('outra abertura');
    await expect(service.open({ ...open, openingInCents: 0, confirmationInCents: 0 }, { id: 'operator', name: 'Maria' })).rejects.toThrow('outra abertura');
  });
  it('não permite duas aberturas do mesmo operador', async () => {
    const { service, tx } = setup(); await expect(service.open(open, { id: 'operator', name: 'Maria' })).rejects.toThrow('turno aberto'); expect(tx.cashShift.create).not.toHaveBeenCalled();
  });
  it('retoma turno existente e separa dinheiro dos recebimentos digitais', async () => {
    const { service } = setup(); const result = await service.state('operator');
    expect(result.shift).toMatchObject({ id: 'shift', expectedCashInCents: 12500, received: { CASH: 3000, PIX: 3000, DEBIT: 0, CREDIT: 0 }, suppliesInCents: 500, withdrawalsInCents: 1000 });
  });
  it('sem turno aberto devolve somente o histórico', async () => {
    const { service, tx, shift } = setup(); tx.cashShift.findFirst.mockResolvedValueOnce(null); tx.cashShift.findMany.mockResolvedValueOnce([{ ...shift, closedAt: new Date() }]);
    expect((await service.state('operator')).shift).toBeNull(); expect(tx.paymentReceipt.groupBy).not.toHaveBeenCalled();
  });
  it.each(['P2002', 'P2034'])('traduz conflito concorrente %s', async (code) => {
    const { service, transaction } = setup(); transaction.mockRejectedValueOnce(new Prisma.PrismaClientKnownRequestError('conflict', { code, clientVersion: 'test' }));
    await expect(service.state('operator')).rejects.toThrow('turno mudou');
  });
});
const movement = { requestId, kind: 'WITHDRAWAL' as const, amountInCents: 500, expectedCashInCents: 12500, reason: 'Retirada para cofre' };
const close = { requestId, expectedCashInCents: 12500, countedInCents: 12500 };
describe('Movimentos e fechamento', () => {
  it('registra sangria/suprimento com motivo e autoria', async () => {
    const { service, tx } = setup(); await service.move('shift', movement, 'operator');
    expect(tx.cashMovement.create).toHaveBeenCalledWith({ data: { requestId, kind: 'WITHDRAWAL', amountInCents: 500, reason: 'Retirada para cofre', employeeId: 'operator', cashShiftId: 'shift' } });
    await service.move('shift', { ...movement, kind: 'SUPPLY' }, 'operator');
  });
  it('reenvio não duplica movimento, e requestId divergente é recusado', async () => {
    const { service, tx } = setup(); tx.cashMovement.findUnique.mockResolvedValue({ ...movement, cashShiftId: 'shift', employeeId: 'operator' });
    await service.move('shift', movement, 'operator'); expect(tx.cashMovement.create).not.toHaveBeenCalled();
    await expect(service.move('shift', { ...movement, amountInCents: 501 }, 'operator')).rejects.toThrow('outra movimentação');
  });
  it('bloqueia sangria superior ao saldo, saldo desatualizado e turno alheio', async () => {
    const { service, tx } = setup();
    await expect(service.move('shift', { ...movement, amountInCents: 12501 }, 'operator')).rejects.toThrow('não pode superar');
    await expect(service.move('shift', { ...movement, expectedCashInCents: 12501 }, 'operator')).rejects.toThrow('saldo do turno mudou');
    tx.cashShift.findFirst.mockResolvedValueOnce(null);
    await expect(service.move('shift', movement, 'other')).rejects.toThrow('este operador');
    expect(tx.cashMovement.create).not.toHaveBeenCalled();
  });
  it('não aceita movimentação nem fechamento novo em turno encerrado', async () => {
    const { service, tx, shift } = setup(); tx.cashShift.findFirst.mockResolvedValue({ ...shift, closedAt: new Date() });
    await expect(service.move('shift', movement, 'operator')).rejects.toThrow('já foi fechado');
    await expect(service.close('shift', close, 'operator')).rejects.toThrow('já foi fechado');
  });
  it('fecha com valores conferidos e exige motivo para diferenças', async () => {
    const { service, tx } = setup();
    await expect(service.close('shift', { ...close, countedInCents: 12400 }, 'operator')).rejects.toThrow('Justifique');
    expect(tx.cashShift.update).not.toHaveBeenCalled();
    const result = await service.close('shift', { ...close, countedInCents: 12400, notes: ' Diferença conferida ' }, 'operator');
    expect(result).toMatchObject({ differenceInCents: -100, expectedClosingInCents: 12500, countedClosingInCents: 12400, closingNotes: 'Diferença conferida', closeRequestId: requestId });
  });
  it('rejeita fechamento com saldo desatualizado', async () => {
    const { service, tx } = setup(); await expect(service.close('shift', { ...close, expectedCashInCents: 10000 }, 'operator')).rejects.toThrow('saldo do turno mudou'); expect(tx.cashShift.update).not.toHaveBeenCalled();
  });
  it('reenvio de fechamento devolve o mesmo registro', async () => {
    const { service, tx, shift } = setup(); const closed = { ...shift, closedAt: new Date(), closeRequestId: requestId, countedClosingInCents: 12500, closingNotes: null }; tx.cashShift.findFirst.mockResolvedValueOnce(closed);
    expect(await service.close('shift', close, 'operator')).toBe(closed); expect(tx.cashShift.update).not.toHaveBeenCalled();
  });
  it('pagamento exige turno aberto do operador', async () => {
    const { tx } = setup();
    expect(await requireOpenCashShift(tx as unknown as Prisma.TransactionClient, 'operator')).toBe('shift');
    tx.cashShift.findFirst.mockResolvedValueOnce(null);
    await expect(requireOpenCashShift(tx as unknown as Prisma.TransactionClient, 'operator')).rejects.toThrow('Abra seu turno');
  });
});

describe('Gavetas físicas', () => {
  it('bloqueia gaveta ocupada mesmo para outro operador', async () => {
    const { service, tx } = setup(); tx.cashShift.findFirst.mockResolvedValueOnce(null);
    await expect(service.open(open, { id: 'other', name: 'Outro' })).rejects.toThrow('ocupada');
    expect(tx.cashShift.create).not.toHaveBeenCalled();
  });
  it('exige gaveta ativa e saldo conferido contra o cadastro', async () => {
    const { service, tx } = setup(); tx.cashShift.findFirst.mockResolvedValue(null);
    await expect(service.open({ ...open, openingInCents: 0, confirmationInCents: 0 }, { id: 'other', name: 'Outro' })).rejects.toThrow('saldo contado');
    tx.cashDrawer.findUnique.mockResolvedValue(null);
    await expect(service.open(open, { id: 'other', name: 'Outro' })).rejects.toThrow('ativa');
  });
  it('fechamento conserva saldo contado na gaveta para a próxima abertura', async () => {
    const { service, tx } = setup(); await service.close('shift', close, 'operator');
    expect(tx.cashDrawer.update).toHaveBeenCalledWith({ where: { id: drawerId }, data: { balanceInCents: 12500 } });
  });
  it('pagamento legado exige vínculo explícito com gaveta', async () => {
    const { tx, shift } = setup(); tx.cashShift.findFirst.mockResolvedValue({ ...shift, drawerId: null });
    await expect(requireOpenCashShift(tx as unknown as Prisma.TransactionClient, 'operator')).rejects.toThrow('Vincule');
  });
  it('saldo incorpora ajustes e sangrias corrigidas uma única vez', async () => {
    const { service, tx } = setup();
    tx.cashDrawerAdjustment.groupBy.mockResolvedValue([{ kind: 'BALANCE', _sum: { deltaInCents: 500 } }, { kind: 'WITHDRAWAL_CORRECTION', _sum: { deltaInCents: 200 } }]);
    expect((await service.state('operator')).shift).toMatchObject({ expectedCashInCents: 13200, withdrawalsInCents: 800, adjustmentsInCents: 500 });
  });
});

it('vincula turno legado sem recriar pagamentos ou alterar saldo inicial', async () => {
  const { service, tx, shift } = setup();
  tx.cashShift.findFirst.mockResolvedValueOnce({ ...shift, drawerId: null }).mockResolvedValueOnce(null);
  tx.cashDrawer.findUnique.mockResolvedValue({ id: drawerId, name: 'Gaveta 1', active: true, balanceInCents: 12500 });
  await service.assignDrawer('shift', { requestId, drawerId, openingInCents: 12500, confirmationInCents: 12500 }, 'operator');
  expect(tx.cashShift.update).toHaveBeenCalledWith({ where: { id: 'shift' }, data: { drawerId, drawerName: 'Gaveta 1', drawerAssignmentRequestId: requestId } });
  expect(tx.cashShift.create).not.toHaveBeenCalled();
});

it('consulta de abertura não revela saldos nem esperado do turno legado', async () => {
  const { service, tx, shift } = setup();
  tx.cashShift.findFirst.mockResolvedValue({ ...shift, drawerId: null });
  tx.cashDrawer.findMany.mockResolvedValue([{ id: drawerId, name: 'Gaveta', balanceInCents: 10000, shifts: [] }]);
  const result = await service.state('operator');
  expect(result).toMatchObject({ pendingShiftId: 'shift', shift: null, recentClosed: [], drawers: [{ id: drawerId, name: 'Gaveta', occupiedBy: null }] });
  expect(result.drawers[0]).not.toHaveProperty('balanceInCents');
  expect(tx.paymentReceipt.groupBy).not.toHaveBeenCalled();
});
it('concilia legado ao saldo da gaveta sem alterar lançamentos antigos', async () => {
  const { service, tx, shift } = setup();
  tx.cashShift.findFirst.mockResolvedValueOnce({ ...shift, drawerId: null }).mockResolvedValueOnce(null);
  await service.assignDrawer('shift', { requestId, drawerId, openingInCents: 10000, confirmationInCents: 10000 }, 'operator');
  expect(tx.cashDrawerAdjustment.create).toHaveBeenCalledWith({ data: expect.objectContaining({ previousBalanceInCents: 12500, newBalanceInCents: 10000, deltaInCents: -2500, drawerId, cashShiftId: 'shift' }) });
  expect(tx.cashDrawer.update).not.toHaveBeenCalled();
});
