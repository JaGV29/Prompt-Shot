import 'reflect-metadata';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { mkdir, mkdtemp, rm } from 'node:fs/promises';
import { resolve, join } from 'node:path';
import { NestFactory } from '@nestjs/core';
import { setupApp } from '../dist/setup-app.js';

test('placeholder types: validation, uniqueness, CRUD, persistence and migrations', async t => {
  const work = resolve('work');
  await mkdir(work, { recursive: true });
  const directory = await mkdtemp(join(work, 'placeholder-types-test-'));
  const previousPath = process.env.DATABASE_PATH;
  process.env.DATABASE_PATH = join(directory, 'test.sqlite');
  const { AppModule } = await import('../dist/app.module.js');
  let app;
  let base;
  async function start() {
    app = await NestFactory.create(AppModule, { logger: false });
    setupApp(app);
    await app.listen(0, '127.0.0.1');
    base = (await app.getUrl()) + '/api/placeholder-types';
  }
  async function request(method = 'GET', suffix = '', body) {
    const response = await fetch(base + suffix, {
      method, headers: { 'Content-Type': 'application/json' },
      ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
    });
    return { status: response.status, body: response.status === 204 ? null : await response.json() };
  }
  let id;
  let otherId;
  try {
    await start();
    await t.test('starts with an empty list', async () => {
      assert.deepEqual(await request(), { status: 200, body: [] });
    });
    await t.test('rejects invalid names and unexpected fields', async () => {
      for (const body of [{}, { name: '' }, { name: '  ' }, { name: 23 }, { name: null }, { name: 'x'.repeat(81) }, { name: 'style', extra: true }]) {
        assert.equal((await request('POST', '', body)).status, 400, JSON.stringify(body));
      }
    });
    await t.test('creates a trimmed name and returns only public fields', async () => {
      const result = await request('POST', '', { name: '  style  ' });
      assert.equal(result.status, 201);
      assert.equal(result.body.name, 'style');
      assert.match(result.body.id, /^[a-f0-9-]{36}$/);
      assert.deepEqual(Object.keys(result.body).sort(), ['id', 'name']);
      id = result.body.id;
    });
    await t.test('rejects duplicate names without regard to case', async () => {
      assert.equal((await request('POST', '', { name: ' STYLE ' })).status, 409);
      const other = await request('POST', '', { name: 'character' });
      assert.equal(other.status, 201);
      otherId = other.body.id;
      assert.equal((await request('PATCH', '/' + otherId, { name: 'Style' })).status, 409);
      assert.equal((await request('PATCH', '/' + id, { name: '  ' })).status, 400);
    });
    await t.test('renames without changing identity, including a case-only edit', async () => {
      assert.deepEqual(await request('PATCH', '/' + id, { name: ' Style ' }), { status: 200, body: { id, name: 'Style' } });
      assert.deepEqual(await request('PATCH', '/' + id, { name: 'expression' }), { status: 200, body: { id, name: 'expression' } });
      const result = await request();
      assert.deepEqual(result.body, [{ id: otherId, name: 'character' }, { id, name: 'expression' }]);
    });
    await t.test('normalizes Unicode names before checking duplicates', async () => {
      const first = await request('POST', '', { name: 'Ánimo' });
      assert.equal(first.status, 201);
      assert.equal((await request('POST', '', { name: 'A\u0301NIMO' })).status, 409);
      assert.equal((await request('DELETE', '/' + first.body.id)).status, 204);
    });
    await t.test('rejects malformed and missing identifiers', async () => {
      assert.equal((await request('PATCH', '/invalid', { name: 'style' })).status, 400);
      assert.equal((await request('DELETE', '/invalid')).status, 400);
      const missing = '/00000000-0000-4000-8000-000000000000';
      assert.equal((await request('PATCH', missing, { name: 'style' })).status, 404);
      assert.equal((await request('DELETE', missing)).status, 404);
    });
    await t.test('persists after restart and does not rerun an applied migration', async () => {
      await app.close();
      await start();
      assert.deepEqual((await request()).body, [{ id: otherId, name: 'character' }, { id, name: 'expression' }]);
    });
    await t.test('deletes types and permits reusing their names', async () => {
      assert.equal((await request('DELETE', '/' + id)).status, 204);
      assert.equal((await request('DELETE', '/' + id)).status, 404);
      const recreated = await request('POST', '', { name: 'expression' });
      assert.equal(recreated.status, 201);
      assert.notEqual(recreated.body.id, id);
      await request('DELETE', '/' + recreated.body.id);
      await request('DELETE', '/' + otherId);
      assert.deepEqual((await request()).body, []);
    });
  } finally {
    await app?.close();
    if (previousPath === undefined) delete process.env.DATABASE_PATH;
    else process.env.DATABASE_PATH = previousPath;
    await rm(directory, { recursive: true, force: true });
  }
});
