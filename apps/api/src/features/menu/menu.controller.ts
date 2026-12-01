import { Body, Controller, Get, Header, Param, Put, BadRequestException } from '@nestjs/common';
import { Access } from '../identity/access.guard.js';
import { MenuService } from './menu.service.js';
import { MenuProductDto, MenuModifierGroupDto, NamedMenuDto } from './menu.dto.js';
@Controller('menu')
@Access(['MANAGER'])
export class MenuController {
  constructor(private readonly menu: MenuService) {}
  private id(value: string) { if (!value.trim() || value.length > 100) throw new BadRequestException('Identificador inválido.'); return value; }
  @Get() @Header('Cache-Control', 'no-store') list() { return this.menu.list(); }
  @Put('products/:id') product(@Param('id') id: string, @Body() dto: MenuProductDto) { return this.menu.saveProduct(this.id(id), dto); }
  @Put('modifier-groups/:id') group(@Param('id') id: string, @Body() dto: MenuModifierGroupDto) { return this.menu.saveGroup(this.id(id), dto); }
  @Put(':kind/:id') named(@Param('kind') kind: string, @Param('id') id: string, @Body() dto: NamedMenuDto) { return this.menu.saveNamed(kind, this.id(id), dto); }
}
