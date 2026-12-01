import { requirePostgresMode } from './env.ts';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../src/generated/prisma/client.ts';
import { hashPassword } from '../src/features/identity/passwords.ts';

const username = process.env.RMS_MANAGER_USERNAME?.toLowerCase();
const password = process.env.RMS_MANAGER_PASSWORD;
if (
  !username ||
  !/^[a-z0-9._-]{3,40}$/.test(username) ||
  !password
) {
  throw new Error(
    'Informe RMS_MANAGER_USERNAME e uma senha em RMS_MANAGER_PASSWORD.',
  );
}

requirePostgresMode();
const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }),
});

try {
  const passwordHash = await hashPassword(password);
  await prisma.$transaction(
    async (tx) => {
      const existing = await tx.employee.findUnique({ where: { username } });
      if (existing?.roles.includes('MANAGER')) {
        await tx.employee.update({ where: { id: existing.id }, data: { passwordHash } });
        await tx.employeeSession.deleteMany({ where: { employeeId: existing.id } });
        return;
      }
      if (await tx.employee.count({ where: { roles: { has: 'MANAGER' } } })) {
        throw new Error('Já existe um gerente cadastrado.');
      }
      await tx.employee.create({
        data: { username, name: 'Gerente', passwordHash, roles: ['MANAGER'] },
      });
    },
    { isolationLevel: 'Serializable' },
  );
  console.log('Acesso do gerente atualizado.');
} finally {
  await prisma.$disconnect();
}
