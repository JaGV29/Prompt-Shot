import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { ConfigService } from '@nestjs/config';
import { setupApp } from './setup-app.js';
import { AppModule } from './app.module.js';
async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  const config = app.get(ConfigService);
  setupApp(app);
  await app.listen(Number(config.get('PORT') ?? 3001), config.get<string>('HOST') ?? '127.0.0.1');
}
void bootstrap();
