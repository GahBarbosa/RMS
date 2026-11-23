import { ConflictException } from '@nestjs/common';
import { Type } from 'class-transformer';
import { ArrayMaxSize, ArrayNotEmpty, IsArray, IsIn, IsUUID, ValidateNested } from 'class-validator';
export class ProductionBatchItemDto {
  @IsUUID() id: string;
  @IsIn(['PENDING', 'PREPARING', 'READY']) expectedStatus: 'PENDING' | 'PREPARING' | 'READY';
  @IsIn(['PREPARING', 'READY']) status: 'PREPARING' | 'READY';
}
export class ProductionBatchDto {
  @IsArray() @ArrayNotEmpty() @ArrayMaxSize(500) @ValidateNested({ each: true }) @Type(() => ProductionBatchItemDto)
  items: ProductionBatchItemDto[];
}
export function validateProductionBatch(current: { id: string; productionStatus: string }[], requested: ProductionBatchItemDto[]) {
  const byId = new Map(requested.map((item) => [item.id, item]));
  if (!current.length || byId.size !== requested.length || current.length !== requested.length || current.some((item) => byId.get(item.id)?.expectedStatus !== item.productionStatus)) {
    throw new ConflictException('O pedido mudou. Atualize o painel e confira os itens antes de tentar novamente.');
  }
}
