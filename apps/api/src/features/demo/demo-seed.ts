import { products, tables } from './generated-catalog-data.js';
import type { Prisma } from '../../generated/prisma/client.js';
import { demoEmployees } from './demo-config.js';
const slug = (name: string) => name.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-');
export async function seedDemo(tx: Prisma.TransactionClient) {
  for (const employee of demoEmployees) await tx.employee.create({ data: { ...employee, roles: [...employee.roles], passwordHash: 'DEMO_NO_PASSWORD_LOGIN' } });
  for (const { id, name, sector } of tables) await tx.restaurantTable.create({ data: { id, name, sector } });
  for (const p of products) {
    const extras = p.modifierGroups.find((g) => g.id === 'extras')?.options ?? [];
    const glass = p.modifierGroups.find((g) => g.id === 'glass')?.options ?? [];
    await tx.product.create({ data: { id: p.id, name: p.name, description: p.description, image: p.image, priceInCents: Math.round(p.price * 100), station: ['beer-01', 'soda-01'].includes(p.id) ? 'BAR' : 'KITCHEN', category: { connectOrCreate: { where: { id: slug(p.category) }, create: { id: slug(p.category), name: p.category } } },
      variants: { create: p.id === 'beer-01' ? [{ id: 'beer-1l', name: '1 litro', priceDeltaInCents: 900 }] : [] },
      containers: { connectOrCreate: glass.map((g) => ({ where: { id: g.id }, create: { id: g.id, name: g.name } })) },
      ingredients: { create: [...p.removableIngredients.map((name) => ({ id: slug(name), name, standard: true, addonInCents: null })), ...extras.map((i) => ({ id: i.id, name: i.name, standard: false, addonInCents: Math.round(i.priceDelta * 100) }))].map((i) => ({ standard: i.standard, removable: i.standard, addonInCents: i.addonInCents, ingredient: { connectOrCreate: { where: { id: i.id }, create: { id: i.id, name: i.name } } } })) },
      modifierGroups: { connectOrCreate: p.modifierGroups.filter((g) => !['extras', 'glass'].includes(g.id)).map((g) => ({ where: { id: g.id }, create: { id: g.id, name: g.name, minSelections: g.minSelections, maxSelections: g.maxSelections, options: { create: g.options.map((o) => ({ id: o.id, name: o.name, priceDeltaInCents: Math.round(o.priceDelta * 100) })) } } })) },
    } });
  }
  const customers = [
    { id: 'd1000000-0000-4000-8000-000000000001', name: 'Cliente Demonstração A', phone: '11900000001' },
    { id: 'd1000000-0000-4000-8000-000000000002', name: 'Cliente Demonstração B', phone: '11900000002' },
    { id: 'd1000000-0000-4000-8000-000000000003', name: 'Cliente Demonstração C', phone: '11900000003' },
  ];
  for (let i = 0; i < customers.length; i++) {
    const customer = await tx.customer.create({ data: customers[i] });
    await tx.registeredTab.create({ data: { number: String(101 + i), customerId: customer.id, customerName: customer.name, customerPhone: customer.phone } });
  }
  const drawer = await tx.cashDrawer.create({ data: { name: 'Gaveta demonstração 1', requestId: 'd2000000-0000-4000-8000-000000000001', balanceInCents: 10000 } });
  await tx.cashDrawer.create({ data: { name: 'Gaveta demonstração 2', requestId: 'd2000000-0000-4000-8000-000000000002', balanceInCents: 0 } });
  await tx.cashShift.create({ data: { requestId: 'd3000000-0000-4000-8000-000000000001', employeeId: demoEmployees[1].id, employeeName: demoEmployees[1].name, drawerId: drawer.id, drawerName: drawer.name, openingInCents: 10000 } });
  for (const [index, name] of ['Carne bovina (g)', 'Batata (g)', 'Refrigerante (un)'].entries()) await tx.stockItem.create({ data: { name, unit: index < 2 ? 'g' : 'un', quantity: index < 2 ? 5000 : 24, minimum: index < 2 ? 1000 : 6 } });
  const table = tables[0];
  const session = await tx.serviceSession.create({ data: { requestId: 'd4000000-0000-4000-8000-000000000001', requestHash: 'demo-fixture', tableId: table.id, tableName: table.name } });
  const tabs = [];
  for (let i = 0; i < 2; i++) tabs.push(await tx.tab.create({ data: { sessionId: session.id, number: String(101 + i), customerName: customers[i].name, customerPhone: customers[i].phone } }));
  const order = await tx.order.create({ data: { requestId: 'd5000000-0000-4000-8000-000000000001', requestHash: 'demo-fixture', sessionId: session.id, createdById: demoEmployees[3].id, createdByName: demoEmployees[3].name } });
  await tx.orderItem.create({ data: { orderId: order.id, requestedById: tabs[0].id, productId: 'burger-01', productName: 'Hambúrguer da casa', quantity: 1, unitPriceInCents: 3500, station: 'KITCHEN', modifiers: { create: { groupId: 'meat-point', optionId: 'medium', groupName: 'Ponto da carne', optionName: 'Ao ponto', priceDeltaInCents: 0 } }, participants: { create: { tabId: tabs[0].id, amountInCents: 3500 } } } });
  await tx.orderItem.create({ data: { orderId: order.id, requestedById: tabs[1].id, productId: 'beer-01', productName: 'Cerveja', quantity: 2, unitPriceInCents: 1800, station: 'BAR', participants: { create: { tabId: tabs[1].id, amountInCents: 3600 } } } });
  const closedAt = new Date(Date.now() - 20 * 60000), openedAt = new Date(Date.now() - 90 * 60000);
  for (const [number, customer, onCredit, price, productName] of [
    ['104', customers[0], false, 1600, 'Brownie'],
    ['105', customers[2], true, 3500, 'Hambúrguer da casa'],
  ] as const) {
    await tx.registeredTab.create({ data: { number, customerId: customer.id, customerName: customer.name, customerPhone: customer.phone, openedAt, closedAt } });
    const closing = await tx.tabPayment.create({ data: { number, customerId: customer.id, customerName: customer.name, customerPhone: customer.phone, openedAt, paidAt: closedAt, employeeId: demoEmployees[1].id, amountInCents: price, method: 'PIX', tableName: table.name, itemsSnapshot: [{ id: `demo-history-${number}`, productName, quantity: 1, amountInCents: price, waiterName: demoEmployees[3].name, orderedAt: openedAt.toISOString(), participants: [number] }] } });
    if (onCredit) await tx.customerDebt.create({ data: { requestId: 'd6000000-0000-4000-8000-000000000001', customerId: customer.id, closingId: closing.id, employeeId: demoEmployees[1].id, amountInCents: price } });
    else await tx.paymentReceipt.create({ data: { requestId: 'd7000000-0000-4000-8000-000000000001', number, openedAt, employeeId: demoEmployees[1].id, amountInCents: price, remainingInCents: 0, closed: true, method: 'PIX', createdAt: closedAt } });
  }
  const startsAt = new Date(Date.now() + 24 * 3600000);
  await tx.scheduleEntry.create({ data: { kind: 'APPOINTMENT', status: 'PLANNED', title: 'Reunião de equipe · demonstração', startsAt, endsAt: new Date(startsAt.getTime() + 3600000), createdById: demoEmployees[0].id, updatedById: demoEmployees[0].id, notes: 'Compromisso operacional fictício.' } });

}
