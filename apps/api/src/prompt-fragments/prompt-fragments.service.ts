import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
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
    const characterName = await this.characterNameFor(body);
    return this.withConstraints(async () => {
      const fragment = await this.fragments.save(this.fragments.create({ ...body, characterName, nameKey: body.name.toLowerCase() }));
      return { id: fragment.id, typeId: fragment.typeId, name: fragment.name, content: fragment.content, characterName: fragment.characterName };
    });
  }

  async update(id: string, body: PromptFragmentDto) {
    if (!await this.fragments.existsBy({ id })) throw new NotFoundException('El fragmento ya no existe.');
    const characterName = await this.characterNameFor(body);
    return this.withConstraints(async () => {
      const result = await this.fragments.update(id, { ...body, characterName, nameKey: body.name.toLowerCase() });
      if (!result.affected) throw new NotFoundException('El fragmento ya no existe.');
      return { id, typeId: body.typeId, name: body.name, content: body.content, characterName };
    });
  }

  async remove(id: string) {
    const result = await this.fragments.delete(id);
    if (!result.affected) throw new NotFoundException('El fragmento ya no existe.');
  }

  private async requireType(id: string) {
    const type = await this.types.findOneBy({ id });
    if (!type) throw new NotFoundException('El tipo seleccionado ya no existe. Selecciona otro tipo.');
    return type;
  }

  private async characterNameFor(body: PromptFragmentDto) {
    const type = await this.requireType(body.typeId);
    const characterName = body.characterName ?? null;
    if (characterName && type.name.trim().normalize('NFC').toLowerCase() !== 'character') {
      throw new BadRequestException('Nombre Personaje solo está disponible para fragmentos de tipo character.');
    }
    return characterName;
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
