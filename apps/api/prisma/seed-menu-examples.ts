import { requirePostgresMode } from './env.ts';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient, type Station } from '../src/generated/prisma/client.ts';
requirePostgresMode();
const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }) });
const examples: { id: string; name: string; description: string; category: string; price: number; station: Station; ingredients: string[]; addons?: string[]; variants?: [string, number][]; point?: boolean; glass?: boolean }[] = [
 { id: 'demo-cheeseburger', name: 'Cheeseburger artesanal', description: 'Hambúrguer bovino, muçarela, alface, tomate e molho especial.', category: 'Hambúrgueres', price: 3200, station: 'KITCHEN', ingredients: ['Muçarela', 'Alface', 'Tomate', 'Molho especial'], addons: ['Muçarela', 'Ovo'], point: true },
 { id: 'demo-frango', name: 'Sanduíche de frango crocante', description: 'Frango empanado, alface, tomate e maionese da casa.', category: 'Hambúrgueres', price: 2900, station: 'KITCHEN', ingredients: ['Alface', 'Tomate', 'Maionese da casa'], addons: ['Muçarela', 'Ovo'] },
 { id: 'demo-mandioca', name: 'Mandioca frita', description: 'Mandioca crocante com maionese da casa.', category: 'Porções', price: 2200, station: 'KITCHEN', ingredients: ['Maionese da casa'], variants: [['Meia porção', 0], ['Porção inteira', 1400]] },
 { id: 'demo-laranja', name: 'Suco natural de laranja', description: 'Suco natural preparado na hora.', category: 'Bebidas', price: 1000, station: 'BAR', ingredients: ['Gelo'], variants: [['300 ml', 0], ['500 ml', 400]], glass: true },
 { id: 'demo-limonada', name: 'Limonada natural', description: 'Limão espremido na hora, água, açúcar e gelo.', category: 'Bebidas', price: 900, station: 'BAR', ingredients: ['Gelo', 'Açúcar'], variants: [['300 ml', 0], ['500 ml', 300]], glass: true },
 { id: 'demo-mousse', name: 'Mousse de maracujá', description: 'Mousse cremosa de maracujá com calda da fruta.', category: 'Sobremesas', price: 1400, station: 'KITCHEN', ingredients: ['Calda de maracujá'] },
];
const slug = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-');
try {
 const result = await db.$transaction(async (tx) => {
  const created: string[] = [], skipped: string[] = [];
  for (const p of examples) {
   const previous = await tx.product.findFirst({ where: { OR: [{ id: p.id }, { name: { equals: p.name, mode: 'insensitive' } }] } });
   if (previous) { skipped.push(previous.name); continue; }
   const category = await tx.category.findFirst({ where: { name: { equals: p.category, mode: 'insensitive' } } }) ?? await tx.category.create({ data: { id: `demo-${slug(p.category)}`, name: p.category } });
   const links: { ingredientId: string; standard: boolean; removable: boolean; addonInCents: number | null }[] = [];
   for (const name of new Set([...p.ingredients, ...(p.addons ?? [])])) {
    const ingredient = await tx.ingredient.findFirst({ where: { name: { equals: name, mode: 'insensitive' } } }) ?? await tx.ingredient.create({ data: { id: `demo-${slug(name)}`, name } });
    if (!ingredient.active) throw new Error(`Ingrediente inativo: ${name}. Nenhum cadastro será salvo.`);
    links.push({ ingredientId: ingredient.id, standard: p.ingredients.includes(name), removable: p.ingredients.includes(name), addonInCents: p.addons?.includes(name) ? (name === 'Ovo' ? 300 : 400) : null });
   }
   const containers: { id: string }[] = [];
   if (p.glass) {
    const glass = await tx.container.findFirst({ where: { name: { equals: 'Copo de suco', mode: 'insensitive' } } }) ?? await tx.container.create({ data: { id: 'demo-copo-suco', name: 'Copo de suco' } }); containers.push({ id: glass.id });
   }
   if (p.point) await tx.modifierGroup.upsert({ where: { id: 'demo-ponto-carne' }, update: {}, create: { id: 'demo-ponto-carne', name: 'Ponto da carne', minSelections: 1, maxSelections: 1, options: { create: ['Ao ponto', 'Bem passado', 'Mal passado'].map((name) => ({ id: `demo-${slug(name)}`, name, priceDeltaInCents: 0 })) } } });
   await tx.product.create({ data: { id: p.id, name: p.name, description: p.description, categoryId: category.id, priceInCents: p.price, station: p.station, active: true, image: '', ingredients: { create: links }, containers: { connect: containers }, modifierGroups: { connect: p.point ? [{ id: 'demo-ponto-carne' }] : [] }, variants: { create: (p.variants ?? []).map(([name, priceDeltaInCents]) => ({ id: `${p.id}-${slug(name)}`, name, priceDeltaInCents })) } } }); created.push(p.name);
  }
  return { created, skipped };
 }, { isolationLevel: 'Serializable' });
 console.log(JSON.stringify({ ...result, persisted: await db.product.findMany({ where: { id: { in: examples.map((p) => p.id) } }, select: { name: true, priceInCents: true, station: true, active: true, _count: { select: { variants: true, ingredients: true, containers: true, modifierGroups: true } } } }) }, null, 2));
} finally { await db.$disconnect(); }
