import { createHash } from 'node:crypto';
import { existsSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, isAbsolute, resolve, join } from 'node:path';
import { PrismaBetterSqlite3 } from '@prisma/adapter-better-sqlite3';
import { PrismaClient as SQLiteClient } from '../../generated/prisma-demo/client.js';
import type { PrismaClient } from '../../generated/prisma/client.js';
import { demoSchemaSql } from './generated-schema.js';
import { seedDemo } from './demo-seed.js';
const version = createHash('sha256').update(demoSchemaSql).digest('hex').slice(0, 12);
const previousSchema = demoSchemaSql.replace('    "occupancy" TEXT NOT NULL DEFAULT \'FREE\',\n    "availableAt" DATETIME,\n', '');
const previousVersion = createHash('sha256').update(previousSchema).digest('hex').slice(0, 12);
const clients = new Map<string, PrismaClient & { onModuleInit: () => Promise<void>; onModuleDestroy: () => Promise<void> }>();
// SQLite has no PostgreSQL `mode` operator. Its LIKE handles basic case folding.
export function sqliteArgs(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(sqliteArgs);
  if (!value || typeof value !== 'object' || value instanceof Date || Buffer.isBuffer(value)) return value;
  return Object.fromEntries(Object.entries(value).filter(([key]) => key !== 'mode').map(([key, entry]) => [key, sqliteArgs(entry)]));
}
export function demoDatabase(file?: string) {
  const priorPath = join(tmpdir(), `rms-demo-${previousVersion}.db`);
  const path = file ? resolve(file) : existsSync(priorPath) ? priorPath : join(tmpdir(), `rms-demo-${version}.db`);
  if (file && (!isAbsolute(file) || !file.endsWith('.db'))) throw new Error('RMS_DEMO_DB_PATH deve ser um caminho absoluto para um arquivo .db exclusivo da demonstração.');
  const cached = clients.get(path); if (cached) return cached;
  mkdirSync(dirname(path), { recursive: true });
  const raw = new SQLiteClient({ adapter: new PrismaBetterSqlite3({ url: `file:${path}` }) });
  const extended = raw.$extends({ query: { $allModels: { $allOperations({ args, query }) {
    if ('where' in args) args.where = sqliteArgs(args.where) as typeof args.where;
    return query(args);
  } } } });
  // Both clients share the generated relational API. Only roles/sectors use JSON
  // arrays in SQLite; this boundary keeps domain code on the PostgreSQL types.
  const client = extended as unknown as PrismaClient;
  let initialization: Promise<void> | undefined;
  const ready = () => initialization ??= (async () => {
    const meta = await client.$queryRawUnsafe<{ name: string }[]>("SELECT name FROM sqlite_master WHERE type='table' AND name='_RmsDemo'");
    if (meta.length) {
      const rows = await client.$queryRawUnsafe<{ version: string }[]>('SELECT version FROM _RmsDemo');
      if (rows[0]?.version === previousVersion && previousVersion !== version) {
        await client.$transaction(async (tx) => {
          await tx.$executeRawUnsafe('ALTER TABLE "RestaurantTable" ADD COLUMN "occupancy" TEXT NOT NULL DEFAULT \'FREE\'');
          await tx.$executeRawUnsafe('ALTER TABLE "RestaurantTable" ADD COLUMN "availableAt" DATETIME');
          await tx.$executeRawUnsafe('UPDATE _RmsDemo SET version = ?', version);
        });
        return;
      }
      if (rows[0]?.version !== version) throw new Error('Schema do banco demonstrativo desatualizado. Use outro RMS_DEMO_DB_PATH.');
      return;
    }
    const existing = await client.$queryRawUnsafe<{ name: string }[]>("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'");
    if (existing.length) throw new Error('O arquivo não é um banco de demonstração RMS vazio. Nenhum dado foi alterado.');
    await client.$transaction(async (tx) => {
      for (const statement of demoSchemaSql.split(';').map((s) => s.trim()).filter(Boolean)) {
        if (!statement.replace(/--[^\n]*/g, '').trim().startsWith('PRAGMA')) await tx.$executeRawUnsafe(statement);
      }
      await seedDemo(tx);
      await tx.$executeRawUnsafe('CREATE TABLE _RmsDemo (version TEXT NOT NULL)');
      await tx.$executeRawUnsafe('INSERT INTO _RmsDemo (version) VALUES (?)', version);
    }, { timeout: 30000 });
  })();
  const result = Object.assign(client, { demoMode: true, onModuleInit: ready, onModuleDestroy: async () => { clients.delete(path); await raw.$disconnect(); } });
  clients.set(path, result);
  return result;
}
