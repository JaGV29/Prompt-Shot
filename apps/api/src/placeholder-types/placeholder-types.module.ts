import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { PlaceholderType } from './placeholder-type.entity.js';
import { PlaceholderTypesController } from './placeholder-types.controller.js';
import { PlaceholderTypesService } from './placeholder-types.service.js';

@Module({
  imports: [TypeOrmModule.forFeature([PlaceholderType])],
  controllers: [PlaceholderTypesController],
  providers: [PlaceholderTypesService],
})
export class PlaceholderTypesModule {}
