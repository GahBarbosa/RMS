import { demoDatabase } from '../demo/demo-database.js';
import { isDemoEnabled } from '../demo/demo-config.js';
import { Injectable, OnModuleDestroy } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../../generated/prisma/client.js';

@Injectable()
export class PrismaService extends PrismaClient implements OnModuleDestroy {
  readonly demoMode: boolean = false;
  async onModuleInit() {}
  constructor(config: ConfigService) {
    const demo = isDemoEnabled(config.get<string>('RMS_DEMO_MODE'));
    super({
      adapter: new PrismaPg({
        connectionString: demo ? 'postgresql://unused:unused@localhost/unused' : config.get<string>('DATABASE_URL'),
      }),
    });
    if (demo) return demoDatabase(config.get<string>('RMS_DEMO_DB_PATH')) as unknown as PrismaService;
  }

  async onModuleDestroy() {
    await this.$disconnect();
  }
}
