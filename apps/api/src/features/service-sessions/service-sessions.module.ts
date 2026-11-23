import { Module } from '@nestjs/common';
import { CatalogController } from './catalog.controller.js';
import { PrismaService } from './prisma.service.js';
import { ServiceSessionsController } from './service-sessions.controller.js';
import { ServiceSessionsService } from './service-sessions.service.js';

@Module({
  controllers: [ServiceSessionsController, CatalogController],
  providers: [PrismaService, ServiceSessionsService],
})
export class ServiceSessionsModule {}
