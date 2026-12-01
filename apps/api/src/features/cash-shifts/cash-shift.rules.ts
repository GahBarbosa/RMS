import { BadRequestException, ConflictException } from '@nestjs/common';
import type { Prisma } from '../../generated/prisma/client.js';
export function verifyOpening(amount: number, confirmation: number) {
  if (![amount, confirmation].every((value) => Number.isSafeInteger(value) && value >= 0 && value <= 2147483647)) throw new BadRequestException('Informe um saldo inicial válido em centavos.');
  if (amount !== confirmation) throw new BadRequestException('A conferência não corresponde ao saldo inicial.');
}
export function expectedCash(opening: number, cash: number, supplies: number, withdrawals: number, adjustments = 0) {
  const total = opening + cash + supplies - withdrawals + adjustments;
  if (!Number.isSafeInteger(total) || total < 0 || total > 2147483647) throw new ConflictException('Saldo de dinheiro fora do limite. Confira o turno.');
  return total;
}
export async function requireOpenCashShift(tx: Prisma.TransactionClient, employeeId: string) {
  const shift = await tx.cashShift.findFirst({ where: { employeeId, closedAt: null }, select: { id: true, drawerId: true } });
  if (!shift) throw new ConflictException('Abra seu turno no Caixa e confira o saldo inicial antes de receber pagamentos.');
  if (!shift.drawerId) throw new ConflictException('Vincule seu turno a uma gaveta física no Caixa antes de receber pagamentos.');
  return shift.id;
}
