import {
  Body,
  Controller,
  Get,
  Header,
  HttpCode,
  Post,
  Req,
  Res,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import { Access, Public, sessionToken } from './access.guard.js';
import { CreateEmployeeDto, LoginDto, DemoLoginDto } from './identity.dto.js';
import { IdentityService, sessionCookie } from './identity.service.js';

const cookieOptions = {
  httpOnly: true,
  sameSite: 'strict',
  secure: process.env.NODE_ENV === 'production',
  path: '/',
} as const;

@Controller('identity')
@Access([])
export class IdentityController {
  constructor(private readonly identity: IdentityService) {}

  @Public()
  @Get('demo')
  @Header('Cache-Control', 'no-store')
  demo() { return this.identity.demoStatus(); }

  @Public()
  @Post('demo-login')
  @HttpCode(204)
  async demoLogin(@Body() dto: DemoLoginDto, @Res({ passthrough: true }) response: Response) {
    const { token, expiresAt } = await this.identity.demoLogin(dto.employeeId);
    response.cookie(sessionCookie, token, { ...cookieOptions, expires: expiresAt });
  }

  @Public()
  @Post('login')
  @HttpCode(204)
  async login(
    @Body() dto: LoginDto,
    @Res({ passthrough: true }) response: Response,
  ) {
    const { token, expiresAt } = await this.identity.login(dto);
    response.cookie(sessionCookie, token, {
      ...cookieOptions,
      expires: expiresAt,
    });
  }

  @Post('logout')
  @Public()
  @HttpCode(204)
  async logout(
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ) {
    await this.identity.logout(sessionToken(request));
    response.clearCookie(sessionCookie, cookieOptions);
  }

  @Get('me')
  @Public()
  @Header('Cache-Control', 'no-store')
  me(@Req() request: Request) {
    return this.identity.employee(sessionToken(request));
  }

  @Get('employees')
  @Access(['MANAGER'])
  @Header('Cache-Control', 'no-store')
  employees() {
    return this.identity.employees();
  }

  @Post('employees')
  @Access(['MANAGER'])
  createEmployee(@Body() dto: CreateEmployeeDto) {
    return this.identity.createEmployee(dto);
  }
}
