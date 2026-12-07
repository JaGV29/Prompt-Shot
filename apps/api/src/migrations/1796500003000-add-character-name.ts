import type { MigrationInterface, QueryRunner } from 'typeorm';

export class AddCharacterName1796500003000 implements MigrationInterface {
  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('ALTER TABLE "prompt_fragments" ADD COLUMN "characterName" varchar(120) DEFAULT NULL');
  }
  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('ALTER TABLE "prompt_fragments" DROP COLUMN "characterName"');
  }
}
