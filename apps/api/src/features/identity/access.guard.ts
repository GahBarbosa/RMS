import {
  type CanActivate,
  type ExecutionContext,
  ForbiddenException,
  Injectable,
  SetMetadata,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Request } from 'express';
import type { EmployeeRole } from '../../generated/prisma/client.js';
import { IdentityService, sessionCookie } from './identity.service.js';

export const Access = Reflector.createDecorator<EmployeeRole[]>();
export const Public = () => SetMetadata('public', true);

export function sessionToken(request: Request) {
  return request.headers.cookie?.match(
    new RegExp(`(?:^|;\\s*)${sessionCookie}=([a-f0-9]{64})(?:;|$)`),
  )?.[1];
}

@Injectable()
export class AccessGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly identity: IdentityService,
  ) {}

  async canActivate(context: ExecutionContext) {
    const targets = [context.getHandler(), context.getClass()];
    if (this.reflector.getAllAndOverride<boolean>('public', targets))
      return true;
    const roles = this.reflector.getAllAndOverride(Access, targets);
    if (!roles) return true;
    const employee = await this.identity.employee(
      sessionToken(context.switchToHttp().getRequest<Request>()),
    );
    if (
      !employee.roles.includes('MANAGER') &&
      roles.length &&
      !roles.some((role) => employee.roles.includes(role))
    ) {
      throw new ForbiddenException(
        'Seu perfil não tem acesso a esta operação.',
      );
    }
    const request = context.switchToHttp().getRequest<Request & { rmsEmployee?: { id: string; name: string } }>();
    request.rmsEmployee = employee;
    return true;
  }
}
