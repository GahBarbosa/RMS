import { describe, expect, it, vi } from 'vitest';
import { ConfigService } from '@nestjs/config';
import { createDemoToken, demoEmployees, demoTokenEmployee, isDemoEnabled } from './demo-config.js';
import { sqliteArgs } from './demo-database.js';
import { IdentityService } from '../identity/identity.service.js';
import { PrismaService } from '../service-sessions/prisma.service.js';
describe('Isolamento da demonstração', () => {
  it('exige flag explícita, sem inferir por produção ou indisponibilidade do banco', () => {
    expect(isDemoEnabled('true')).toBe(true);
    for (const value of ['production', 'false', '', true, 'TRUE', null]) expect(isDemoEnabled(value)).toBe(false);
    const db = new PrismaService(new ConfigService({ RMS_DEMO_MODE: 'false', DATABASE_URL: 'postgresql://unused:unused@localhost/unused' }));
    expect(db.demoMode).toBe(false);
  });
  it('não expõe contas nem permite seleção sem senha no modo normal', async () => {
    const findUnique = vi.fn();
    const service = new IdentityService({ demoMode: false, employee: { findUnique } } as unknown as PrismaService);
    expect(service.demoStatus()).toEqual({ enabled: false });
    await expect(service.demoLogin(demoEmployees[0].id)).rejects.toThrow('desabilitado'); expect(findUnique).not.toHaveBeenCalled();
  });
  it('tokens aceitam apenas perfis fictícios, expiram e rejeitam adulteração', () => {
    const now = Date.now(), token = createDemoToken(demoEmployees[3].id, now).token;
    expect(token).toMatch(/^[a-f0-9]{64}$/);
    expect(demoTokenEmployee(token, now)?.roles).toEqual(['WAITER']);
    expect(demoTokenEmployee(token, now + 9 * 3600000)).toBeUndefined();
    expect(demoTokenEmployee(token.slice(0, -1) + (token.endsWith('a') ? 'b' : 'a'), now)).toBeUndefined();
    expect(() => createDemoToken('random-real-user')).toThrow();
  });
  it('mantém datas e traduz apenas os filtros PostgreSQL para SQLite', () => {
    const date = new Date();
    expect(sqliteArgs({ OR: [{ name: { contains: 'Cliente', mode: 'insensitive' } }], closedAt: { gt: date } })).toEqual({ OR: [{ name: { contains: 'Cliente' } }], closedAt: { gt: date } });
  });
  it('não aceita token de demonstração como sessão real', async () => {
    const findUnique = vi.fn().mockResolvedValue(null);
    const service = new IdentityService({ demoMode: false, employeeSession: { findUnique } } as unknown as PrismaService);
    await expect(service.employee(createDemoToken(demoEmployees[0].id).token)).rejects.toThrow('Faça login'); expect(findUnique).toHaveBeenCalled();
  });
});
