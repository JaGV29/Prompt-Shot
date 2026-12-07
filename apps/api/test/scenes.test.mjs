import 'reflect-metadata';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { mkdir, mkdtemp, rm } from 'node:fs/promises';
import { resolve, join } from 'node:path';
import { NestFactory } from '@nestjs/core';
import { DataSource } from 'typeorm';
import { setupApp } from '../dist/setup-app.js';
import { CreatePlaceholderTypes1796500000000 } from '../dist/migrations/1796500000000-create-placeholder-types.js';
import { CreatePromptFragments1796500001000 } from '../dist/migrations/1796500001000-create-prompt-fragments.js';

test('scenes: database upgrade, free text, validation, CRUD and persistence', async t => {
  await mkdir(resolve('work'), { recursive: true });
  const directory = await mkdtemp(join(resolve('work'), 'scenes-test-'));
  const database = join(directory, 'test.sqlite');
  const previousPath = process.env.DATABASE_PATH;
  process.env.DATABASE_PATH = database;
  const typeId = '11111111-1111-4111-8111-111111111111';
  const fragmentId = '22222222-2222-4222-8222-222222222222';
  const missingId = '00000000-0000-4000-8000-000000000000';
  const originalPrompt = '  {{style}}, {{character}}, walking through a forest\n{{unknown}}, (sunlight:1.2), <lora:forest:0.8>, [free text]  ';
  let app, base, first, second;

  async function start() {
    const { AppModule } = await import('../dist/app.module.js');
    app = await NestFactory.create(AppModule, { logger: false });
    setupApp(app);
    await app.listen(0, '127.0.0.1');
    base = (await app.getUrl()) + '/api';
  }
  async function request(path, method = 'GET', body) {
    const response = await fetch(base + path, {
      method, headers: { 'Content-Type': 'application/json' },
      ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
    });
    return { status: response.status, body: response.status === 204 ? null : await response.json() };
  }
  try {
    const oldDatabase = new DataSource({
      type: 'better-sqlite3', database,
      migrations: [CreatePlaceholderTypes1796500000000, CreatePromptFragments1796500001000],
    });
    await oldDatabase.initialize();
    try {
      await oldDatabase.runMigrations();
      await oldDatabase.query('INSERT INTO placeholder_types (id, name, nameKey) VALUES (?, ?, ?)', [typeId, 'character', 'character']);
      await oldDatabase.query('INSERT INTO prompt_fragments (id, typeId, name, nameKey, content) VALUES (?, ?, ?, ?, ?)',
        [fragmentId, typeId, 'Zelda', 'zelda', 'zelda,the legend of zelda: tears of the kingdom']);
    } finally { await oldDatabase.destroy(); }
    await start();

    await t.test('upgrades the existing database without changing types or fragments', async () => {
      assert.deepEqual(await request('/scenes'), { status: 200, body: [] });
      assert.deepEqual((await request('/placeholder-types')).body, [{ id: typeId, name: 'character' }]);
      assert.equal((await request('/prompt-fragments')).body[0].id, fragmentId);
      assert.equal((await request('/prompt-fragments')).body[0].characterName, null);
    });

    await t.test('requires a text name and a nonblank text prompt', async () => {
      const valid = { name: 'Bosque', prompt: originalPrompt };
      for (const body of [
        {}, { ...valid, name: undefined }, { ...valid, name: null }, { ...valid, name: 3 },
        { ...valid, name: '   ' }, { ...valid, name: 'x'.repeat(121) },
        { ...valid, prompt: undefined }, { ...valid, prompt: null }, { ...valid, prompt: 7 },
        { ...valid, prompt: '' }, { ...valid, prompt: ' \n\t' }, { ...valid, prompt: 'x'.repeat(20001) },
        { ...valid, extra: true },
      ]) assert.equal((await request('/scenes', 'POST', body)).status, 400, JSON.stringify(body).slice(0, 150));
      assert.deepEqual((await request('/scenes')).body, []);
    });

    await t.test('preserves the full prompt and unknown placeholders without substitutions', async () => {
      const created = await request('/scenes', 'POST', { name: '  Retrato en el bosque  ', prompt: originalPrompt });
      assert.equal(created.status, 201);
      first = created.body;
      assert.deepEqual(Object.keys(first).sort(), ['id', 'name', 'prompt']);
      assert.match(first.id, /^[a-f0-9-]{36}$/);
      assert.equal(first.name, 'Retrato en el bosque');
      assert.equal(first.prompt, originalPrompt);
      assert.deepEqual((await request('/scenes')).body, [first]);
    });

    await t.test('also accepts plain text without placeholders and lists by name', async () => {
      const created = await request('/scenes', 'POST', { name: 'Atardecer', prompt: 'sunset, ocean, wide angle' });
      assert.equal(created.status, 201);
      second = created.body;
      assert.deepEqual((await request('/scenes')).body, [second, first]);
    });

    await t.test('rejects duplicate names, including case and Unicode variants', async () => {
      assert.equal((await request('/scenes', 'POST', { name: ' RETRATO EN EL BOSQUE ', prompt: 'other' })).status, 409);
      const accented = await request('/scenes', 'POST', { name: 'Árbol', prompt: '{{anything}}' });
      assert.equal(accented.status, 201);
      assert.equal((await request('/scenes', 'POST', { name: 'A\u0301RBOL', prompt: 'other' })).status, 409);
      await request('/scenes/' + accented.body.id, 'DELETE');
      assert.equal((await request('/scenes/' + first.id, 'PUT', { name: 'ATArdecer', prompt: 'other' })).status, 409);
      assert.deepEqual((await request('/scenes')).body, [second, first]);
    });

    await t.test('edits both fields while preserving identity and accepts a case-only rename', async () => {
      const changed = { name: 'Retrato nocturno', prompt: '{{style}}, {{character}}\nmoonlight, {{expression}}, {{expression}}' };
      assert.deepEqual(await request('/scenes/' + first.id, 'PUT', changed), { status: 200, body: { id: first.id, ...changed } });
      first = { id: first.id, ...changed };
      const caseChange = await request('/scenes/' + first.id, 'PUT', { ...changed, name: 'RETRATO NOCTURNO' });
      assert.equal(caseChange.status, 200);
      first = caseChange.body;
      assert.equal(first.id, caseChange.body.id);
      assert.equal((await request('/scenes/' + first.id, 'PUT', { name: 'invalid', prompt: ' ' })).status, 400);
      assert.deepEqual((await request('/scenes')).body, [second, first]);
    });

    await t.test('rejects malformed identifiers and returns 404 for missing scenes', async () => {
      for (const method of ['PUT', 'DELETE']) {
        const body = method === 'PUT' ? { name: 'Test', prompt: 'test' } : undefined;
        assert.equal((await request('/scenes/invalid', method, body)).status, 400);
        assert.equal((await request('/scenes/' + missingId, method, body)).status, 404);
      }
    });

    await t.test('persists scenes on restart and applies the migration only once', async () => {
      await app.close(); await start();
      assert.deepEqual((await request('/scenes')).body, [second, first]);
      assert.equal((await request('/prompt-fragments')).body[0].id, fragmentId);
    });

    await t.test('deletes only the scene and allows its name to be reused', async () => {
      assert.equal((await request('/scenes/' + first.id, 'DELETE')).status, 204);
      assert.equal((await request('/scenes/' + first.id, 'DELETE')).status, 404);
      const recreated = await request('/scenes', 'POST', { name: first.name, prompt: originalPrompt });
      assert.equal(recreated.status, 201);
      assert.notEqual(recreated.body.id, first.id);
      await request('/scenes/' + recreated.body.id, 'DELETE');
      await request('/scenes/' + second.id, 'DELETE');
      assert.deepEqual((await request('/scenes')).body, []);
      assert.deepEqual((await request('/placeholder-types')).body, [{ id: typeId, name: 'character' }]);
      assert.equal((await request('/prompt-fragments')).body[0].content, 'zelda,the legend of zelda: tears of the kingdom');
    });
  } finally {
    await app?.close();
    if (previousPath === undefined) delete process.env.DATABASE_PATH;
    else process.env.DATABASE_PATH = previousPath;
    await rm(directory, { recursive: true, force: true });
  }
});
