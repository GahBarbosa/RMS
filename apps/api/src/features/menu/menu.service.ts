import { BadRequestException, ConflictException, Injectable } from '@nestjs/common';
import { Prisma } from '../../generated/prisma/client.js';
import { PrismaService } from '../service-sessions/prisma.service.js';
import { catalogRelations } from '../service-sessions/pricing.js';
import type { MenuModifierGroupDto, MenuProductDto, NamedMenuDto } from './menu.dto.js';
export function validateMenuProduct(dto: MenuProductDto) {
  for (const ids of [dto.variants.map((v) => v.id), dto.ingredients.map((v) => v.ingredientId)]) {
    if (new Set(ids).size !== ids.length) throw new BadRequestException('Há configurações duplicadas no produto.');
  }
  for (const ingredient of dto.ingredients) {
    if (ingredient.removable && !ingredient.standard) throw new BadRequestException('Somente ingredientes da composição podem ser removíveis.');
    if (!ingredient.standard && ingredient.addonInCents == null) throw new BadRequestException('Defina composição padrão ou preço de adicional para o ingrediente.');
  }
}
export function validateMenuGroup(dto: MenuModifierGroupDto) {
  if (!dto.options.length || dto.minSelections > dto.maxSelections || dto.maxSelections > dto.options.length) throw new BadRequestException('Revise o mínimo, máximo e quantidade de opções do grupo.');
  if (new Set(dto.options.map((o) => o.id)).size !== dto.options.length) throw new BadRequestException('Opções duplicadas.');
}
@Injectable()
export class MenuService {
  constructor(private readonly db: PrismaService) {}
  private async transaction<T>(work: (tx: Prisma.TransactionClient) => Promise<T>) {
    try { return await this.db.$transaction(work, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable }); }
    catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && ['P2002', 'P2003', 'P2034', 'P2025'].includes(error.code)) throw new ConflictException('O cadastro mudou ou possui vínculos inválidos. Atualize o cardápio.');
      throw error;
    }
  }
  list() {
    return this.transaction(async (tx) => ({
      products: await tx.product.findMany({ include: catalogRelations, orderBy: { name: 'asc' } }),
      categories: await tx.category.findMany({ orderBy: { name: 'asc' } }),
      ingredients: await tx.ingredient.findMany({ orderBy: { name: 'asc' } }),
      containers: await tx.container.findMany({ orderBy: { name: 'asc' } }),
      modifierGroups: await tx.modifierGroup.findMany({ include: { options: true }, orderBy: { name: 'asc' } }),
    }));
  }
  saveNamed(kind: string, id: string, dto: NamedMenuDto) {
    return this.transaction(async (tx) => {
      const data = { name: dto.name.trim() };
      switch (kind) {
        case 'categories': return tx.category.upsert({ where: { id }, create: { id, ...data }, update: data });
        case 'ingredients': return tx.ingredient.upsert({ where: { id }, create: { id, ...data }, update: data });
        case 'containers': return tx.container.upsert({ where: { id }, create: { id, ...data }, update: data });
        default: throw new BadRequestException('Cadastro de cardápio inválido.');
      }
    });
  }
  saveGroup(id: string, dto: MenuModifierGroupDto) {
    validateMenuGroup(dto);
    return this.transaction(async (tx) => {
      const removed = { groupId: id, id: { notIn: dto.options.map((o) => o.id) } };
      if (await tx.modifierOption.count({ where: { ...removed, items: { some: {} } } })) throw new ConflictException('Uma opção removida já foi vendida. Preserve-a ou crie outro grupo.');
      const data = { name: dto.name.trim(), minSelections: dto.minSelections, maxSelections: dto.maxSelections };
      await tx.modifierGroup.upsert({ where: { id }, create: { id, ...data }, update: data });
      await tx.modifierOption.deleteMany({ where: removed });
      for (const option of dto.options) {
        const data = { name: option.name.trim(), priceDeltaInCents: option.priceDeltaInCents };
        await tx.modifierOption.upsert({ where: { groupId_id: { groupId: id, id: option.id } }, create: { groupId: id, id: option.id, ...data }, update: data });
      }
      return { id };
    });
  }
  saveProduct(id: string, dto: MenuProductDto) {
    validateMenuProduct(dto);
    return this.transaction(async (tx) => {
      const refs = [await tx.category.count({ where: { id: dto.categoryId } }), await tx.container.count({ where: { id: { in: dto.containerIds } } }), await tx.ingredient.count({ where: { id: { in: dto.ingredients.map((i) => i.ingredientId) } } }), await tx.modifierGroup.count({ where: { id: { in: dto.modifierGroupIds } } })];
      if (refs[0] !== 1 || refs[1] !== dto.containerIds.length || refs[2] !== dto.ingredients.length || refs[3] !== dto.modifierGroupIds.length) throw new BadRequestException('Categoria ou personalizações não encontradas. Atualize os cadastros.');
      const removed = { productId: id, id: { notIn: dto.variants.map((v) => v.id) } };
      if (await tx.variant.count({ where: { ...removed, items: { some: {} } } })) throw new ConflictException('Uma variação removida já foi vendida. Preserve-a no cadastro.');
      if (await tx.variant.count({ where: { id: { in: dto.variants.map((v) => v.id) }, productId: { not: id } } })) throw new BadRequestException('Variação pertence a outro produto.');
      const data = { name: dto.name.trim(), description: dto.description.trim(), image: dto.image, priceInCents: dto.priceInCents, categoryId: dto.categoryId, station: dto.station, active: dto.active, containers: { set: dto.containerIds.map((id) => ({ id })) }, modifierGroups: { set: dto.modifierGroupIds.map((id) => ({ id })) } };
      await tx.product.upsert({ where: { id }, create: { id, ...data, containers: { connect: dto.containerIds.map((id) => ({ id })) }, modifierGroups: { connect: dto.modifierGroupIds.map((id) => ({ id })) } }, update: data });
      await tx.variant.deleteMany({ where: removed });
      for (const variant of dto.variants) {
        const data = { name: variant.name.trim(), priceDeltaInCents: variant.priceDeltaInCents };
        await tx.variant.upsert({ where: { id: variant.id }, create: { id: variant.id, productId: id, ...data }, update: data });
      }
      await tx.productIngredient.deleteMany({ where: { productId: id } });
      if (dto.ingredients.length) await tx.productIngredient.createMany({ data: dto.ingredients.map((i) => ({ ingredientId: i.ingredientId, standard: i.standard, removable: i.removable, productId: id, addonInCents: i.addonInCents ?? null })) });
      return tx.product.findUniqueOrThrow({ where: { id }, include: catalogRelations });
    });
  }
}
