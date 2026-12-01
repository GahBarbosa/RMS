import { describe, expect, it, vi } from 'vitest';
import { CashDrawerService } from './cash-drawer.service.js';
import { CashShiftService } from './cash-shift.service.js';
import type { PrismaService } from '../service-sessions/prisma.service.js';
const actor = { id: 'manager', name: 'Gerente' };
const dto = { requestId: 'request', expectedBalanceInCents: 1000, balanceInCents: 1500, reason: 'Conferência física' };
function setup() {
  const shift = { id: 'shift', drawerId: 'drawer', closedAt: null, openingInCents: 1000 };
  const tx = {
    cashDrawer: { findUnique: vi.fn().mockResolvedValue({ id: 'drawer', balanceInCents: 1000 }), update: vi.fn(), create: vi.fn().mockResolvedValue({ id: 'drawer' }) },
    cashShift: { findFirst: vi.fn().mockResolvedValue(null) },
    cashDrawerAdjustment: { findUnique: vi.fn().mockResolvedValue(null), create: vi.fn(async ({ data }: { data: object }) => data) },
    cashMovement: { findUnique: vi.fn().mockResolvedValue({ id: 'move', cashShiftId: 'shift', shift, kind: 'WITHDRAWAL', amountInCents: 400, corrections: [] }) },
  };
  const shifts = new CashShiftService({ $transaction: async (work: (value: typeof tx) => unknown) => work(tx) } as unknown as PrismaService);
  vi.spyOn(shifts, 'summary').mockResolvedValue({ expectedCashInCents: 1000, received: { CASH: 0, PIX: 0, CREDIT: 0, DEBIT: 0 }, suppliesInCents: 0, withdrawalsInCents: 0, adjustmentsInCents: 0, adjustments: [], movements: [] });
  return { tx, shift, service: new CashDrawerService(shifts) };
}
describe('Ajustes de gaveta pelo gerente', () => {
  it('ajusta gaveta livre com autoria, motivo e diferença em centavos', async () => {
    const { service, tx } = setup();
    expect(await service.adjust('drawer', dto, actor)).toMatchObject({ kind: 'BALANCE', deltaInCents: 500, employeeId: 'manager', previousBalanceInCents: 1000, newBalanceInCents: 1500 });
    expect(tx.cashDrawer.update).toHaveBeenCalledWith({ where: { id: 'drawer' }, data: { balanceInCents: 1500 } });
  });
  it('vincula ajuste ao turno de outro operador e rejeita ocupação desatualizada', async () => {
    const { service, tx, shift } = setup(); tx.cashShift.findFirst.mockResolvedValue(shift);
    await expect(service.adjust('drawer', dto, actor)).rejects.toThrow('ocupação');
    expect(await service.adjust('drawer', { ...dto, expectedShiftId: 'shift' }, actor)).toMatchObject({ cashShiftId: 'shift' });
  });
  it('não grava sobre saldo desatualizado', async () => {
    const { service, tx } = setup();
    await expect(service.adjust('drawer', { ...dto, expectedBalanceInCents: 999 }, actor)).rejects.toThrow('saldo');
    expect(tx.cashDrawerAdjustment.create).not.toHaveBeenCalled();
  });
  it('reenvio devolve ajuste anterior sem duplicar e não permite trocar autoria', async () => {
    const { service, tx } = setup(); const result = await service.adjust('drawer', dto, actor);
    tx.cashDrawerAdjustment.findUnique.mockResolvedValue({ ...result, cashShiftId: null }); tx.cashDrawerAdjustment.create.mockClear();
    await service.adjust('drawer', dto, actor); expect(tx.cashDrawerAdjustment.create).not.toHaveBeenCalled();
    await expect(service.adjust('drawer', dto, { ...actor, id: 'other' })).rejects.toThrow('outro ajuste');
  });
  it('corrige sangria por compensação sem atualizar o lançamento original', async () => {
    const { service, tx } = setup();
    const correction = await service.correctWithdrawal('drawer', 'move', { requestId: 'r', expectedBalanceInCents: 1000, expectedAmountInCents: 400, amountInCents: 200, reason: 'Valor conferido' }, actor);
    expect(correction).toMatchObject({ kind: 'WITHDRAWAL_CORRECTION', deltaInCents: 200, newBalanceInCents: 1200, correctedAmountInCents: 200, revision: 1 });
    expect(tx.cashDrawer.update).toHaveBeenCalledWith({ where: { id: 'drawer' }, data: { balanceInCents: 1200 } });
  });
  it('não corrige turno fechado, sangria alterada ou retirada maior que dinheiro disponível', async () => {
    const { service, tx, shift } = setup();
    const correction = { requestId: 'r', expectedBalanceInCents: 1000, expectedAmountInCents: 400, amountInCents: 200, reason: 'Conferido' };
    await expect(service.correctWithdrawal('drawer', 'move', { ...correction, expectedAmountInCents: 300 }, actor)).rejects.toThrow('mudou');
    await expect(service.correctWithdrawal('drawer', 'move', { ...correction, amountInCents: 1500 }, actor)).rejects.toThrow('fora do limite');
    tx.cashMovement.findUnique.mockResolvedValue({ shift: { ...shift, closedAt: new Date() }, kind: 'WITHDRAWAL' });
    await expect(service.correctWithdrawal('drawer', 'move', correction, actor)).rejects.toThrow('fechado');
    expect(tx.cashDrawerAdjustment.create).not.toHaveBeenCalled();
  });
});

describe('Sangria gerencial sem abrir turno ou contar dinheiro', () => {
  const withdrawal = { requestId: 'request', expectedBalanceInCents: 1000, amountInCents: 200, reason: 'Retirada ao cofre' };
  it('retira da gaveta livre sem procurar turno próprio do gerente', async () => {
    const { service, tx } = setup();
    const result = await service.withdraw('drawer', withdrawal, actor);
    expect(result).toMatchObject({ kind: 'WITHDRAWAL', employeeId: 'manager', deltaInCents: -200, previousBalanceInCents: 1000, newBalanceInCents: 800 });
    expect(tx.cashShift.findFirst).toHaveBeenCalledWith({ where: { drawerId: 'drawer', closedAt: null } });
    expect(tx.cashDrawer.update).toHaveBeenCalledWith({ where: { id: 'drawer' }, data: { balanceInCents: 800 } });
  });
  it('vincula retirada ao turno ocupante e rejeita saldo insuficiente ou desatualizado', async () => {
    const { service, tx, shift } = setup(); tx.cashShift.findFirst.mockResolvedValue(shift);
    await expect(service.withdraw('drawer', withdrawal, actor)).rejects.toThrow('ocupação');
    const linked = { ...withdrawal, expectedShiftId: 'shift' };
    await expect(service.withdraw('drawer', { ...linked, amountInCents: 1001 }, actor)).rejects.toThrow('superar');
    await expect(service.withdraw('drawer', { ...linked, expectedBalanceInCents: 900 }, actor)).rejects.toThrow('saldo');
    expect(await service.withdraw('drawer', linked, actor)).toMatchObject({ cashShiftId: 'shift', deltaInCents: -200 });
  });
  it('não duplica reenvio e rejeita alteração no mesmo requestId', async () => {
    const { service, tx } = setup(); const previous = await service.withdraw('drawer', withdrawal, actor);
    tx.cashDrawerAdjustment.findUnique.mockResolvedValue({ ...previous, cashShiftId: null }); tx.cashDrawerAdjustment.create.mockClear();
    await service.withdraw('drawer', withdrawal, actor); expect(tx.cashDrawerAdjustment.create).not.toHaveBeenCalled();
    await expect(service.withdraw('drawer', { ...withdrawal, amountInCents: 201 }, actor)).rejects.toThrow('outra sangria');
  });
});
