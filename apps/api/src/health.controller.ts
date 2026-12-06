import { Controller, Get } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
@Controller('health')
export class HealthController {
  constructor(@InjectDataSource() private readonly database: DataSource) {}
  @Get()
  async check() {
    await this.database.query('SELECT 1');
    return { status: 'ok', service: 'promptshot-api', database: 'sqlite' };
  }
}
