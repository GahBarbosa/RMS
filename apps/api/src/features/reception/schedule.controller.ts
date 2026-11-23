import { Body, Controller, Get, Header, Param, ParseUUIDPipe, Patch, Post, Query, Req } from '@nestjs/common';
import type { Request } from 'express';
import { Access, sessionToken } from '../identity/access.guard.js';
import { IdentityService } from '../identity/identity.service.js';
import { ScheduleDto, ScheduleQuery, UpdateScheduleDto } from './schedule.dto.js';
import { ScheduleService } from './schedule.service.js';

@Controller('reception/schedule')
@Access(['RECEPTION'])
export class ScheduleController {
  constructor(private readonly service: ScheduleService, private readonly identity: IdentityService) {}

  @Get()
  @Header('Cache-Control', 'no-store')
  list(@Query() query: ScheduleQuery) { return this.service.list(query); }

  @Post()
  async create(@Body() dto: ScheduleDto, @Req() request: Request) {
    const employee = await this.identity.employee(sessionToken(request));
    return this.service.save(dto, employee.id);
  }

  @Patch(':id')
  async update(@Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateScheduleDto, @Req() request: Request) {
    const employee = await this.identity.employee(sessionToken(request));
    return this.service.save(dto, employee.id, id);
  }
}
