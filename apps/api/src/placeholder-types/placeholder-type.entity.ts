import { Column, Entity, PrimaryGeneratedColumn } from 'typeorm';

@Entity('placeholder_types')
export class PlaceholderType {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ type: 'varchar', length: 80 })
  name!: string;

  @Column({ type: 'varchar', unique: true, select: false })
  nameKey!: string;
}
