import { createDemoToken, demoEmployees, demoTokenEmployee } from '../demo/demo-config.js';
import {
  ConflictException,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { createHash, randomBytes } from 'node:crypto';
import { Prisma } from '../../generated/prisma/client.js';
import { PrismaService } from '../service-sessions/prisma.service.js';
import type { CreateEmployeeDto, LoginDto } from './identity.dto.js';
import { hashPassword, verifyPassword } from './passwords.js';

export const sessionCookie = 'rms_session';
const publicEmployee = {
  id: true,
  username: true,
  name: true,
  roles: true,
} as const;
const hashToken = (token: string) =>
  createHash('sha256').update(token).digest('hex');
const dummyHash = `${'0'.repeat(32)}:${'0'.repeat(128)}`;

@Injectable()
export class IdentityService {
  constructor(private readonly prisma: PrismaService) {}

  demoStatus() {
    return this.prisma.demoMode ? { enabled: true, storage: 'sqlite', ephemeral: true, employees: demoEmployees } : { enabled: false };
  }

  async demoLogin(id: string) {
    if (!this.prisma.demoMode) throw new ForbiddenException('Login demonstrativo desabilitado.');
    const profile = demoEmployees.find((employee) => employee.id === id);
    if (!profile || !await this.prisma.employee.findUnique({ where: { id, username: profile.username } })) throw new UnauthorizedException('Perfil de demonstração inválido.');
    return createDemoToken(id);
  }

  async login(dto: LoginDto) {
    if (this.prisma.demoMode) throw new ForbiddenException('Na demonstração, escolha um perfil para entrar.');
    const employee = await this.prisma.employee.findUnique({
      where: { username: dto.username.toLowerCase() },
    });
    const valid = await verifyPassword(
      dto.password,
      employee?.passwordHash ?? dummyHash,
    );
    if (!employee || !valid)
      throw new UnauthorizedException('Login ou senha inválidos.');
    const token = randomBytes(32).toString('hex');
    const expiresAt = new Date(Date.now() + 8 * 60 * 60 * 1000);
    await this.prisma.$transaction([
      this.prisma.employeeSession.deleteMany({
        where: { employeeId: employee.id, expiresAt: { lte: new Date() } },
      }),
      this.prisma.employeeSession.create({
        data: {
          tokenHash: hashToken(token),
          expiresAt,
          employeeId: employee.id,
        },
      }),
    ]);
    return { token, expiresAt };
  }

  async employee(token?: string) {
    if (!token) throw new UnauthorizedException('Faça login para continuar.');
    if (this.prisma.demoMode) {
      const profile = demoTokenEmployee(token);
      if (!profile) throw new UnauthorizedException('Selecione novamente um perfil de demonstração.');
      const employee = await this.prisma.employee.findUnique({ where: { id: profile.id, username: profile.username }, select: publicEmployee });
      if (!employee) throw new UnauthorizedException('Perfil demonstrativo não encontrado.');
      return employee;
    }
    const session = await this.prisma.employeeSession.findUnique({
      where: { tokenHash: hashToken(token), expiresAt: { gt: new Date() } },
      select: { employee: { select: publicEmployee } },
    });
    if (!session) throw new UnauthorizedException('Faça login para continuar.');
    return session.employee;
  }

  async logout(token?: string) {
    if (this.prisma.demoMode) return;
    if (token)
      await this.prisma.employeeSession.deleteMany({
        where: { tokenHash: hashToken(token) },
      });
  }

  employees() {
    return this.prisma.employee.findMany({
      select: publicEmployee,
      orderBy: { name: 'asc' },
    });
  }

  async createEmployee(dto: CreateEmployeeDto) {
    try {
      return await this.prisma.employee.create({
        data: {
          name: dto.name.trim(),
          username: dto.username.toLowerCase(),
          roles: dto.roles,
          passwordHash: await hashPassword(dto.password),
        },
        select: publicEmployee,
      });
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        throw new ConflictException('Esse login já está cadastrado.');
      }
      throw error;
    }
  }
}
