import { Body, Controller, Delete, Get, HttpCode, Param, ParseUUIDPipe, Post, Put, Query } from '@nestjs/common';
import { PromptFragmentDto, PromptFragmentQueryDto } from './prompt-fragment.dto.js';
import { PromptFragmentsService } from './prompt-fragments.service.js';

@Controller('prompt-fragments')
export class PromptFragmentsController {
  constructor(private readonly fragments: PromptFragmentsService) {}

  @Get()
  list(@Query() query: PromptFragmentQueryDto) { return this.fragments.list(query.typeId); }

  @Post()
  create(@Body() body: PromptFragmentDto) { return this.fragments.create(body); }

  @Put(':id')
  update(@Param('id', new ParseUUIDPipe()) id: string, @Body() body: PromptFragmentDto) {
    return this.fragments.update(id, body);
  }

  @Delete(':id')
  @HttpCode(204)
  remove(@Param('id', new ParseUUIDPipe()) id: string) { return this.fragments.remove(id); }
}
