import type { Request } from "express";
import { Access } from '../identity/access.guard.js';
import { Body, Controller, Post, Req } from '@nestjs/common';
import { CreateServiceSessionDto } from './dto/create-service-session.dto.js';
import { ServiceSessionsService } from './service-sessions.service.js';

@Controller('service-sessions')
@Access(['WAITER'])
export class ServiceSessionsController {
  constructor(private readonly service: ServiceSessionsService) {}

  @Post()
  create(@Body() dto: CreateServiceSessionDto, @Req() request: Request & { rmsEmployee?: { id: string; name: string } }) {
    return this.service.create(dto, request.rmsEmployee);
  }
}
