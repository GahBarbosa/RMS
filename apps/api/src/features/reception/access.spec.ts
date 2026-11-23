import { describe, expect, it, vi } from 'vitest';
import type { ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { AccessGuard } from '../identity/access.guard.js';
import type { IdentityService } from '../identity/identity.service.js';
import { CheckoutController } from '../checkout/checkout.controller.js';
import { ScheduleController } from './schedule.controller.js';

function context(controller: typeof CheckoutController | typeof ScheduleController, method: string): ExecutionContext {
  const handler: unknown = Object.getOwnPropertyDescriptor(controller.prototype, method)?.value;
  if (!handler) throw new Error("Método inexistente.");
  return {
    getClass: () => controller, getHandler: () => handler,
    switchToHttp: () => ({ getRequest: () => ({ headers: {} }) }),
  } as unknown as ExecutionContext;
}
function guard(roles: string[]) {
  return new AccessGuard(new Reflector(), { employee: vi.fn().mockResolvedValue({ id: 'employee', name: 'Operador', roles }) } as unknown as IdentityService);
}
describe('Permissões da portaria', () => {
  it('permite consulta e fechamento sem débito, mas impede registrar pagamentos', async () => {
    const reception = guard(['RECEPTION']);
    await expect(reception.canActivate(context(CheckoutController, 'get'))).resolves.toBe(true);
    await expect(reception.canActivate(context(CheckoutController, 'closeWithoutDebt'))).resolves.toBe(true);
    await expect(reception.canActivate(context(CheckoutController, 'pay'))).rejects.toThrow('não tem acesso');
  });
  it('restringe a gestão da agenda à portaria e gerência', async () => {
    const schedule = context(ScheduleController, 'create');
    await expect(guard(['RECEPTION']).canActivate(schedule)).resolves.toBe(true);
    await expect(guard(['MANAGER']).canActivate(schedule)).resolves.toBe(true);
    await expect(guard(['WAITER']).canActivate(schedule)).rejects.toThrow('não tem acesso');
  });
});
