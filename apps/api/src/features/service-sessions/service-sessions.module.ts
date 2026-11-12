import { Module } from "@nestjs/common";
import { ServiceSessionsController } from "./service-sessions.controller.js";

@Module({
  controllers: [ServiceSessionsController],
})
export class ServiceSessionsModule {}