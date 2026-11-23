import { test } from 'node:test';
import assert from 'node:assert/strict';
import { groupProduction } from './production-rules.ts';
test('agrupa comandas no mesmo lote e separa novo envio da mesma mesa', () => {
  const items = [
    { id: '1', orderId: 'batch-a', table: '1', tab: '1', createdAt: '2026-11-19T10:00:00Z' },
    { id: '2', orderId: 'batch-a', table: '1', tab: '2', createdAt: '2026-11-19T10:00:00Z' },
    { id: '3', orderId: 'batch-b', table: '1', tab: '1', createdAt: '2026-11-19T11:00:00Z' },
  ];
  const groups = groupProduction(items.toReversed());
  assert.equal(groups.length, 2);
  assert.equal(groups[0].id, 'batch-a');
  assert.equal(groups[0].items.length, 2);
  assert.equal(groups[1].items.length, 1);
});
test('na ausência de identidade não agrupa itens por mesa', () => {
  assert.equal(groupProduction([{ id: '1', orderId: '', table: '1', createdAt: '' }, { id: '2', orderId: '', table: '1', createdAt: '' }]).length, 2);
});

test('estado agregado distingue fila, preparo parcial e conclusão', async () => {
  const { productionState } = await import('./production-rules.ts');
  assert.equal(productionState([{ status: 'PENDING' }, { status: 'PENDING' }]), 'PENDING');
  assert.equal(productionState([{ status: 'PREPARING' }, { status: 'READY' }]), 'PREPARING');
  assert.equal(productionState([{ status: 'PENDING' }, { status: 'READY' }]), 'PREPARING');
  assert.equal(productionState([{ status: 'READY' }, { status: 'READY' }]), 'READY');
});
test('primeiro toque inicia, segundo conclui e seleção permite desfazer parte', async () => {
  const { productionSelection } = await import('./production-rules.ts');
  const base = { orderId: 'order', station: 'KITCHEN' as const, name: 'Produto', table: '1', tab: '1', quantity: 3, createdAt: '', variant: null, container: null, notes: null, ingredients: [], modifiers: [] };
  const pending = [{ ...base, id: 'a', status: 'PENDING' as const }, { ...base, id: 'b', status: 'PENDING' as const }];
  assert.deepEqual(productionSelection(pending).items.map((item) => item.status), ['PREPARING', 'PREPARING']);
  const preparing = pending.map((item) => ({ ...item, status: 'PREPARING' as const }));
  assert.deepEqual(productionSelection(preparing).items.map((item) => item.status), ['READY', 'READY']);
  const ready = pending.map((item) => ({ ...item, status: 'READY' as const }));
  assert.deepEqual(productionSelection(ready, ['a']).items.map((item) => item.status), ['READY', 'PREPARING']);
  assert.deepEqual(productionSelection(ready, []).items.map((item) => item.status), ['PREPARING', 'PREPARING']);
  assert.equal(productionSelection(ready, ['a']).items[1].expectedStatus, 'READY');
  assert.equal(ready[1].quantity, 3);
});

test('cancelados não alteram estado nem seleção dos itens em produção', async () => {
  const { productionState, productionSelection } = await import('./production-rules.ts');
  const base = { id: 'a', orderId: 'batch', station: 'KITCHEN' as const, name: 'Produto', table: '1', tab: '1', quantity: 1, createdAt: '', variant: null, container: null, notes: null, ingredients: [], modifiers: [] };
  const canceled = { ...base, status: 'PENDING' as const, canceledAt: '2026-11-20T10:00:00Z' };
  const ready = { ...base, id: 'b', status: 'READY' as const };
  assert.equal(productionState([canceled]), 'CANCELED');
  assert.equal(productionState([canceled, ready]), 'READY');
  assert.deepEqual(productionSelection([canceled, ready], []).items, [{ id: 'b', expectedStatus: 'READY', status: 'PREPARING' }]);
});
test('avisos distinguem pedido novo e cancelamento sem tocar na carga inicial ou repetir', async () => {
  const { productionAlerts } = await import('./production-rules.ts');
  const base = { id: 'a', orderId: 'batch', station: 'KITCHEN' as const, status: 'PENDING' as const, name: 'Produto', table: '1', tab: '1', quantity: 1, createdAt: '', variant: null, container: null, notes: null, ingredients: [], modifiers: [] };
  assert.deepEqual(productionAlerts(null, [base]), { newOrder: false, cancellation: false });
  assert.deepEqual(productionAlerts([], [base]), { newOrder: true, cancellation: false });
  assert.deepEqual(productionAlerts([base], [base]), { newOrder: false, cancellation: false });
  assert.deepEqual(productionAlerts([base], [{ ...base, status: 'READY' }]), { newOrder: false, cancellation: false });
  const canceled = { ...base, canceledAt: '2026-11-20T10:00:00Z' };
  assert.deepEqual(productionAlerts([base], [canceled]), { newOrder: false, cancellation: true });
  assert.deepEqual(productionAlerts([canceled], [canceled]), { newOrder: false, cancellation: false });
  assert.deepEqual(productionAlerts([base], [canceled, { ...base, id: 'b', orderId: 'next-batch' }]), { newOrder: true, cancellation: true });
});
