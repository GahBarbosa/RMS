import { ConflictException, Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { Prisma, PaymentMethod } from '../../generated/prisma/client.js';
import { PrismaService } from '../service-sessions/prisma.service.js';
import type { OpenCashShiftDto, CashMovementDto, CloseCashShiftDto, AssignCashDrawerDto } from './cash-shift.dto.js';
import { expectedCash, verifyOpening } from './cash-shift.rules.js';
@Injectable()
export class CashShiftService {
  constructor(private readonly db: PrismaService) {}
  async transaction<T>(work: (tx: Prisma.TransactionClient) => Promise<T>) {
    try { return await this.db.$transaction(work, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable }); }
    catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && ['P2002', 'P2034'].includes(error.code)) throw new ConflictException('O turno mudou. Atualize antes de tentar novamente.');
      throw error;
    }
  }
  private async owned(tx: Prisma.TransactionClient, id: string, employeeId: string) {
    const shift = await tx.cashShift.findFirst({ where: { id, employeeId } });
    if (!shift) throw new NotFoundException('Turno não encontrado para este operador.');
    return shift;
  }
  async summary(tx: Prisma.TransactionClient, shift: { id: string; openingInCents: number }) {
    const receipts = await tx.paymentReceipt.groupBy({ by: ['method'], where: { cashShiftId: shift.id }, _sum: { amountInCents: true } });
    const debtReceipts = await tx.customerDebtReceipt.groupBy({ by: ['method'], where: { cashShiftId: shift.id }, _sum: { amountInCents: true } });
    const movements = await tx.cashMovement.groupBy({ by: ['kind'], where: { cashShiftId: shift.id }, _sum: { amountInCents: true } });
    const received = Object.fromEntries(Object.values(PaymentMethod).map((method) => [method, [...receipts, ...debtReceipts].filter((entry) => entry.method === method).reduce((sum, entry) => sum + (entry._sum.amountInCents ?? 0), 0)])) as Record<PaymentMethod, number>;
    const suppliesInCents = movements.find(({ kind }) => kind === 'SUPPLY')?._sum.amountInCents ?? 0;
    const originalWithdrawalsInCents = movements.find(({ kind }) => kind === 'WITHDRAWAL')?._sum.amountInCents ?? 0;
    const adjustments = await tx.cashDrawerAdjustment.groupBy({ by: ['kind'], where: { cashShiftId: shift.id }, _sum: { deltaInCents: true } });
    const adjustmentsInCents = adjustments.find(({ kind }) => kind === 'BALANCE')?._sum.deltaInCents ?? 0;
    const managerialWithdrawals = -(adjustments.find(({ kind }) => kind === 'WITHDRAWAL')?._sum.deltaInCents ?? 0);
    const withdrawalsInCents = originalWithdrawalsInCents + managerialWithdrawals - (adjustments.find(({ kind }) => kind === 'WITHDRAWAL_CORRECTION')?._sum.deltaInCents ?? 0);
    return { received, suppliesInCents, withdrawalsInCents, adjustmentsInCents,
      expectedCashInCents: expectedCash(shift.openingInCents, received.CASH, suppliesInCents, withdrawalsInCents, adjustmentsInCents),
      adjustments: await tx.cashDrawerAdjustment.findMany({ where: { cashShiftId: shift.id }, orderBy: { createdAt: 'desc' }, take: 20 }),
      movements: await tx.cashMovement.findMany({ where: { cashShiftId: shift.id }, orderBy: { createdAt: 'desc' }, take: 20, include: { corrections: { orderBy: { revision: 'desc' }, take: 1, select: { correctedAmountInCents: true, employeeName: true, reason: true } } } }),
    };
  }
  state(employeeId: string) {
    return this.transaction(async (tx) => {
      const shift = await tx.cashShift.findFirst({ where: { employeeId, closedAt: null } });
      const recentClosed = await tx.cashShift.findMany({ where: { employeeId, closedAt: { not: null } }, orderBy: { closedAt: 'desc' }, take: 5 });
      const drawers = await tx.cashDrawer.findMany({ where: { active: true }, orderBy: { name: 'asc' }, include: { shifts: { where: { closedAt: null }, take: 1, select: { employeeName: true } } } });
      const linked = shift?.drawerId ? shift : null;
      return {
        drawers: drawers.map(({ id, name, shifts }) => ({ id, name, occupiedBy: shifts[0]?.employeeName ?? null })),
        pendingShiftId: shift && !shift.drawerId ? shift.id : null,
        shift: linked ? { ...linked, ...await this.summary(tx, linked) } : null,
        recentClosed: linked ? recentClosed : [],
      };
    });
  }
  open(dto: OpenCashShiftDto, employee: { id: string; name: string }) {
    verifyOpening(dto.openingInCents, dto.confirmationInCents);
    return this.transaction(async (tx) => {
      const previous = await tx.cashShift.findUnique({ where: { requestId: dto.requestId } });
      if (previous) {
        if (previous.employeeId !== employee.id || previous.openingInCents !== dto.openingInCents || previous.drawerId !== dto.drawerId) throw new ConflictException('Identificador já utilizado em outra abertura.');
        return previous;
      }
      if (await tx.cashShift.findFirst({ where: { employeeId: employee.id, closedAt: null } })) throw new ConflictException('Você já possui um turno aberto. Atualize para retomá-lo.');
      const drawer = await this.availableDrawer(tx, dto.drawerId, dto.openingInCents);
      return tx.cashShift.create({ data: { requestId: dto.requestId, employeeId: employee.id, employeeName: employee.name, openingInCents: dto.openingInCents, drawerId: drawer.id, drawerName: drawer.name } });
    });
  }
  private async availableDrawer(tx: Prisma.TransactionClient, drawerId: string, counted: number) {
    const drawer = await tx.cashDrawer.findUnique({ where: { id: drawerId } });
    if (!drawer || !drawer.active) throw new BadRequestException('Escolha uma gaveta física ativa.');
    if (await tx.cashShift.findFirst({ where: { drawerId, closedAt: null } })) throw new ConflictException('Esta gaveta está ocupada por outro turno. Escolha uma gaveta livre.');
    if (drawer.balanceInCents !== counted) throw new ConflictException('O saldo contado difere do saldo registrado da gaveta. Solicite a conferência do gerente.');
    return drawer;
  }
  assignDrawer(id: string, dto: AssignCashDrawerDto, employeeId: string) {
    verifyOpening(dto.openingInCents, dto.confirmationInCents);
    return this.transaction(async (tx) => {
      const shift = await this.owned(tx, id, employeeId);
      if (shift.closedAt) throw new ConflictException('Este turno já foi fechado.');
      if (shift.drawerId) {
        if (shift.drawerId === dto.drawerId && shift.drawerAssignmentRequestId === dto.requestId) {
          const reconciliation = await tx.cashDrawerAdjustment.findUnique({ where: { requestId: dto.requestId } });
          if (reconciliation && reconciliation.newBalanceInCents !== dto.openingInCents) throw new ConflictException('Identificador já utilizado em outra conferência.');
          return shift;
        }
        throw new ConflictException('O turno já está vinculado a uma gaveta.');
      }
      const drawer = await this.availableDrawer(tx, dto.drawerId, dto.openingInCents);
      const summary = await this.summary(tx, shift);
      // A legacy shift did not represent a physical drawer. Reconcile its ledger
      // with the manager-registered drawer balance without rewriting old entries.
      await tx.cashDrawerAdjustment.create({ data: {
          requestId: dto.requestId, drawerId: drawer.id, cashShiftId: shift.id,
          employeeId, employeeName: shift.employeeName, kind: 'BALANCE',
          previousBalanceInCents: summary.expectedCashInCents, newBalanceInCents: drawer.balanceInCents,
          deltaInCents: drawer.balanceInCents - summary.expectedCashInCents,
          reason: 'Conciliação automática do turno legado ao saldo cadastrado da gaveta, após contagem física na vinculação',
      } });
      return tx.cashShift.update({ where: { id }, data: { drawerId: drawer.id, drawerName: drawer.name, drawerAssignmentRequestId: dto.requestId } });
    });
  }
  move(id: string, dto: CashMovementDto, employeeId: string) {
    return this.transaction(async (tx) => {
      const previous = await tx.cashMovement.findUnique({ where: { requestId: dto.requestId } });
      if (previous) {
        if (previous.cashShiftId !== id || previous.employeeId !== employeeId || previous.kind !== dto.kind || previous.amountInCents !== dto.amountInCents || previous.reason !== dto.reason.trim()) throw new ConflictException('Identificador já utilizado em outra movimentação.');
        return previous;
      }
      const shift = await this.owned(tx, id, employeeId);
      if (shift.closedAt) throw new ConflictException('Este turno já foi fechado.');
      const summary = await this.summary(tx, shift);
      if (summary.expectedCashInCents !== dto.expectedCashInCents) throw new ConflictException('O saldo do turno mudou. Atualize antes de movimentar.');
      if (dto.kind === 'WITHDRAWAL' && dto.amountInCents > summary.expectedCashInCents) throw new BadRequestException('A sangria não pode superar o dinheiro esperado no caixa.');
      expectedCash(summary.expectedCashInCents, 0, dto.kind === 'SUPPLY' ? dto.amountInCents : 0, dto.kind === 'WITHDRAWAL' ? dto.amountInCents : 0);
      return tx.cashMovement.create({ data: { requestId: dto.requestId, cashShiftId: id, employeeId, kind: dto.kind, amountInCents: dto.amountInCents, reason: dto.reason.trim() } });
    });
  }
  close(id: string, dto: CloseCashShiftDto, employeeId: string) {
    return this.transaction(async (tx) => {
      const shift = await this.owned(tx, id, employeeId);
      if (shift.closedAt) {
        if (shift.closeRequestId === dto.requestId && shift.countedClosingInCents === dto.countedInCents && (shift.closingNotes ?? '') === (dto.notes?.trim() ?? '')) return shift;
        throw new ConflictException('Este turno já foi fechado.');
      }
      const summary = await this.summary(tx, shift);
      if (summary.expectedCashInCents !== dto.expectedCashInCents) throw new ConflictException('O saldo do turno mudou. Atualize antes de fechar.');
      const differenceInCents = dto.countedInCents - summary.expectedCashInCents;
      if (differenceInCents !== 0 && (dto.notes?.trim().length ?? 0) < 3) throw new BadRequestException('Justifique a diferença entre o dinheiro contado e o esperado.');
      if (shift.drawerId) await tx.cashDrawer.update({ where: { id: shift.drawerId }, data: { balanceInCents: dto.countedInCents } });
      return tx.cashShift.update({ where: { id }, data: { closedAt: new Date(), closeRequestId: dto.requestId, expectedClosingInCents: summary.expectedCashInCents, countedClosingInCents: dto.countedInCents, differenceInCents, closingNotes: dto.notes?.trim() || null } });
    });
  }
}
