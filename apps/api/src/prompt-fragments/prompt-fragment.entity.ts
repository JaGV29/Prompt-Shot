import { Column, Entity, Index, JoinColumn, ManyToOne, PrimaryGeneratedColumn } from 'typeorm';
import { PlaceholderType } from '../placeholder-types/placeholder-type.entity.js';

@Entity('prompt_fragments')
@Index('UQ_prompt_fragments_type_name', ['typeId', 'nameKey'], { unique: true })
export class PromptFragment {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ type: 'varchar' })
  typeId!: string;

  @ManyToOne(() => PlaceholderType, { nullable: false, onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'typeId' })
  placeholderType!: PlaceholderType;

  @Column({ type: 'varchar', length: 120 })
  name!: string;

  @Column({ type: 'varchar', select: false })
  nameKey!: string;

  @Column({ type: 'varchar', length: 120, nullable: true })
  characterName!: string | null;

  @Column({ type: 'text' })
  content!: string;
}
