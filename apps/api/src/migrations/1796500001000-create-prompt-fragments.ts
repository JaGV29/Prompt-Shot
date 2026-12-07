import type { MigrationInterface, QueryRunner } from 'typeorm';

export class CreatePromptFragments1796500001000 implements MigrationInterface {
  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`CREATE TABLE "prompt_fragments" (
      "id" varchar PRIMARY KEY NOT NULL,
      "typeId" varchar NOT NULL,
      "name" varchar(120) NOT NULL CHECK(length(trim("name")) BETWEEN 1 AND 120),
      "nameKey" varchar NOT NULL,
      "content" text NOT NULL,
      CONSTRAINT "FK_prompt_fragments_type" FOREIGN KEY ("typeId") REFERENCES "placeholder_types" ("id") ON DELETE RESTRICT
    )`);
    await queryRunner.query('CREATE UNIQUE INDEX "UQ_prompt_fragments_type_name" ON "prompt_fragments" ("typeId", "nameKey")');
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('DROP TABLE "prompt_fragments"');
  }
}
