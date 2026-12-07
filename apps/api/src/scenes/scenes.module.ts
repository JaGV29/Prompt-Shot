import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Scene } from './scene.entity.js';
import { ScenesController } from './scenes.controller.js';
import { ScenesService } from './scenes.service.js';

@Module({
  imports: [TypeOrmModule.forFeature([Scene])],
  controllers: [ScenesController],
  providers: [ScenesService],
})
export class ScenesModule {}
