import { describe, expect, it } from 'vitest';
import { selectSpaces, assertSpaceAvailability, type SpaceBooking } from './schedule-spaces.js';
const tables = [{ id: '1', sector: 'Salão' }, { id: '2', sector: 'Salão' }, { id: '3', sector: 'Deck' }];
const booking = (values: Partial<SpaceBooking> = {}): SpaceBooking => ({ kind: 'RESERVATION', tableIds: ['1'], tableCount: 1, startsAt: new Date('2026-11-20T18:00Z'), endsAt: new Date('2026-11-20T20:00Z'), ...values });
describe('Reserva de espaços', () => {
  it('exige quantidade correspondente e mesas ou um ambiente', () => {
    expect(selectSpaces({ kind: 'RESERVATION', tableIds: ['1', '2'], tableCount: 2 }, tables).tableCount).toBe(2);
    expect(selectSpaces({ kind: 'RESERVATION', sectors: ['Salão'], tableCount: 2 }, tables).tableCount).toBe(2);
    expect(() => selectSpaces({ kind: 'RESERVATION', tableIds: ['1'], tableCount: 2 }, tables)).toThrow();
    expect(() => selectSpaces({ kind: 'RESERVATION', sectors: ['Salão', 'Deck'], tableCount: 2 }, tables)).toThrow();
    expect(() => selectSpaces({ kind: 'RESERVATION', tableIds: ['missing'], tableCount: 1 }, tables)).toThrow();
  });
  it('eventos exigem setores existentes e agendamentos não reservam espaço', () => {
    expect(selectSpaces({ kind: 'EVENT', sectors: ['Salão', 'Deck'] }, tables).sectors).toHaveLength(2);
    expect(() => selectSpaces({ kind: 'EVENT' }, tables)).toThrow();
    expect(() => selectSpaces({ kind: 'EVENT', sectors: ['missing'] }, tables)).toThrow();
    expect(() => selectSpaces({ kind: 'APPOINTMENT', tableIds: ['1'] }, tables)).toThrow();
    expect(selectSpaces({ kind: 'APPOINTMENT' }, tables).tableCount).toBeNull();
  });
  it('bloqueia duplicação de mesa, capacidade excedida e setores de eventos', () => {
    expect(() => assertSpaceAvailability(booking(), [booking()], tables)).toThrow('já está reservada');
    expect(() => assertSpaceAvailability(booking(), [booking({ tableIds: [], sectors: ['Salão'], tableCount: 2 })], tables)).toThrow('Não há mesas');
    expect(() => assertSpaceAvailability(booking(), [booking({ kind: 'EVENT', tableIds: [], sectors: ['Salão'] })], tables)).toThrow();
    expect(() => assertSpaceAvailability(booking({ kind: 'EVENT', tableIds: [], sectors: ['Salão'] }), [booking()], tables)).toThrow();
    expect(() => assertSpaceAvailability(booking(), [booking({ tableIds: ['3'] })], tables)).not.toThrow();
  });
  it('soma somente reservas simultâneas e permite horários adjacentes', () => {
    const request = booking({ tableIds: [], sectors: ['Salão'] });
    const first = booking({ endsAt: new Date('2026-11-20T19:00Z') });
    const second = booking({ startsAt: new Date('2026-11-20T19:00Z') });
    expect(() => assertSpaceAvailability(request, [first, second], tables)).not.toThrow();
    expect(() => assertSpaceAvailability(booking(), [booking({ startsAt: new Date('2026-11-20T20:00Z'), endsAt: new Date('2026-11-20T21:00Z') })], tables)).not.toThrow();
  });
});
