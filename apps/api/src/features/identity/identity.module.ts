import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { PrismaService } from '../service-sessions/prisma.service.js';
import { AccessGuard } from './access.guard.js';
import { IdentityController } from './identity.controller.js';
import { IdentityService } from './identity.service.js';

@Module({
  exports: [IdentityService, PrismaService],
  controllers: [IdentityController],
  providers: [
    PrismaService,
    IdentityService,
    { provide: APP_GUARD, useClass: AccessGuard },
  ],
})
export class IdentityModule {}
