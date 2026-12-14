import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import test from 'node:test';
import session from 'express-session';
import connectPgSimple from 'connect-pg-simple';
import pg from 'pg';
import { createApp } from '../server/app.mjs';
import { migrate } from '../server/db/migrate.mjs';
import { createPostgresRepository } from '../server/repositories/postgres.mjs';
import { client, exampleHabit, testConfig } from './fixtures/api.mjs';

const databaseTestUrl = process.env.DATABASE_TEST_URL;
if (!databaseTestUrl) throw new Error('Set DATABASE_TEST_URL to a disposable PostgreSQL database.');

test('real PostgreSQL migrations, constraints, isolation, and persistent sessions', async (t) => {
  const database = new URL(databaseTestUrl);
  if (!/test(?:$|[_-])/i.test(database.pathname)) throw new Error('Use a database with test in its name.');
  const admin = new pg.Pool({ connectionString: database.href });
  const schema = `petal_test_${randomBytes(8).toString('hex')}`;
  await admin.query(`CREATE SCHEMA ${schema}`);
  database.searchParams.set('options', `-c search_path=${schema}`);
  const pool = new pg.Pool({ connectionString: database.href });
  const PgStore = connectPgSimple(session);
  const storage = new PgStore({ pool, schemaName: schema, tableName: 'user_sessions', pruneSessionInterval: false });
  t.after(async () => {
    await storage.close();
    await pool.end();
    await admin.query(`DROP SCHEMA ${schema} CASCADE`);
    await admin.end();
  });

  assert.deepEqual(await migrate(pool), ['001_initial.sql']);
  assert.deepEqual(await migrate(pool), []);

  const create = () => createApp({
    config: testConfig,
    repository: createPostgresRepository(pool),
    sessionStore: storage,
    now: () => new Date('2026-12-14T12:00:00Z')
  });
  const application = create();
  const a = client(application);
  const b = client(application);
  const registered = await a.register('first@example.test');
  const cookie = registered.headers['set-cookie'][0].split(';')[0];
  const first = registered.body.profile.id;
  const second = (await b.register('second@example.test')).body.profile.id;

  const created = await a.change('post', '/api/habits').send(exampleHabit).expect(201);
  const habit = created.body.id;
  const check = `/api/habits/${habit}/completions/2026-12-14`;
  await Promise.all([
    a.change('put', check).send({ completed: true }).expect(200),
    a.change('put', check).send({ completed: true }).expect(200)
  ]);
  await b.change('put', check).send({ completed: false }).expect(404);
  await b.change('delete', `/api/habits/${habit}`).expect(404);
  await b.browser.get(`/api/habits/${habit}`).expect(404);
  assert.deepEqual((await b.browser.get('/api/history').expect(200)).body, {});

  const insert = 'INSERT INTO habit_completions (user_id, habit_id, completion_date) VALUES ($1, $2, $3)';
  await assert.rejects(pool.query(insert, [first, habit, '2026-12-14']), { code: '23505' });
  await assert.rejects(pool.query(insert, [second, habit, '2026-12-14']), { code: '23503' });
  await assert.rejects(pool.query(insert, [first, habit, '2026-12-13']), { code: '23514' });
  await assert.rejects(pool.query('UPDATE user_settings SET theme = $1 WHERE user_id = $2', ['invalid', second]),
    { code: '23514' });
  await assert.rejects(pool.query('UPDATE users SET email = $1 WHERE id = $2', ['first@example.test', second]),
    { code: '23505' });
  assert.equal((await pool.query('SELECT COUNT(*)::int AS count FROM habit_completions')).rows[0].count, 1);

  await a.change('delete', `/api/habits/${habit}`).expect(200);
  const reloaded = client(create());
  const result = await reloaded.browser.get('/api/workspace').set('Cookie', cookie).expect(200);
  assert.equal(result.body.habits[0].archivedOn, '2026-12-14');
  assert.deepEqual(result.body.completionsByDate, { '2026-12-14': [habit] });
  await assert.rejects(pool.query('UPDATE habits SET created_on = $1, archived_on = $1 WHERE id = $2',
    ['2026-12-15', habit]), { code: '23514' });

  const { rows: credentials } = await pool.query('SELECT password_hash FROM users WHERE id = $1', [first]);
  assert.match(credentials[0].password_hash, /^\$2[aby]\$/);
  assert.ok((await pool.query('SELECT COUNT(*)::int AS count FROM user_sessions')).rows[0].count >= 2);

  const saved = {
    habits: [{ ...exampleHabit, id: 'legacy-reading', createdOn: '2026-12-10', archivedOn: '2026-12-12' }],
    completionsByDate: { '2026-12-11': ['legacy-reading'] }
  };
  await a.change('post', '/api/import').send({ ...saved, completionsByDate: { '2026-12-13': ['legacy-reading'] } }).expect(400);
  const imported = await a.change('post', '/api/import').send(saved).expect(200);
  assert.deepEqual(imported.body, { imported: 1, skipped: 0, checkIns: 1 });
  const retry = await a.change('post', '/api/import').send(saved).expect(200);
  assert.deepEqual(retry.body, { imported: 0, skipped: 1, checkIns: 0 });
  const independent = await b.change('post', '/api/import').send(saved).expect(200);
  assert.equal(independent.body.imported, 1);
  const firstImportedIds = (await a.browser.get('/api/history?start=2026-12-11&end=2026-12-11').expect(200))
    .body['2026-12-11'];
  const secondImportedIds = (await b.browser.get('/api/history').expect(200)).body['2026-12-11'];
  assert.equal(firstImportedIds.length, 1);
  assert.notEqual(firstImportedIds[0], secondImportedIds[0]);
});
