import { BadRequestException, Body, ConflictException, Controller, NotFoundException, Param, ParseUUIDPipe, Post, Req } from '@nestjs/common';
import { IsInt, IsString, IsUUID, Length, Matches, Max, Min } from 'class-validator';
import type { Request } from 'express';
import { Prisma } from '../../generated/prisma/client.js';
import { Access, sessionToken } from '../identity/access.guard.js';
import { IdentityService } from '../identity/identity.service.js';
import { PrismaService } from '../service-sessions/prisma.service.js';

export function stockDay(now = new Date()) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit', day: '2-digit' }).format(now);
}
export function countDifference(previous: number, counted: number, expected: number) {
  if (![previous, counted, expected].every((value) => Number.isSafeInteger(value) && value >= 0 && value <= 2147483647)) throw new BadRequestException('Informe quantidades inteiras válidas.');
  if (previous !== expected) throw new ConflictException('O saldo mudou. Atualize antes de confirmar a contagem.');
  return counted - previous;
}
export class DailyCountDto {
  @IsUUID() requestId: string;
  @Matches(/^\d{4}-\d{2}-\d{2}$/) day: string;
  @IsInt() @Min(0) @Max(2147483647) quantity: number;
  @IsInt() @Min(0) @Max(2147483647) expectedQuantity: number;
  @IsString() @Length(2, 200) @Matches(/\S/) notes: string;
}
@Controller('operations/stock')
@Access(['STOCK'])
export class DailyCountController {
  constructor(private readonly db: PrismaService, private readonly identity: IdentityService) {}

  @Post(':id/counts')
  async create(@Param('id', ParseUUIDPipe) id: string, @Body() dto: DailyCountDto, @Req() request: Request) {
    const employee = await this.identity.employee(sessionToken(request));
    try {
      return await this.db.$transaction(async (tx) => {
        const previous = await tx.stockDailyCount.findUnique({ where: { requestId: dto.requestId } });
        if (previous) {
          if (previous.itemId !== id || previous.countedQuantity !== dto.quantity || previous.day.toISOString().slice(0, 10) !== dto.day || previous.notes !== dto.notes.trim()) throw new ConflictException('Identificador já utilizado em outra contagem.');
          return previous;
        }
        if (dto.day !== stockDay()) throw new BadRequestException('A contagem ajusta o saldo atual e deve ser registrada na data de hoje.');
        const item = await tx.stockItem.findUnique({ where: { id } });
        if (!item) throw new NotFoundException('Produto de estoque não encontrado.');
        const difference = countDifference(item.quantity, dto.quantity, dto.expectedQuantity);
        const day = new Date(dto.day + 'T00:00:00.000Z');
        if (await tx.stockDailyCount.findUnique({ where: { itemId_day: { itemId: id, day } } })) throw new ConflictException('Já existe contagem deste produto hoje. Para corrigir, registre uma movimentação com o motivo.');
        await tx.stockItem.update({ where: { id }, data: { quantity: dto.quantity } });
        if (difference !== 0) await tx.stockMovement.create({ data: { itemId: id, employeeId: employee.id, delta: difference, reason: `Contagem ${dto.day}: ${dto.notes.trim()}` } });
        return tx.stockDailyCount.create({ data: { requestId: dto.requestId, itemId: id, employeeId: employee.id, day, previousQuantity: item.quantity, countedQuantity: dto.quantity, difference, notes: dto.notes.trim() } });
      }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && ['P2002', 'P2034'].includes(error.code)) throw new ConflictException('A contagem ou o saldo mudou. Atualize e tente novamente.');
      throw error;
    }
  }
}
