import { BadRequestException, ConflictException } from '@nestjs/common';

export function applyPayment(total: number, paid: number, amount: number, expected?: number) {
  const remaining = total - paid;
  if (remaining < 0 || !Number.isSafeInteger(remaining)) throw new ConflictException('Saldo inconsistente. Consulte novamente.');
  if (expected !== undefined && expected !== remaining) throw new ConflictException('O saldo mudou. Atualize a comanda antes de pagar.');
  if (!Number.isSafeInteger(amount) || amount < 0 || amount > remaining || (amount === 0 && remaining !== 0)) throw new BadRequestException('Informe um valor positivo de até o saldo em aberto.');
  return { remainingInCents: remaining - amount, closed: amount === remaining };
}
