import { describe, expect, it } from 'vitest';
import { effectiveTableStatus, paymentCleaningMs, transferCleaningMs, tableCleaningData } from './table-state.js';
describe('Ciclo de ocupação e limpeza de mesa', () => {
  it('reserva cinco minutos para encerramento e prazo menor para transferência', () => {
    expect(paymentCleaningMs).toBe(300000); expect(transferCleaningMs).toBe(120000);
    expect(transferCleaningMs).toBeLessThan(paymentCleaningMs);
  });
  it('libera automaticamente no instante do prazo, sem tarefa agendada', () => {
    const table = tableCleaningData(paymentCleaningMs, 1000);
    expect(effectiveTableStatus(table, false, 300999)).toBe('CLEANING');
    expect(effectiveTableStatus(table, false, 301000)).toBe('FREE');
    expect(effectiveTableStatus(table, false, 400000)).toBe('FREE');
  });
  it('não libera com atendimento ativo ou ocupação manual sem prazo', () => {
    expect(effectiveTableStatus({ occupancy: 'CLEANING', availableAt: new Date(1) }, true, 1000)).toBe('OCCUPIED');
    expect(effectiveTableStatus({ occupancy: 'OCCUPIED', availableAt: null }, false, 10000000)).toBe('OCCUPIED');
    expect(effectiveTableStatus({ occupancy: 'FREE' }, true)).toBe('OCCUPIED');
  });
});
