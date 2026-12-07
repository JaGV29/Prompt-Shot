import { Column, Entity, PrimaryGeneratedColumn } from 'typeorm';

@Entity('scenes')
export class Scene {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ type: 'varchar', length: 120 })
  name!: string;

  @Column({ type: 'varchar', unique: true, select: false })
  nameKey!: string;

  @Column({ type: 'text' })
  prompt!: string;
}
