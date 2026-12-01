import { existsSync } from 'node:fs';
import { loadEnvFile } from 'node:process';

const envPath = new URL('../../../.env', import.meta.url);
if (existsSync(envPath)) loadEnvFile(envPath);

export function requirePostgresMode() {
  if (process.env.RMS_DEMO_MODE === 'true') throw new Error('Este comando usa PostgreSQL e está bloqueado em demonstração. O SQLite é preparado automaticamente pelo backend.');
}
