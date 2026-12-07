import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { QueryFailedError, Repository } from 'typeorm';
import { PlaceholderType } from '../placeholder-types/placeholder-type.entity.js';
import { PromptFragment } from './prompt-fragment.entity.js';
import type { PromptFragmentDto } from './prompt-fragment.dto.js';

@Injectable()
export class PromptFragmentsService {
  constructor(
    @InjectRepository(PromptFragment) private readonly fragments: Repository<PromptFragment>,
    @InjectRepository(PlaceholderType) private readonly types: Repository<PlaceholderType>,
  ) {}

  async list(typeId?: string) {
    if (typeId) await this.requireType(typeId);
    const fragments = await this.fragments.find({ where: typeId ? { typeId } : {} });
    return fragments.sort((a, b) => a.name.localeCompare(b.name, 'es', { sensitivity: 'base' }));
  }

  async create(body: PromptFragmentDto) {
    await this.requireType(body.typeId);
    return this.withConstraints(async () => {
      const fragment = await this.fragments.save(this.fragments.create({ ...body, nameKey: body.name.toLowerCase() }));
      return { id: fragment.id, typeId: fragment.typeId, name: fragment.name, content: fragment.content };
    });
  }

  async update(id: string, body: PromptFragmentDto) {
    if (!await this.fragments.existsBy({ id })) throw new NotFoundException('El fragmento ya no existe.');
    await this.requireType(body.typeId);
    return this.withConstraints(async () => {
      const result = await this.fragments.update(id, { ...body, nameKey: body.name.toLowerCase() });
      if (!result.affected) throw new NotFoundException('El fragmento ya no existe.');
      return { id, typeId: body.typeId, name: body.name, content: body.content };
    });
  }

  async remove(id: string) {
    const result = await this.fragments.delete(id);
    if (!result.affected) throw new NotFoundException('El fragmento ya no existe.');
  }

  private async requireType(id: string) {
    if (!await this.types.existsBy({ id })) throw new NotFoundException('El tipo seleccionado ya no existe. Selecciona otro tipo.');
  }

  private async withConstraints<T>(operation: () => Promise<T>): Promise<T> {
    try {
      return await operation();
    } catch (error) {
      if (error instanceof QueryFailedError) {
        const code = (error.driverError as { code?: string }).code;
        if (code === 'SQLITE_CONSTRAINT_UNIQUE') throw new ConflictException('Ya existe un fragmento con ese nombre dentro del tipo seleccionado.');
        if (code === 'SQLITE_CONSTRAINT_FOREIGNKEY') throw new ConflictException('El tipo seleccionado ya no existe. Selecciona otro tipo.');
      }
      throw error;
    }
  }
}
