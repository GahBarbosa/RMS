import type { Prisma } from '../../src/generated/prisma/client.js';
import type { catalogRelations } from '../../src/features/service-sessions/pricing.js';
import type { CreateOrderItemDto } from '../../src/features/service-sessions/dto/create-service-session.dto.js';
type Product = Prisma.ProductGetPayload<{ include: typeof catalogRelations }>;
export function product(overrides: Partial<Product> = {}): Product {
  return { id: 'burger', name: 'Hambúrguer', active: true, station: 'KITCHEN', description: null, image: '', priceInCents: 1001, categoryId: 'food', category: { id: 'food', name: 'Comida' }, variants: [], containers: [], ingredients: [], modifierGroups: [], ...overrides };
}
export function item(overrides: Partial<CreateOrderItemDto> = {}): CreateOrderItemDto {
  return { productId: 'burger', quantity: 1, requestedBy: '1', participants: ['1'], ingredients: [], modifiers: [], ...overrides };
}
