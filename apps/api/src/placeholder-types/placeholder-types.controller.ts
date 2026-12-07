import { Body, Controller, Delete, Get, HttpCode, Param, ParseUUIDPipe, Patch, Post } from '@nestjs/common';
import { PlaceholderTypeDto } from './placeholder-type.dto.js';
import { PlaceholderTypesService } from './placeholder-types.service.js';

@Controller('placeholder-types')
export class PlaceholderTypesController {
  constructor(private readonly types: PlaceholderTypesService) {}

  @Get()
  list() { return this.types.list(); }

  @Post()
  create(@Body() body: PlaceholderTypeDto) { return this.types.create(body.name); }

  @Patch(':id')
  rename(@Param('id', new ParseUUIDPipe()) id: string, @Body() body: PlaceholderTypeDto) {
    return this.types.rename(id, body.name);
  }

  @Delete(':id')
  @HttpCode(204)
  remove(@Param('id', new ParseUUIDPipe()) id: string) { return this.types.remove(id); }
}
