import './prisma/env.ts';
import { defineConfig } from 'prisma/config';

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: { path: 'prisma/migrations', seed: 'node prisma/seed.ts' },
  datasource: { url: process.env.RMS_DEMO_MODE === 'true' ? 'postgresql://demo-disabled:demo-disabled@127.0.0.1:1/do-not-use' : process.env.DATABASE_URL },
});
