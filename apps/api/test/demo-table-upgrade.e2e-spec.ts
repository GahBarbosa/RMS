import { describe, expect, it } from 'vitest';
import { createHash } from 'node:crypto';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { ConfigService } from '@nestjs/config';
import { PrismaBetterSqlite3 } from '@prisma/adapter-better-sqlite3';
import { PrismaClient } from '../src/generated/prisma-demo/client.js';
import { PrismaService } from '../src/features/service-sessions/prisma.service.js';
import { demoSchemaSql } from '../src/features/demo/generated-schema.js';
describe('Atualização aditiva do SQLite demonstrativo', () => {
  it('preserva dados de uma demo anterior ao adicionar ocupação e limpeza', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'rms-demo-upgrade-')), path = join(dir, 'old.db');
    const raw = new PrismaClient({ adapter: new PrismaBetterSqlite3({ url: `file:${path}` }) });
    const previous = demoSchemaSql.replace('    "occupancy" TEXT NOT NULL DEFAULT \'FREE\',\n    "availableAt" DATETIME,\n', '');
    const oldVersion = createHash('sha256').update(previous).digest('hex').slice(0, 12);
    try {
      for (const statement of previous.split(';').map((s) => s.trim()).filter(Boolean)) if (!statement.replace(/--[^\n]*/g, '').trim().startsWith('PRAGMA')) await raw.$executeRawUnsafe(statement);
      await raw.$executeRawUnsafe('CREATE TABLE _RmsDemo (version TEXT NOT NULL)');
      await raw.$executeRawUnsafe('INSERT INTO _RmsDemo (version) VALUES (?)', oldVersion);
      await raw.$executeRawUnsafe('INSERT INTO "RestaurantTable" (id, name, sector) VALUES (?, ?, ?)', 'preserved', 'Mesa preservada', 'Salão');
      await raw.$disconnect();
      const db = new PrismaService(new ConfigService({ RMS_DEMO_MODE: 'true', RMS_DEMO_DB_PATH: path }));
      try {
        await db.onModuleInit();
        expect(await db.restaurantTable.findUniqueOrThrow({ where: { id: 'preserved' } })).toMatchObject({ name: 'Mesa preservada', occupancy: 'FREE', availableAt: null });
        expect(await db.employee.count()).toBe(0); // Existing database was upgraded, not reseeded.
        expect(await db.restaurantTable.count()).toBe(1);
      } finally { await db.onModuleDestroy(); }
    } finally { await raw.$disconnect(); rmSync(dir, { recursive: true, force: true }); }
  });
});
