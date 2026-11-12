import { Body, Controller, Post } from "@nestjs/common";
import { CreateServiceSessionDto } from "./dto/create-service-session.dto.js";

@Controller("service-sessions")
export class ServiceSessionsController {
  @Post()
  create(@Body() dto: CreateServiceSessionDto) {
    console.log("Service session recebida:", dto);

    return {
      id: crypto.randomUUID(),
      status: "OPEN",
      tableId: dto.tableId,
      tabs: dto.tabs.map((tab) => ({
        id: crypto.randomUUID(),
        number: tab.number,
      })),
      createdAt: new Date().toISOString(),
    };
  }
}