import { Controller, Get } from '@nestjs/common';

@Controller()
export class AppController {
  @Get()
  identify() {
    return { name: 'RMS', service: 'api' };
  }
}
