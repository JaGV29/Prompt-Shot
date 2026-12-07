import { Transform } from 'class-transformer';
import { IsString, Matches, MaxLength, MinLength } from 'class-validator';

export class SceneDto {
  @Transform(({ value }: { value: unknown }) => typeof value === 'string' ? value.trim().normalize('NFC') : value)
  @IsString({ message: 'El nombre de la escena debe ser un texto.' })
  @MinLength(1, { message: 'Escribe un nombre para la escena.' })
  @MaxLength(120, { message: 'El nombre no puede superar los 120 caracteres.' })
  name!: string;

  @IsString({ message: 'El prompt debe ser un texto.' })
  @Matches(/\S/, { message: 'Escribe el prompt de la escena.' })
  @MaxLength(20000, { message: 'El prompt no puede superar los 20.000 caracteres.' })
  prompt!: string;
}
