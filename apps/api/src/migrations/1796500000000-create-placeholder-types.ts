import type { MigrationInterface, QueryRunner } from 'typeorm';

export class CreatePlaceholderTypes1796500000000 implements MigrationInterface {
  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`CREATE TABLE "placeholder_types" (
      "id" varchar PRIMARY KEY NOT NULL,
      "name" varchar(80) NOT NULL CHECK(length(trim("name")) BETWEEN 1 AND 80),
      "nameKey" varchar NOT NULL,
      CONSTRAINT "UQ_placeholder_types_nameKey" UNIQUE ("nameKey")
    )`);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('DROP TABLE "placeholder_types"');
  }
}
