import { requirePostgresMode } from './env.ts';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../src/generated/prisma/client.ts';
import { products, tables } from './demo-data.ts';

requirePostgresMode();
const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }),
});

function slug(name: string) {
  return name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-');
}

try {
  await prisma.$transaction(async (tx) => {
    await tx.registeredTab.createMany({
      data: ['101', '102', '103'].map((number) => ({ number })),
      skipDuplicates: true,
    });
    for (const { id, name, sector } of tables) {
      await tx.restaurantTable.upsert({
        where: { id },
        create: { id, name, sector },
        update: {},
      });
    }
    for (const {
      id,
      name,
      description,
      image,
      category,
      price,
      removableIngredients,
      modifierGroups,
    } of products) {
      if (await tx.product.findUnique({ where: { id }, select: { id: true } }))
        continue;
      const group = { id: slug(category), name: category };
      const extras =
        modifierGroups.find(({ id }) => id === 'extras')?.options ?? [];
      const glass =
        modifierGroups.find(({ id }) => id === 'glass')?.options ?? [];
      await tx.product.create({
        data: {
          id,
          name,
          description,
          image,
          priceInCents: Math.round(price * 100),
          station: ['beer-01', 'soda-01'].includes(id) ? 'BAR' : 'KITCHEN',
          category: {
            connectOrCreate: { where: { id: group.id }, create: group },
          },
          variants: {
            create:
              id === 'beer-01'
                ? [{ id: 'beer-1l', name: '1 litro', priceDeltaInCents: 900 }]
                : [],
          },
          containers: {
            connectOrCreate: glass.map(({ id, name }) => ({
              where: { id },
              create: { id, name },
            })),
          },
          ingredients: {
            create: [
              ...removableIngredients.map((name) => ({
                id: slug(name),
                name,
                standard: true,
                addonInCents: null,
              })),
              ...extras.map(({ id, name, priceDelta }) => ({
                id,
                name,
                standard: false,
                addonInCents: Math.round(priceDelta * 100),
              })),
            ].map(({ id, name, standard, addonInCents }) => ({
              standard,
              removable: standard,
              addonInCents,
              ingredient: {
                connectOrCreate: { where: { id }, create: { id, name } },
              },
            })),
          },
          modifierGroups: {
            connectOrCreate: modifierGroups
              .filter(({ id }) => id !== 'extras' && id !== 'glass')
              .map(({ id, name, minSelections, maxSelections, options }) => ({
                where: { id },
                create: {
                  id,
                  name,
                  minSelections,
                  maxSelections,
                  options: {
                    create: options.map(({ id, name, priceDelta }) => ({
                      id,
                      name,
                      priceDeltaInCents: Math.round(priceDelta * 100),
                    })),
                  },
                },
              })),
          },
        },
      });
    }
  });
} finally {
  await prisma.$disconnect();
}
