import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { PlaceholderType } from '../placeholder-types/placeholder-type.entity.js';
import { PromptFragment } from './prompt-fragment.entity.js';
import { PromptFragmentsController } from './prompt-fragments.controller.js';
import { PromptFragmentsService } from './prompt-fragments.service.js';

@Module({
  imports: [TypeOrmModule.forFeature([PromptFragment, PlaceholderType])],
  controllers: [PromptFragmentsController],
  providers: [PromptFragmentsService],
})
export class PromptFragmentsModule {}
