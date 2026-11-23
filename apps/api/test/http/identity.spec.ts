import { beforeAll, afterAll, describe, expect, it, vi } from 'vitest';
import { ValidationPipe, type INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { randomUUID } from 'node:crypto';
import { IdentityController } from '../../src/features/identity/identity.controller.js';
import { IdentityService } from '../../src/features/identity/identity.service.js';
import { hashPassword } from '../../src/features/identity/passwords.js';
import { AccessGuard, sessionToken } from '../../src/features/identity/access.guard.js';
import { PrismaService } from '../../src/features/service-sessions/prisma.service.js';
import { ServiceSessionsController } from '../../src/features/service-sessions/service-sessions.controller.js';
import { ServiceSessionsService } from '../../src/features/service-sessions/service-sessions.service.js';
import { ScheduleController } from '../../src/features/reception/schedule.controller.js';
import { ScheduleService } from '../../src/features/reception/schedule.service.js';
import { item } from '../fixtures/catalog.js';
import type { CreateServiceSessionDto } from '../../src/features/service-sessions/dto/create-service-session.dto.js';
import type { EmployeeRole } from '../../src/generated/prisma/client.js';
import type { Request } from 'express';

type Employee = { id: string; username: string; name: string; roles: EmployeeRole[]; passwordHash: string };
type Session = { tokenHash: string; employeeId: string; expiresAt: Date };
const employees = new Map<string, Employee>(), sessions = new Map<string, Session>();
const publicEmployee = ({ id, username, name, roles }: Employee) => ({ id, username, name, roles });
const db = {
  employee: {
    findUnique: vi.fn(async ({ where }: { where: { username: string } }) => employees.get(where.username) ?? null),
    findMany: vi.fn(async () => [...employees.values()].map(publicEmployee)),
    create: vi.fn(async ({ data }: { data: Omit<Employee, 'id'> }) => { const employee = { ...data, id: randomUUID() }; employees.set(data.username, employee); return publicEmployee(employee); }),
  },
  employeeSession: {
    create: vi.fn(async ({ data }: { data: Session }) => { sessions.set(data.tokenHash, data); return data; }),
    findUnique: vi.fn(async ({ where }: { where: { tokenHash: string; expiresAt: { gt: Date } } }) => {
      const session = sessions.get(where.tokenHash);
      if (!session || session.expiresAt <= where.expiresAt.gt) return null;
      const employee = [...employees.values()].find(({ id }) => id === session.employeeId);
      return employee ? { employee: publicEmployee(employee) } : null;
    }),
    deleteMany: vi.fn(async ({ where }: { where: { tokenHash?: string; employeeId?: string; expiresAt?: { lte: Date } } }) => {
      let count = 0;
      for (const [hash, session] of sessions) if ((where.tokenHash ? hash === where.tokenHash : session.employeeId === where.employeeId && !!where.expiresAt && session.expiresAt <= where.expiresAt.lte)) { sessions.delete(hash); count++; }
      return { count };
    }),
  },
  $transaction: vi.fn(async (operations: Promise<unknown>[]) => Promise.all(operations)),
};
let app: INestApplication<App>;
const attendance = { create: vi.fn(async () => ({ id: 'session', status: 'OPEN' })) };
const schedule = { list: vi.fn(async () => []), save: vi.fn(async () => ({ id: 'schedule' })) };
async function login(username = 'manager') {
  const response = await request(app.getHttpServer()).post('/identity/login').send({ username, password: 'a' }).expect(204);
  return (response.headers['set-cookie'] as unknown as string[])[0].split(';')[0];
}
beforeAll(async () => {
  const passwordHash = await hashPassword('a');
  for (const [username, role] of [['manager', 'MANAGER'], ['waiter', 'WAITER'], ['reception', 'RECEPTION']] as const) employees.set(username, { id: randomUUID(), username, name: username, passwordHash, roles: [role] });
  const module = await Test.createTestingModule({ controllers: [IdentityController, ServiceSessionsController, ScheduleController], providers: [IdentityService, AccessGuard, { provide: PrismaService, useValue: db }, { provide: ServiceSessionsService, useValue: attendance }, { provide: ScheduleService, useValue: schedule }] }).compile();
  app = module.createNestApplication();
  app.useGlobalPipes(new ValidationPipe({ transform: true, whitelist: true, forbidNonWhitelisted: true }));
  app.useGlobalGuards(module.get(AccessGuard));
  await app.init();
});
afterAll(async () => { await app?.close(); employees.clear(); sessions.clear(); });

describe('Autenticação HTTP com serviço real e persistência em memória', () => {
  it('emite cookie HttpOnly/SameSite e retorna perfil sem senha ou token', async () => {
    const response = await request(app.getHttpServer()).post('/identity/login').send({ username: 'MANAGER', password: 'a' }).expect(204);
    const cookie = (response.headers['set-cookie'] as unknown as string[])[0];
    expect(cookie).toContain('HttpOnly'); expect(cookie).toContain('SameSite=Strict'); expect(cookie).toContain('Path=/'); expect(cookie).toContain('Expires=');
    const me = await request(app.getHttpServer()).get('/identity/me').set('Cookie', cookie.split(';')[0]).expect(200);
    expect(me.body).toMatchObject({ username: 'manager', roles: ['MANAGER'] });
    expect(me.body).not.toHaveProperty('passwordHash'); expect(me.body).not.toHaveProperty('token');
    expect(me.headers['cache-control']).toBe('no-store');
  });
  it.each([{ username: 'manager', password: 'wrong' }, { username: 'unknown', password: 'a' }])('recusa credenciais inválidas sem criar cookie', async (dto) => {
    const result = await request(app.getHttpServer()).post('/identity/login').send(dto).expect(401);
    expect(result.headers['set-cookie']).toBeUndefined(); expect(result.body.message).toBe('Login ou senha inválidos.');
  });
  it('recusa token ausente, malformado ou desconhecido', async () => {
    for (const cookie of ['', 'rms_session=bad', 'rms_session=' + 'a'.repeat(64)]) await request(app.getHttpServer()).get('/identity/me').set('Cookie', cookie).expect(401);
  });
  it('revoga sessão no logout e aceita logout sem sessão', async () => {
    const cookie = await login();
    const result = await request(app.getHttpServer()).post('/identity/logout').set('Cookie', cookie).expect(204);
    expect((result.headers['set-cookie'] as unknown as string[])[0]).toContain('Expires=Thu, 01 Jan 1970');
    await request(app.getHttpServer()).get('/identity/me').set('Cookie', cookie).expect(401);
    await request(app.getHttpServer()).post('/identity/logout').expect(204);
  });
  it('nega sessão expirada mesmo com cookie válido', async () => {
    const cookie = await login('waiter');
    const token = sessionToken({ headers: { cookie } } as Request);
    expect(token).toHaveLength(64);
    // Locate this session by employee and revoke its validity at the persistence boundary.
    const employeeId = employees.get('waiter')!.id;
    for (const session of sessions.values()) if (session.employeeId === employeeId) session.expiresAt = new Date(0);
    await request(app.getHttpServer()).get('/identity/me').set('Cookie', cookie).expect(401);
  });
  it('somente gerente cadastra e consulta equipe; senha curta continua válida', async () => {
    const manager = await login(), waiter = await login('waiter');
    const dto = { name: 'Funcionário teste', username: 'stock.test', password: 'a', roles: ['STOCK'] };
    await request(app.getHttpServer()).post('/identity/employees').send(dto).expect(401);
    await request(app.getHttpServer()).post('/identity/employees').set('Cookie', waiter).send(dto).expect(403);
    const created = await request(app.getHttpServer()).post('/identity/employees').set('Cookie', manager).send(dto).expect(201);
    expect(created.body).toMatchObject({ username: 'stock.test', roles: ['STOCK'] }); expect(created.body).not.toHaveProperty('passwordHash');
    expect(employees.get('stock.test')!.passwordHash).not.toBe('a');
    const ownCookie = await login('stock.test');
    await request(app.getHttpServer()).get('/identity/employees').set('Cookie', ownCookie).expect(403);
    const team = await request(app.getHttpServer()).get('/identity/employees').set('Cookie', manager).expect(200);
    expect(team.body.some((employee: { username: string }) => employee.username === 'stock.test')).toBe(true);
    expect(team.body.every((employee: object) => !('passwordHash' in employee))).toBe(true);
  });
  it.each([{ roles: [] }, { roles: ['ADMIN'] }, { roles: ['WAITER', 'WAITER'] }, { password: '' }, { passwordHash: 'injected' }])('valida cadastro antes de gravar: %j', async (change) => {
    const cookie = await login(); const before = db.employee.create.mock.calls.length;
    await request(app.getHttpServer()).post('/identity/employees').set('Cookie', cookie).send({ name: 'Maria', username: 'maria.test', password: 'a', roles: ['WAITER'], ...change }).expect(400);
    expect(db.employee.create.mock.calls.length).toBe(before);
  });
});

describe('Permissões e validação HTTP dos lançamentos', () => {
  const dto = (): CreateServiceSessionDto => ({ requestId: randomUUID(), tableId: 'table-1', tabs: [{ number: '1', items: [item()] }] });
  it('registra o funcionário autenticado, sem aceitar identidade do cliente', async () => {
    const waiter = await login('waiter'); const payload = dto();
    await request(app.getHttpServer()).post('/service-sessions').set('Cookie', waiter).send(payload).expect(201);
    expect(attendance.create).toHaveBeenLastCalledWith(expect.objectContaining({ tableId: 'table-1' }), expect.objectContaining({ id: employees.get('waiter')!.id, name: 'waiter' }));
    await request(app.getHttpServer()).post('/service-sessions').set('Cookie', waiter).send(Object.assign({}, payload, { createdById: 'other' })).expect(400);
  });
  it.each(['quantity', 'ingredient', 'modifier', 'participants', 'requestId'])('recusa estrutura aninhada inválida: %s', async (kind) => {
    const cookie = await login('waiter'); const payload = dto();
    if (kind === 'quantity') payload.tabs[0].items[0].quantity = 0;
    if (kind === 'ingredient') payload.tabs[0].items[0].ingredients = [{ ingredientId: 'cheese', action: 'ADD', quantity: 0 }];
    if (kind === 'modifier') payload.tabs[0].items[0].modifiers = [{ groupId: 'bad!', optionId: 'rare' }];
    if (kind === 'participants') payload.tabs[0].items[0].participants = ['1', '1'];
    if (kind === 'requestId') payload.requestId = 'invalid';
    const before = attendance.create.mock.calls.length;
    await request(app.getHttpServer()).post('/service-sessions').set('Cookie', cookie).send(payload).expect(400);
    expect(attendance.create.mock.calls.length).toBe(before);
  });
  it('portaria não lança pedidos e garçom não altera agenda', async () => {
    await request(app.getHttpServer()).post('/service-sessions').set('Cookie', await login('reception')).send(dto()).expect(403);
    await request(app.getHttpServer()).post('/reception/schedule').set('Cookie', await login('waiter')).send({}).expect(403);
  });
  it('consulta, cria e edita agenda com operador autenticado e valida UUID da edição', async () => {
    const cookie = await login('reception');
    const payload = { kind: 'APPOINTMENT', status: 'PLANNED', title: 'Manutenção', startsAt: '2026-11-20T10:00:00Z', endsAt: '2026-11-20T11:00:00Z' };
    await request(app.getHttpServer()).get('/reception/schedule?from=2026-11-20T00:00:00Z&to=2026-11-21T00:00:00Z').set('Cookie', cookie).expect(200);
    await request(app.getHttpServer()).get('/reception/schedule?from=invalid&to=invalid').set('Cookie', cookie).expect(400);
    await request(app.getHttpServer()).post('/reception/schedule').set('Cookie', cookie).send(payload).expect(201);
    expect(schedule.save).toHaveBeenLastCalledWith(expect.objectContaining({ title: 'Manutenção' }), employees.get('reception')!.id);
    const id = randomUUID();
    await request(app.getHttpServer()).patch('/reception/schedule/' + id).set('Cookie', cookie).send({ ...payload, expectedUpdatedAt: payload.startsAt }).expect(200);
    expect(schedule.save).toHaveBeenLastCalledWith(expect.objectContaining({ expectedUpdatedAt: payload.startsAt }), employees.get('reception')!.id, id);
    await request(app.getHttpServer()).patch('/reception/schedule/invalid').set('Cookie', cookie).send({ ...payload, expectedUpdatedAt: payload.startsAt }).expect(400);
  });
});
