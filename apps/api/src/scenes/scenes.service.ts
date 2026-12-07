import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { QueryFailedError, Repository } from 'typeorm';
import { Scene } from './scene.entity.js';
import type { SceneDto } from './scene.dto.js';

@Injectable()
export class ScenesService {
  constructor(@InjectRepository(Scene) private readonly scenes: Repository<Scene>) {}

  async list() {
    const scenes = await this.scenes.find();
    return scenes.sort((a, b) => a.name.localeCompare(b.name, 'es', { sensitivity: 'base' }));
  }

  async create(body: SceneDto) {
    return this.withConstraints(async () => {
      const scene = await this.scenes.save(this.scenes.create({ ...body, nameKey: body.name.toLowerCase() }));
      return { id: scene.id, name: scene.name, prompt: scene.prompt };
    });
  }

  async update(id: string, body: SceneDto) {
    return this.withConstraints(async () => {
      const result = await this.scenes.update(id, { ...body, nameKey: body.name.toLowerCase() });
      if (!result.affected) throw new NotFoundException('La escena ya no existe.');
      return { id, name: body.name, prompt: body.prompt };
    });
  }

  async remove(id: string) {
    const result = await this.scenes.delete(id);
    if (!result.affected) throw new NotFoundException('La escena ya no existe.');
  }

  private async withConstraints<T>(operation: () => Promise<T>): Promise<T> {
    try {
      return await operation();
    } catch (error) {
      if (error instanceof QueryFailedError && (error.driverError as { code?: string }).code === 'SQLITE_CONSTRAINT_UNIQUE') {
        throw new ConflictException('Ya existe una escena con ese nombre.');
      }
      throw error;
    }
  }
}
