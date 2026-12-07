import { Body, Controller, Delete, Get, HttpCode, Param, ParseUUIDPipe, Post, Put } from '@nestjs/common';
import { SceneDto } from './scene.dto.js';
import { ScenesService } from './scenes.service.js';

@Controller('scenes')
export class ScenesController {
  constructor(private readonly scenes: ScenesService) {}

  @Get()
  list() { return this.scenes.list(); }

  @Post()
  create(@Body() body: SceneDto) { return this.scenes.create(body); }

  @Put(':id')
  update(@Param('id', new ParseUUIDPipe()) id: string, @Body() body: SceneDto) {
    return this.scenes.update(id, body);
  }

  @Delete(':id')
  @HttpCode(204)
  remove(@Param('id', new ParseUUIDPipe()) id: string) { return this.scenes.remove(id); }
}
