import { describe, expect, it } from 'vitest';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { ProductionBatchDto, validateProductionBatch } from './production-batch.js';
const id = '9a103d4d-afb5-4f51-b452-a0b45664b91e';
describe('Atualização atômica do pedido na estação', () => {
  it('aceita seleção parcial correspondente ao estado atual', () => {
    expect(() => validateProductionBatch([{ id, productionStatus: 'PREPARING' }, { id: 'other', productionStatus: 'READY' }], [{ id, expectedStatus: 'PREPARING', status: 'READY' }, { id: 'other', expectedStatus: 'READY', status: 'PREPARING' }])).not.toThrow();
  });
  it('rejeita item ausente, cancelado, de outra estação ou estado desatualizado', () => {
    const requested = [{ id, expectedStatus: 'PENDING', status: 'PREPARING' }] as const;
    for (const current of [[], [{ id, productionStatus: 'READY' }], [{ id: 'other', productionStatus: 'PENDING' }], [{ id, productionStatus: 'PENDING' }, { id: 'new', productionStatus: 'PENDING' }]]) {
      expect(() => validateProductionBatch(current, [...requested])).toThrow('pedido mudou');
    }
  });
  it('rejeita duplicação de IDs', () => {
    const entry = { id, expectedStatus: 'PENDING', status: 'PREPARING' } as const;
    expect(() => validateProductionBatch([{ id, productionStatus: 'PENDING' }], [entry, entry])).toThrow();
  });
  it('valida estados, IDs e coleção aninhada', async () => {
    const item = { id, expectedStatus: 'PENDING', status: 'PREPARING' };
    expect(await validate(plainToInstance(ProductionBatchDto, { items: [item] }))).toHaveLength(0);
    for (const payload of [{ items: [] }, { items: [{ ...item, id: 'x' }] }, { items: [{ ...item, status: 'DELIVERED' }] }, { items: [{ ...item, expectedStatus: 'unknown' }] }]) expect(await validate(plainToInstance(ProductionBatchDto, payload))).not.toHaveLength(0);
  });
});
