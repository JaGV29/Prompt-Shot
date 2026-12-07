import type { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateScenes1796500002000 implements MigrationInterface {
  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`CREATE TABLE "scenes" (
      "id" varchar PRIMARY KEY NOT NULL,
      "name" varchar(120) NOT NULL CHECK(length(trim("name")) BETWEEN 1 AND 120),
      "nameKey" varchar NOT NULL,
      "prompt" text NOT NULL,
      CONSTRAINT "UQ_scenes_nameKey" UNIQUE ("nameKey")
    )`);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('DROP TABLE "scenes"');
  }
}
