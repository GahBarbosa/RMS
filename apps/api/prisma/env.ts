import { existsSync } from 'node:fs';
import { loadEnvFile } from 'node:process';

const envPath = new URL('../../../.env', import.meta.url);
if (existsSync(envPath)) loadEnvFile(envPath);
