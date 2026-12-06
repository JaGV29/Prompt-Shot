import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { HealthController } from './health.controller.js';
@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    TypeOrmModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => {
        const database = resolve(config.get('DATABASE_PATH') ?? '../../data/promptshot.sqlite');
        mkdirSync(dirname(database), { recursive: true });
        return { type: 'better-sqlite3' as const, database, autoLoadEntities: true, synchronize: false,
          prepareDatabase: (db: { pragma: (query: string) => unknown }) => { db.pragma('journal_mode = WAL'); db.pragma('foreign_keys = ON'); } };
      },
    }),
  ],
  controllers: [HealthController],
})
export class AppModule {}
