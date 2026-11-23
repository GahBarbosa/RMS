import { Body, Controller, Get, Header, NotFoundException, Param, Patch } from '@nestjs/common';
import { IsBoolean } from 'class-validator';
import { Access } from '../identity/access.guard.js';
import { PrismaService } from '../service-sessions/prisma.service.js';

export class AvailabilityDto {
  @IsBoolean()
  active: boolean;
}

@Controller('checkout/availability')
@Access(['CASHIER'])
export class AvailabilityController {
  constructor(private readonly db: PrismaService) {}

  @Get()
  @Header('Cache-Control', 'no-store')
  async list() {
    const [products, ingredients] = await Promise.all([
      this.db.product.findMany({
        orderBy: { name: 'asc' },
        select: { id: true, name: true, active: true, ingredients: {
          select: { ingredient: { select: { id: true, name: true, active: true } } },
        } },
      }),
      this.db.ingredient.findMany({
        orderBy: { name: 'asc' },
        select: { id: true, name: true, active: true, products: { select: { productId: true } } },
      }),
    ]);
    return {
      products: products.map(({ ingredients: links, ...product }) => ({
        ...product,
        available: product.active && links.every(({ ingredient }) => ingredient.active),
        blockedBy: links.filter(({ ingredient }) => !ingredient.active).map(({ ingredient }) => ingredient.name),
      })),
      ingredients: ingredients.map(({ products: links, ...ingredient }) => ({
        ...ingredient, productCount: links.length,
      })),
    };
  }

  @Patch('products/:id')
  async product(@Param('id') id: string, @Body() dto: AvailabilityDto) {
    const result = await this.db.product.updateMany({ where: { id }, data: { active: dto.active } });
    if (!result.count) throw new NotFoundException('Produto não encontrado.');
    return { id, active: dto.active };
  }

  @Patch('ingredients/:id')
  async ingredient(@Param('id') id: string, @Body() dto: AvailabilityDto) {
    const result = await this.db.ingredient.updateMany({ where: { id }, data: { active: dto.active } });
    if (!result.count) throw new NotFoundException('Ingrediente não encontrado.');
    return { id, active: dto.active };
  }
}
