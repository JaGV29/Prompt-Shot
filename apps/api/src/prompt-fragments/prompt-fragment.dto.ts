import { Transform } from 'class-transformer';
import { IsOptional, IsString, IsUUID, Matches, MaxLength, MinLength } from 'class-validator';

export class PromptFragmentDto {
  @IsUUID('all', { message: 'Selecciona un tipo de placeholder válido.' })
  typeId!: string;

  @Transform(({ value }: { value: unknown }) => typeof value === 'string' ? value.trim().normalize('NFC') : value)
  @IsString({ message: 'El nombre debe ser un texto.' })
  @MinLength(1, { message: 'Escribe un nombre para el fragmento.' })
  @MaxLength(120, { message: 'El nombre no puede superar los 120 caracteres.' })
  name!: string;

  @Transform(({ value }: { value: unknown }) => typeof value === 'string' ? value.trim().normalize('NFC') || null : value)
  @IsOptional()
  @IsString({ message: 'El nombre del personaje debe ser un texto.' })
  @MaxLength(120, { message: 'El nombre del personaje no puede superar los 120 caracteres.' })
  characterName?: string | null;

  @IsString({ message: 'El contenido del prompt debe ser un texto.' })
  @Matches(/\S/, { message: 'Escribe el contenido del prompt.' })
  @MaxLength(20000, { message: 'El contenido no puede superar los 20.000 caracteres.' })
  content!: string;
}

export class PromptFragmentQueryDto {
  @IsOptional()
  @IsUUID('all', { message: 'El filtro debe ser un tipo de placeholder válido.' })
  typeId?: string;
}
