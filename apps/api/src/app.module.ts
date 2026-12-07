import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { PlaceholderTypesModule } from './placeholder-types/placeholder-types.module.js';
import { CreatePlaceholderTypes1796500000000 } from './migrations/1796500000000-create-placeholder-types.js';
import { PromptFragmentsModule } from './prompt-fragments/prompt-fragments.module.js';
import { CreatePromptFragments1796500001000 } from './migrations/1796500001000-create-prompt-fragments.js';
import { ScenesModule } from './scenes/scenes.module.js';
import { CreateScenes1796500002000 } from './migrations/1796500002000-create-scenes.js';
import { AddCharacterName1796500003000 } from './migrations/1796500003000-add-character-name.js';
import { HealthController } from './health.controller.js';
@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    TypeOrmModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => {
        const database = resolve(config.get('DATABASE_PATH') ?? '../../data/promptshot.sqlite');
        mkdirSync(dirname(database), { recursive: true });
        return {
          type: 'better-sqlite3' as const,
          database,
          autoLoadEntities: true,
          synchronize: false,
          migrations: [CreatePlaceholderTypes1796500000000, CreatePromptFragments1796500001000, CreateScenes1796500002000, AddCharacterName1796500003000],
          migrationsRun: true,
          prepareDatabase: (db: { pragma: (query: string) => unknown }) => {
            db.pragma('journal_mode = WAL');
            db.pragma('foreign_keys = ON');
          },
        };
      },
    }),
    PlaceholderTypesModule,
    PromptFragmentsModule,
    ScenesModule,
  ],
  controllers: [HealthController],
})
export class AppModule {}
