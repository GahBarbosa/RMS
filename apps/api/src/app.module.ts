import { MenuController } from './features/menu/menu.controller.js';
import { MenuService } from './features/menu/menu.service.js';
import { CashDrawerController } from './features/cash-shifts/cash-drawer.controller.js';
import { CashDrawerService } from './features/cash-shifts/cash-drawer.service.js';
import { CashShiftController } from './features/cash-shifts/cash-shift.controller.js';
import { CashShiftService } from './features/cash-shifts/cash-shift.service.js';
import { DailyCountController } from "./features/stock/daily-count.controller.js";
import { CustomersController } from "./features/customers/customers.controller.js";
import { ScheduleController } from "./features/reception/schedule.controller.js";
import { ScheduleService } from "./features/reception/schedule.service.js";
import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { createObserveModule } from '@nestjs/observe';
import { AppController } from './app.controller.js';
import { AppService } from './app.service.js';
import { ServiceSessionsModule } from './features/service-sessions/service-sessions.module.js';

import { IdentityModule } from './features/identity/identity.module.js';
import { OperationsController } from './features/operations/operations.controller.js';
import { AvailabilityController } from './features/checkout/availability.controller.js';
import { CheckoutController } from './features/checkout/checkout.controller.js';

export const { ObserveModule, ObserveInstrument } = createObserveModule();

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true, envFilePath: ['.env', '../../.env'] }),
    // Distributed tracing, auto-correlated logs, request/job metrics, error
    // telemetry, alarms, and more — out of the box. Sign up at https://observe.nestjs.com,
    // then run `npx @nestjs/observe link` to write your key pair into .env.
    ObserveModule.forRoot({
      appKey: process.env.OBSERVE_APP_KEY ?? 'YOUR_APP_KEY',
      appSecret: process.env.OBSERVE_APP_SECRET ?? 'YOUR_APP_SECRET',
      serviceId: 'api',
    }),
    ServiceSessionsModule,
    IdentityModule,
  ],
  controllers: [MenuController, CashDrawerController, CashShiftController, DailyCountController, CustomersController, AppController, OperationsController, AvailabilityController, CheckoutController, ScheduleController],
  providers: [MenuService, AppService, ScheduleService, CashShiftService, CashDrawerService],
})
export class AppModule {}