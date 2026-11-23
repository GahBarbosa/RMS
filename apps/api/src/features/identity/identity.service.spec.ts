import { beforeAll, describe, expect, it, vi } from 'vitest';
import { createHash } from 'node:crypto';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { IdentityService } from './identity.service.js';
import { CreateEmployeeDto, LoginDto } from './identity.dto.js';
import { hashPassword, verifyPassword } from './passwords.js';
import { Prisma } from '../../generated/prisma/client.js';
import type { PrismaService } from '../service-sessions/prisma.service.js';
let passwordHash: string;
beforeAll(async () => { passwordHash = await hashPassword('a'); });
function setup() {
  const employee = { id: 'employee', name: 'Maria', username: 'maria', roles: ['WAITER'] };
  const db = {
    employee: { findUnique: vi.fn().mockResolvedValue({ ...employee, passwordHash }), findMany: vi.fn().mockResolvedValue([employee]), create: vi.fn().mockResolvedValue(employee) },
    employeeSession: { findUnique: vi.fn().mockResolvedValue({ employee }), deleteMany: vi.fn().mockResolvedValue({ count: 1 }), create: vi.fn().mockResolvedValue({}) },
    $transaction: vi.fn(async (operations: Promise<unknown>[]) => Promise.all(operations)),
  };
  return { service: new IdentityService(db as unknown as PrismaService), db, employee };
}
describe('Autenticação e equipe', () => {
  it('login normaliza usuário e grava somente hash do token com validade de oito horas', async () => {
    const { service, db } = setup();
    const start = Date.now();
    const result = await service.login({ username: 'MARIA', password: 'a' });
    expect(db.employee.findUnique).toHaveBeenCalledWith({ where: { username: 'maria' } });
    expect(result.token).toMatch(/^[a-f0-9]{64}$/);
    const stored = db.employeeSession.create.mock.calls[0]?.[0] as unknown as { data: { tokenHash: string; employeeId: string } };
    expect(stored.data.tokenHash).toBe(createHash('sha256').update(result.token).digest('hex'));
    expect(stored.data.tokenHash).not.toBe(result.token);
    expect(stored.data.employeeId).toBe('employee');
    expect(result.expiresAt.getTime()).toBeGreaterThanOrEqual(start + 8 * 3600000);
    expect(result.expiresAt.getTime()).toBeLessThanOrEqual(Date.now() + 8 * 3600000);
    expect(db.employeeSession.deleteMany).toHaveBeenCalledWith({ where: { employeeId: 'employee', expiresAt: { lte: expect.any(Date) } } });
  });
  it.each(['senha errada', 'usuário inexistente'])('não cria sessão para %s', async (failure) => {
    const { service, db } = setup();
    if (failure === 'usuário inexistente') db.employee.findUnique.mockResolvedValueOnce(null);
    await expect(service.login({ username: 'maria', password: 'errada' })).rejects.toThrow('Login ou senha inválidos');
    expect(db.$transaction).not.toHaveBeenCalled();
    expect(db.employeeSession.create).not.toHaveBeenCalled();
  });
  it('consulta sessão válida sem retornar senha e filtra expiração', async () => {
    const { service, db, employee } = setup();
    expect(await service.employee('token')).toEqual(employee);
    expect(db.employeeSession.findUnique).toHaveBeenCalledWith({ where: { tokenHash: createHash('sha256').update('token').digest('hex'), expiresAt: { gt: expect.any(Date) } }, select: { employee: { select: { id: true, name: true, username: true, roles: true } } } });
  });
  it('recusa ausência de token e sessão inexistente ou expirada', async () => {
    const { service, db } = setup();
    await expect(service.employee()).rejects.toThrow('Faça login');
    expect(db.employeeSession.findUnique).not.toHaveBeenCalled();
    db.employeeSession.findUnique.mockResolvedValueOnce(null);
    await expect(service.employee('expirado')).rejects.toThrow('Faça login');
  });
  it('logout revoga o hash do token e aceita ausência de sessão', async () => {
    const { service, db } = setup();
    await service.logout();
    expect(db.employeeSession.deleteMany).not.toHaveBeenCalled();
    await service.logout('token');
    expect(db.employeeSession.deleteMany).toHaveBeenCalledWith({ where: { tokenHash: createHash('sha256').update('token').digest('hex') } });
  });
  it('cadastro normaliza dados, protege a senha e retorna só os dados públicos', async () => {
    const { service, db, employee } = setup();
    expect(await service.createEmployee({ name: ' Maria ', username: 'MARIA', password: 'a', roles: ['WAITER'] })).toEqual(employee);
    const args = db.employee.create.mock.calls[0]?.[0] as unknown as { data: { name: string; username: string; passwordHash: string }; select: object };
    expect(args.data).toMatchObject({ name: 'Maria', username: 'maria' });
    expect(await verifyPassword('a', args.data.passwordHash)).toBe(true);
    expect(args.select).not.toHaveProperty('passwordHash');
  });
  it('traduz login duplicado sem ocultar falhas inesperadas', async () => {
    const { service, db } = setup();
    const dto = { name: 'Maria', username: 'maria', password: 'a', roles: ['WAITER' as const] };
    db.employee.create.mockRejectedValueOnce(new Prisma.PrismaClientKnownRequestError('duplicate', { code: 'P2002', clientVersion: 'test' }));
    await expect(service.createEmployee(dto)).rejects.toThrow('já está cadastrado');
    const failure = new Error('database unavailable');
    db.employee.create.mockRejectedValueOnce(failure);
    await expect(service.createEmployee(dto)).rejects.toBe(failure);
  });
  it('lista equipe em ordem alfabética sem expor credenciais', async () => {
    const { service, db, employee } = setup();
    expect(await service.employees()).toEqual([employee]);
    expect(db.employee.findMany).toHaveBeenCalledWith({ select: { id: true, name: true, username: true, roles: true }, orderBy: { name: 'asc' } });
  });
  it('valida funções e credenciais sem exigir complexidade na senha', async () => {
    const dto = { name: 'Maria', username: 'maria', password: 'a', roles: ['STOCK'] };
    expect(await validate(plainToInstance(CreateEmployeeDto, dto))).toHaveLength(0);
    for (const change of [{ roles: [] }, { roles: ['UNKNOWN'] }, { roles: ['WAITER', 'WAITER'] }, { name: '  ' }, { username: 'x!' }, { password: '' }]) expect(await validate(plainToInstance(CreateEmployeeDto, { ...dto, ...change }))).not.toHaveLength(0);
    expect(await validate(plainToInstance(LoginDto, { username: 'maria', password: 'a' }))).toHaveLength(0);
  });
});
