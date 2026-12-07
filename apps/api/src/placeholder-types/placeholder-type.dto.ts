import { Transform } from 'class-transformer';
import { IsString, MaxLength, MinLength } from 'class-validator';

export class PlaceholderTypeDto {
  @Transform(({ value }: { value: unknown }) => typeof value === 'string' ? value.trim().normalize('NFC') : value)
  @IsString({ message: 'El nombre debe ser un texto.' })
  @MinLength(1, { message: 'Escribe un nombre para el tipo.' })
  @MaxLength(80, { message: 'El nombre no puede superar los 80 caracteres.' })
  name!: string;
}
