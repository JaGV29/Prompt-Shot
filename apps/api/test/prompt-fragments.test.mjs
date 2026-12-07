import 'reflect-metadata';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { mkdir, mkdtemp, rm } from 'node:fs/promises';
import { resolve, join } from 'node:path';
import { NestFactory } from '@nestjs/core';
import { DataSource } from 'typeorm';
import { setupApp } from '../dist/setup-app.js';
import { CreatePlaceholderTypes1796500000000 } from '../dist/migrations/1796500000000-create-placeholder-types.js';

test('prompt fragments: existing database upgrade, relationships, validation and persistence', async t => {
  const work = resolve('work');
  await mkdir(work, { recursive: true });
  const directory = await mkdtemp(join(work, 'prompt-fragments-test-'));
  const previousPath = process.env.DATABASE_PATH;
  const database = join(directory, 'test.sqlite');
  process.env.DATABASE_PATH = database;
  const styleId = '11111111-1111-4111-8111-111111111111';
  const missingId = '00000000-0000-4000-8000-000000000000';
  let app, base, characterId, zelda, sumia, quality;
  const exactContent = '  zelda,the legend of zelda: tears of the kingdom\n(masterpiece:1.2),<lora:zelda:0.8>  ';
  async function request(path, method = 'GET', body) {
    const response = await fetch(base + path, {
      method, headers: { 'Content-Type': 'application/json' },
      ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
    });
    return { status: response.status, body: response.status === 204 ? null : await response.json() };
  }
  async function start() {
    const { AppModule } = await import('../dist/app.module.js');
    app = await NestFactory.create(AppModule, { logger: false });
    setupApp(app);
    await app.listen(0, '127.0.0.1');
    base = (await app.getUrl()) + '/api';
  }
  try {
    // Simulate the user's existing database with only the first migration applied.
    const oldDatabase = new DataSource({ type: 'better-sqlite3', database, migrations: [CreatePlaceholderTypes1796500000000] });
    await oldDatabase.initialize();
    try {
      await oldDatabase.runMigrations();
      await oldDatabase.query('INSERT INTO placeholder_types (id, name, nameKey) VALUES (?, ?, ?)', [styleId, 'style', 'style']);
    } finally { await oldDatabase.destroy(); }
    await start();

    await t.test('upgrades an existing database without losing types', async () => {
      assert.deepEqual(await request('/placeholder-types'), { status: 200, body: [{ id: styleId, name: 'style' }] });
      assert.deepEqual(await request('/prompt-fragments'), { status: 200, body: [] });
      const created = await request('/placeholder-types', 'POST', { name: 'character' });
      assert.equal(created.status, 201);
      characterId = created.body.id;
    });

    await t.test('requires an existing type, name and nonempty content', async () => {
      const valid = { typeId: characterId, name: 'Zelda', content: exactContent };
      const invalid = [
        {}, { ...valid, typeId: undefined }, { ...valid, typeId: null }, { ...valid, typeId: 'bad' },
        { ...valid, name: '' }, { ...valid, name: '   ' }, { ...valid, name: 'x'.repeat(121) },
        { ...valid, name: 10 }, { ...valid, content: undefined }, { ...valid, content: null },
        { ...valid, content: 12 }, { ...valid, content: ' \n\t' }, { ...valid, content: 'x'.repeat(20001) },
        { ...valid, extra: true },
      ];
      for (const body of invalid) assert.equal((await request('/prompt-fragments', 'POST', body)).status, 400, JSON.stringify(body).slice(0, 150));
      assert.equal((await request('/prompt-fragments', 'POST', { ...valid, typeId: missingId })).status, 404);
      assert.deepEqual((await request('/prompt-fragments')).body, []);
    });

    await t.test('stores multiple fragments per type and preserves exact prompt text', async () => {
      const result = await request('/prompt-fragments', 'POST', { typeId: characterId, name: ' Zelda ', content: exactContent });
      assert.equal(result.status, 201);
      zelda = result.body;
      assert.deepEqual(Object.keys(zelda).sort(), ['characterName', 'content', 'id', 'name', 'typeId']);
      assert.equal(zelda.name, 'Zelda');
      assert.equal(zelda.typeId, characterId);
      assert.equal(zelda.content, exactContent);
      assert.equal(zelda.characterName, null);
      const second = await request('/prompt-fragments', 'POST', { typeId: characterId, name: 'Sumia', content: 'IDSMT, short hair, blonde hair, blue eyes' });
      assert.equal(second.status, 201); sumia = second.body;
      const third = await request('/prompt-fragments', 'POST', { typeId: styleId, name: 'Calidad alta', content: 'masterpiece,best quality,amazing quality,absurdres' });
      assert.equal(third.status, 201); quality = third.body;
    });

    await t.test('lists all fragments and filters by type', async () => {
      assert.deepEqual((await request('/prompt-fragments')).body, [quality, sumia, zelda]);
      assert.deepEqual((await request('/prompt-fragments?typeId=' + characterId)).body, [sumia, zelda]);
      assert.deepEqual((await request('/prompt-fragments?typeId=' + styleId)).body, [quality]);
      assert.equal((await request('/prompt-fragments?typeId=bad')).status, 400);
      assert.equal((await request('/prompt-fragments?typeId=' + missingId)).status, 404);
    });

    await t.test('enforces unique names within a type, but permits them in other types', async () => {
      assert.equal((await request('/prompt-fragments', 'POST', { typeId: characterId, name: ' ZELDA ', content: 'different' })).status, 409);
      const otherType = await request('/prompt-fragments', 'POST', { typeId: styleId, name: 'Zelda', content: 'other type' });
      assert.equal(otherType.status, 201);
      assert.equal((await request('/prompt-fragments/' + otherType.body.id, 'PUT', { typeId: characterId, name: 'zelda', content: 'move' })).status, 409);
      await request('/prompt-fragments/' + otherType.body.id, 'DELETE');
      assert.equal((await request('/prompt-fragments/' + sumia.id, 'PUT', { typeId: characterId, name: 'Zelda', content: 'rename' })).status, 409);
    });

    await t.test('edits the name and content and can move to another type', async () => {
      const update = { typeId: styleId, name: 'Sumia artwork', content: 'IDSMT, short hair, blonde hair, blue eyes, watercolor' };
      assert.deepEqual(await request('/prompt-fragments/' + sumia.id, 'PUT', update), { status: 200, body: { id: sumia.id, ...update, characterName: null } });
      sumia = { id: sumia.id, ...update, characterName: null };
      assert.deepEqual((await request('/prompt-fragments?typeId=' + characterId)).body, [zelda]);
      assert.equal((await request('/prompt-fragments/' + sumia.id, 'PUT', { ...update, typeId: missingId })).status, 404);
      assert.deepEqual((await request('/prompt-fragments?typeId=' + styleId)).body, [quality, sumia]);
    });

    await t.test('stores an optional character name only for character fragments', async () => {
      const body = { typeId: characterId, name: zelda.name, content: zelda.content };
      for (const characterName of [123, [], {}, 'x'.repeat(121)]) {
        assert.equal((await request('/prompt-fragments/' + zelda.id, 'PUT', { ...body, characterName })).status, 400);
      }
      assert.equal((await request('/prompt-fragments', 'POST', { typeId: styleId, name: 'Not a character', content: 'style', characterName: 'Zelda' })).status, 400);
      const created = await request('/prompt-fragments', 'POST', { typeId: characterId, name: 'Character name test', content: 'test', characterName: '  Sumia  ' });
      assert.equal(created.status, 201);
      assert.equal(created.body.characterName, 'Sumia');
      await request('/prompt-fragments/' + created.body.id, 'DELETE');
      await request('/placeholder-types/' + characterId, 'PATCH', { name: 'CHARACTER' });
      const updated = await request('/prompt-fragments/' + zelda.id, 'PUT', { ...body, characterName: '  Princess Zelda  ' });
      assert.equal(updated.status, 200);
      assert.equal(updated.body.characterName, 'Princess Zelda');
      zelda = updated.body;
      await app.close(); await start();
      assert.deepEqual((await request('/prompt-fragments?typeId=' + characterId)).body, [zelda]);
      assert.equal((await request('/prompt-fragments/' + zelda.id, 'PUT', { ...body, typeId: styleId, characterName: 'Zelda' })).status, 400);
      const moved = await request('/prompt-fragments/' + zelda.id, 'PUT', { ...body, typeId: styleId, characterName: null });
      assert.equal(moved.status, 200);
      assert.equal(moved.body.characterName, null);
      const restored = await request('/prompt-fragments/' + zelda.id, 'PUT', { ...body, characterName: 'Zelda' });
      assert.equal(restored.status, 200);
      for (const empty of ['', '   ', null]) {
        const cleared = await request('/prompt-fragments/' + zelda.id, 'PUT', { ...body, characterName: empty });
        assert.equal(cleared.status, 200);
        assert.equal(cleared.body.characterName, null);
      }
      const omitted = await request('/prompt-fragments/' + zelda.id, 'PUT', body);
      assert.equal(omitted.status, 200);
      zelda = omitted.body;
    });

    await t.test('renaming a type preserves fragment associations', async () => {
      assert.equal((await request('/placeholder-types/' + characterId, 'PATCH', { name: 'characters' })).status, 200);
      assert.deepEqual((await request('/prompt-fragments?typeId=' + characterId)).body, [zelda]);
    });

    await t.test('rejects deletion of a type with associated fragments', async () => {
      const result = await request('/placeholder-types/' + characterId, 'DELETE');
      assert.equal(result.status, 409);
      assert.match(result.body.message, /fragmentos asociados/);
      assert.deepEqual((await request('/prompt-fragments?typeId=' + characterId)).body, [zelda]);
    });

    await t.test('handles invalid and missing fragment identifiers', async () => {
      for (const method of ['PUT', 'DELETE']) {
        const body = method === 'PUT' ? { typeId: styleId, name: 'Test', content: 'test' } : undefined;
        assert.equal((await request('/prompt-fragments/invalid', method, body)).status, 400);
        assert.equal((await request('/prompt-fragments/' + missingId, method, body)).status, 404);
      }
    });

    await t.test('persists content and relationships after restart', async () => {
      await app.close();
      await start();
      assert.deepEqual((await request('/prompt-fragments')).body, [quality, sumia, zelda]);
      assert.equal((await request('/placeholder-types/' + styleId, 'DELETE')).status, 409);
    });

    await t.test('deletes fragments without deleting types, and frees an empty type', async () => {
      assert.equal((await request('/prompt-fragments/' + zelda.id, 'DELETE')).status, 204);
      assert.equal((await request('/prompt-fragments/' + zelda.id, 'DELETE')).status, 404);
      assert.deepEqual((await request('/prompt-fragments?typeId=' + characterId)).body, []);
      assert.ok((await request('/placeholder-types')).body.some(type => type.id === characterId));
      assert.equal((await request('/placeholder-types/' + characterId, 'DELETE')).status, 204);
      assert.deepEqual((await request('/prompt-fragments')).body, [quality, sumia]);
    });
  } finally {
    await app?.close();
    if (previousPath === undefined) delete process.env.DATABASE_PATH;
    else process.env.DATABASE_PATH = previousPath;
    await rm(directory, { recursive: true, force: true });
  }
});
