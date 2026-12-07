import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { QueryFailedError, Repository } from 'typeorm';
import { PlaceholderType } from './placeholder-type.entity.js';

@Injectable()
export class PlaceholderTypesService {
  constructor(@InjectRepository(PlaceholderType) private readonly types: Repository<PlaceholderType>) {}

  async list() {
    const types = await this.types.find();
    return types.sort((a, b) => a.name.localeCompare(b.name, 'es', { sensitivity: 'base' }));
  }

  async create(name: string) {
    const type = this.types.create({ name, nameKey: name.toLowerCase() });
    return this.save(type);
  }

  async rename(id: string, name: string) {
    const type = await this.types.findOneBy({ id });
    if (!type) throw new NotFoundException('El tipo de placeholder ya no existe.');
    type.name = name;
    type.nameKey = name.toLowerCase();
    return this.save(type);
  }

  async remove(id: string) {
    try {
      const result = await this.types.delete(id);
      if (!result.affected) throw new NotFoundException('El tipo de placeholder ya no existe.');
    } catch (error) {
      if (error instanceof QueryFailedError && ['SQLITE_CONSTRAINT_FOREIGNKEY', 'SQLITE_CONSTRAINT_TRIGGER'].includes((error.driverError as { code?: string }).code ?? '')) {
        throw new ConflictException('Este tipo tiene fragmentos asociados. Elimínalos o muévelos a otro tipo antes de eliminarlo.');
      }
      throw error;
    }
  }

  private async save(type: PlaceholderType) {
    try {
      const saved = await this.types.save(type);
      return { id: saved.id, name: saved.name };
    } catch (error) {
      if (error instanceof QueryFailedError && (error.driverError as { code?: string }).code === 'SQLITE_CONSTRAINT_UNIQUE') {
        throw new ConflictException('Ya existe un tipo con ese nombre.');
      }
      throw error;
    }
  }
}
