import { Injectable, NotFoundException, ConflictException, BadRequestException } from '@nestjs/common';
import { CashShiftService } from './cash-shift.service.js';
import type { CreateCashDrawerDto, AdjustDrawerBalanceDto, CorrectWithdrawalDto, DrawerWithdrawalDto } from './cash-drawer.dto.js';
import { expectedCash } from './cash-shift.rules.js';
@Injectable()
export class CashDrawerService {
  constructor(private readonly shifts: CashShiftService) {}
  list() {
    return this.shifts.transaction(async (tx) => {
      const drawers = await tx.cashDrawer.findMany({ orderBy: { name: 'asc' }, include: { shifts: { where: { closedAt: null }, take: 1 }, adjustments: { orderBy: { createdAt: 'desc' }, take: 20 } } });
      const result = [];
      for (const { shifts, ...drawer } of drawers) {
        const shift = shifts[0] ? { ...shifts[0], ...await this.shifts.summary(tx, shifts[0]) } : null;
        result.push({ ...drawer, balanceInCents: shift?.expectedCashInCents ?? drawer.balanceInCents, shift });
      }
      return result;
    });
  }
  create(dto: CreateCashDrawerDto, employee: { id: string; name: string }) {
    return this.shifts.transaction(async (tx) => {
      const previous = await tx.cashDrawer.findUnique({ where: { requestId: dto.requestId } });
      if (previous) {
        const initial = await tx.cashDrawerAdjustment.findUnique({ where: { requestId: dto.requestId } });
        if (previous.name !== dto.name.trim() || initial?.newBalanceInCents !== dto.balanceInCents || initial.employeeId !== employee.id) throw new ConflictException('Identificador já utilizado em outro cadastro.');
        return previous;
      }
      if (await tx.cashDrawer.findUnique({ where: { name: dto.name.trim() } })) throw new ConflictException('Já existe uma gaveta com este nome.');
      const drawer = await tx.cashDrawer.create({ data: { requestId: dto.requestId, name: dto.name.trim(), balanceInCents: dto.balanceInCents } });
      await tx.cashDrawerAdjustment.create({ data: { requestId: dto.requestId, drawerId: drawer.id, employeeId: employee.id, employeeName: employee.name, kind: 'INITIAL', previousBalanceInCents: 0, newBalanceInCents: dto.balanceInCents, deltaInCents: dto.balanceInCents, reason: 'Cadastro da gaveta e conferência do saldo inicial' } });
      return drawer;
    });
  }
  adjust(id: string, dto: AdjustDrawerBalanceDto, employee: { id: string; name: string }) {
    return this.shifts.transaction(async (tx) => {
      const previous = await tx.cashDrawerAdjustment.findUnique({ where: { requestId: dto.requestId } });
      if (previous) {
        if (previous.kind !== 'BALANCE' || previous.drawerId !== id || previous.employeeId !== employee.id || previous.newBalanceInCents !== dto.balanceInCents || previous.previousBalanceInCents !== dto.expectedBalanceInCents || previous.cashShiftId !== (dto.expectedShiftId ?? null) || previous.reason !== dto.reason.trim()) throw new ConflictException('Identificador já utilizado em outro ajuste.');
        return previous;
      }
      const drawer = await tx.cashDrawer.findUnique({ where: { id } });
      if (!drawer) throw new NotFoundException('Gaveta não encontrada.');
      const shift = await tx.cashShift.findFirst({ where: { drawerId: id, closedAt: null } });
      if ((shift?.id ?? null) !== (dto.expectedShiftId ?? null)) throw new ConflictException('A ocupação da gaveta mudou. Atualize antes de ajustar.');
      const current = shift ? (await this.shifts.summary(tx, shift)).expectedCashInCents : drawer.balanceInCents;
      if (current !== dto.expectedBalanceInCents) throw new ConflictException('O saldo da gaveta mudou. Atualize antes de ajustar.');
      const adjustment = await tx.cashDrawerAdjustment.create({ data: { requestId: dto.requestId, drawerId: id, cashShiftId: shift?.id, employeeId: employee.id, employeeName: employee.name, kind: 'BALANCE', previousBalanceInCents: current, newBalanceInCents: dto.balanceInCents, deltaInCents: dto.balanceInCents - current, reason: dto.reason.trim() } });
      await tx.cashDrawer.update({ where: { id }, data: { balanceInCents: dto.balanceInCents } });
      return adjustment;
    });
  }
  withdraw(id: string, dto: DrawerWithdrawalDto, employee: { id: string; name: string }) {
    return this.shifts.transaction(async (tx) => {
      const previous = await tx.cashDrawerAdjustment.findUnique({ where: { requestId: dto.requestId } });
      if (previous) {
        if (previous.kind !== 'WITHDRAWAL' || previous.drawerId !== id || previous.employeeId !== employee.id || previous.deltaInCents !== -dto.amountInCents || previous.previousBalanceInCents !== dto.expectedBalanceInCents || previous.cashShiftId !== (dto.expectedShiftId ?? null) || previous.reason !== dto.reason.trim()) throw new ConflictException('Identificador já utilizado em outra sangria.');
        return previous;
      }
      const drawer = await tx.cashDrawer.findUnique({ where: { id } });
      if (!drawer) throw new NotFoundException('Gaveta não encontrada.');
      const shift = await tx.cashShift.findFirst({ where: { drawerId: id, closedAt: null } });
      if ((shift?.id ?? null) !== (dto.expectedShiftId ?? null)) throw new ConflictException('A ocupação da gaveta mudou. Atualize antes de retirar.');
      const current = shift ? (await this.shifts.summary(tx, shift)).expectedCashInCents : drawer.balanceInCents;
      if (current !== dto.expectedBalanceInCents) throw new ConflictException('O saldo da gaveta mudou. Atualize antes de retirar.');
      if (dto.amountInCents > current) throw new BadRequestException('A sangria não pode superar o dinheiro disponível na gaveta.');
      const balance = current - dto.amountInCents;
      const result = await tx.cashDrawerAdjustment.create({ data: { requestId: dto.requestId, drawerId: id, cashShiftId: shift?.id, employeeId: employee.id, employeeName: employee.name, kind: 'WITHDRAWAL', previousBalanceInCents: current, newBalanceInCents: balance, deltaInCents: -dto.amountInCents, reason: dto.reason.trim() } });
      await tx.cashDrawer.update({ where: { id }, data: { balanceInCents: balance } });
      return result;
    });
  }
  correctWithdrawal(drawerId: string, movementId: string, dto: CorrectWithdrawalDto, employee: { id: string; name: string }) {
    return this.shifts.transaction(async (tx) => {
      const previous = await tx.cashDrawerAdjustment.findUnique({ where: { requestId: dto.requestId } });
      if (previous) {
        if (previous.kind !== 'WITHDRAWAL_CORRECTION' || previous.drawerId !== drawerId || previous.movementId !== movementId || previous.employeeId !== employee.id || previous.correctedAmountInCents !== dto.amountInCents || previous.previousBalanceInCents !== dto.expectedBalanceInCents || previous.reason !== dto.reason.trim()) throw new ConflictException('Identificador já utilizado em outra correção.');
        return previous;
      }
      const movement = await tx.cashMovement.findUnique({ where: { id: movementId }, include: { shift: true, corrections: { orderBy: { revision: 'desc' }, take: 1 } } });
      if (!movement || movement.shift.drawerId !== drawerId) throw new NotFoundException('Sangria não encontrada nesta gaveta.');
      if (movement.kind !== 'WITHDRAWAL') throw new BadRequestException('Escolha uma movimentação de sangria.');
      if (movement.shift.closedAt) throw new ConflictException('O turno já foi fechado. O fechamento histórico não pode ser alterado.');
      const effective = movement.corrections[0]?.correctedAmountInCents ?? movement.amountInCents;
      const current = (await this.shifts.summary(tx, movement.shift)).expectedCashInCents;
      if (effective !== dto.expectedAmountInCents || current !== dto.expectedBalanceInCents) throw new ConflictException('A sangria ou o saldo mudou. Atualize antes de corrigir.');
      const delta = effective - dto.amountInCents;
      const balance = expectedCash(current, 0, 0, 0, delta);
      const adjustment = await tx.cashDrawerAdjustment.create({ data: { requestId: dto.requestId, drawerId, cashShiftId: movement.cashShiftId, movementId, revision: (movement.corrections[0]?.revision ?? 0) + 1, employeeId: employee.id, employeeName: employee.name, kind: 'WITHDRAWAL_CORRECTION', previousBalanceInCents: current, newBalanceInCents: balance, deltaInCents: delta, correctedAmountInCents: dto.amountInCents, reason: dto.reason.trim() } });
      await tx.cashDrawer.update({ where: { id: drawerId }, data: { balanceInCents: balance } });
      return adjustment;
    });
  }
}
